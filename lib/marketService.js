/**
 * lib/marketService.js
 * Fetches real EOD market data via yahoo-finance2 + NSE India public endpoints,
 * builds the two-stage rule-based NSE equity universe (via lib/universeBuilder.js),
 * applies history/liquidity quality filters, computes adjusted-close quant & RS percentiles,
 * caches 15 min in memory, and persists atomic snapshots & per-stock files on disk.
 */

const fs = require('fs');
const path = require('path');
const {
  toISTDateStr,
  formatISTDateTime,
  getLatestCompletedSessionDate,
  countTradingDaysBetween,
  sessionCloseISO
} = require('./nseCalendar');
const {
  computeBenchmarkComparison,
  computeTechnicals,
  assignUniverseRSPercentiles,
  detectPriceAnomalies
} = require('./quant');
const {
  loadScreenerConfig,
  loadStockUniverse,
  buildAndSaveUniverse
} = require('./universeBuilder');
const {
  createYahooClient,
  resolveWorkerUrl
} = require('./yahooClient');
const {
  fetchMoneycontrolFiiDii,
  fetchEnrichedQuarterlyResults,
  buildCombinedEarningsRadar
} = require('./corporateIntel');
const {
  fetchOfficialNseAnnouncements
} = require('./announcements');

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const DATA_DIR = path.join(__dirname, '..', 'data');
const HISTORY_DIR = path.join(DATA_DIR, 'history');
const STOCKS_DIR = path.join(DATA_DIR, 'stocks');
const SNAPSHOT_FILE = path.join(DATA_DIR, 'market_snapshot.json');
const FII_LEDGER_FILE = path.join(DATA_DIR, 'fii_dii_ledger.json');

fs.mkdirSync(HISTORY_DIR, { recursive: true });
fs.mkdirSync(STOCKS_DIR, { recursive: true });

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function sanitizeSymbolFilename(symbol) {
  return String(symbol || '').trim().replace(/[^A-Za-z0-9_-]/g, '_');
}

// Benchmark & Sectoral Index Catalog (full-history verified indices only; broken quote-only rows omitted)
const INDEX_CATALOG = [
  { key: 'NIFTY_50', name: 'NIFTY 50', yahooSymbol: '^NSEI', group: 'Broad', hasFullHistory: true },
  { key: 'NIFTY_MIDCAP_150', name: 'NIFTY MIDCAP 150', yahooSymbol: 'NIFTYMIDCAP150.NS', group: 'Broad', hasFullHistory: true },
  { key: 'NIFTY_SMALLCAP_250', name: 'NIFTY SMALLCAP 250', yahooSymbol: 'NIFTYSMLCAP250.NS', group: 'Broad', hasFullHistory: true },
  { key: 'NIFTY_MICROCAP_250', name: 'NIFTY MICROCAP 250', yahooSymbol: 'NIFTYMICROCAP250.NS', group: 'Broad', hasFullHistory: true, optional: true },
  { key: 'NIFTY_500', name: 'NIFTY 500', yahooSymbol: '^CRSLDX', group: 'Broad', hasFullHistory: true },
  { key: 'BANK_NIFTY', name: 'BANK NIFTY', yahooSymbol: '^NSEBANK', group: 'Sectoral', hasFullHistory: true },
  { key: 'NIFTY_IT', name: 'NIFTY IT', yahooSymbol: '^CNXIT', group: 'Sectoral', hasFullHistory: true },
  { key: 'NIFTY_AUTO', name: 'NIFTY AUTO', yahooSymbol: '^CNXAUTO', group: 'Sectoral', hasFullHistory: true },
  { key: 'NIFTY_PSU_BANK', name: 'NIFTY PSU BANK', yahooSymbol: '^CNXPSUBANK', group: 'Sectoral', hasFullHistory: true },
  { key: 'NIFTY_REALTY', name: 'NIFTY REALTY', yahooSymbol: '^CNXREALTY', group: 'Sectoral', hasFullHistory: true }
];

// No hardcoded FII/DII seed numbers — always populated from live NSE API or Moneycontrol cash market feeds.

async function getYahooFinance(cfg = null) {
  const activeCfg = cfg || loadScreenerConfig();
  return createYahooClient(resolveWorkerUrl(activeCfg));
}

// In-memory caches
let marketCache = { data: null, fetchedAt: 0 };
const historyCache = new Map(); // symbol -> { data, fetchedAt }
const stockDetailCache = new Map(); // symbol -> { data, fetchedAt }
let inflightMarketPromise = null;

function writeJsonAtomic(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(obj), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (e) {
    return null;
  }
}

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current], current);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

/**
 * Processes items strictly in batches of `batchSize` with a `pauseMs` pause between batches.
 */
async function processInBatches(items, batchSize, pauseMs, worker) {
  const results = [];
  const totalBatches = Math.ceil(items.length / batchSize);
  for (let start = 0; start < items.length; start += batchSize) {
    const batchNum = Math.floor(start / batchSize) + 1;
    const chunk = items.slice(start, start + batchSize);
    if (totalBatches > 3 && (batchNum === 1 || batchNum % 10 === 0 || batchNum === totalBatches)) {
      console.log(`History batch ${batchNum}/${totalBatches} (${Math.min(start + chunk.length, items.length)}/${items.length} stocks)...`);
    }
    const batchRes = await Promise.all(chunk.map((item, offset) => worker(item, start + offset)));
    results.push(...batchRes);
    if (start + batchSize < items.length && pauseMs > 0) {
      await sleep(pauseMs);
    }
  }
  return results;
}

/**
 * Fetches daily EOD bars for a Yahoo Finance symbol with retries and 760-day lookback (~500 trading days),
 * retaining split/bonus/dividend ADJUSTED close (`adjC`) alongside split-adjusted OHLCV.
 */
async function fetchDailyEodBars(yahooSymbol, latestCompletedSession, maxRetries = 2, lookbackDays = 760, yfClient = null) {
  const yf = yfClient || await getYahooFinance();
  let lastErr = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const end = new Date();
      const start = new Date(end.getTime() - lookbackDays * 86400 * 1000);

      const chartRes = await yf.chart(yahooSymbol, {
        period1: start,
        period2: end,
        interval: '1d'
      });

      const quotes = chartRes?.quotes || [];
      const barMap = new Map();

      for (const q of quotes) {
        if (!q || q.close == null || q.close <= 0 || !q.date) continue;
        const dateStr = toISTDateStr(q.date);
        if (dateStr > latestCompletedSession) continue;

        const adjVal = (q.adjclose != null && q.adjclose > 0) ? q.adjclose : q.close;
        barMap.set(dateStr, {
          date: dateStr,
          o: Number((q.open ?? q.close).toFixed(2)),
          h: Number((q.high ?? q.close).toFixed(2)),
          l: Number((q.low ?? q.close).toFixed(2)),
          c: Number(q.close.toFixed(2)),
          adjC: Number(adjVal.toFixed(4)),
          v: Math.round(q.volume ?? 0)
        });
      }

      const meta = chartRes?.meta || {};
      const metaTimeRaw = meta.regularMarketTime;
      const metaTimeMs = typeof metaTimeRaw === 'number'
        ? (metaTimeRaw < 1e12 ? metaTimeRaw * 1000 : metaTimeRaw)
        : (metaTimeRaw ? new Date(metaTimeRaw).getTime() : null);
      const metaDateStr = metaTimeMs && Number.isFinite(metaTimeMs) ? toISTDateStr(metaTimeMs) : null;
      const metaPrice = Number.isFinite(meta.regularMarketPrice) && meta.regularMarketPrice > 0
        ? meta.regularMarketPrice
        : null;

      if (metaDateStr && metaDateStr <= latestCompletedSession && metaPrice != null && !barMap.has(metaDateStr)) {
        const dayHigh = Number.isFinite(meta.regularMarketDayHigh) && meta.regularMarketDayHigh > 0
          ? Math.max(meta.regularMarketDayHigh, metaPrice)
          : metaPrice;
        const dayLow = Number.isFinite(meta.regularMarketDayLow) && meta.regularMarketDayLow > 0
          ? Math.min(meta.regularMarketDayLow, metaPrice)
          : metaPrice;
        barMap.set(metaDateStr, {
          date: metaDateStr,
          o: Number(metaPrice.toFixed(2)),
          h: Number(dayHigh.toFixed(2)),
          l: Number(dayLow.toFixed(2)),
          c: Number(metaPrice.toFixed(2)),
          adjC: Number(metaPrice.toFixed(4)),
          v: Math.round(meta.regularMarketVolume ?? 0)
        });
      }

      const bars = Array.from(barMap.values()).sort((a, b) => a.date.localeCompare(b.date));
      return {
        bars,
        meta
      };
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await sleep(500 * (attempt + 1));
      }
    }
  }

  throw lastErr || new Error(`Failed to fetch EOD bars for ${yahooSymbol}`);
}

function benchmarkForCap(cap, hasMicrocapIndex = false) {
  if (cap === 'Large-Cap') return { name: 'NIFTY 50', key: 'NIFTY_50', yahooSymbol: '^NSEI' };
  if (cap === 'Mid-Cap') return { name: 'NIFTY MIDCAP 150', key: 'NIFTY_MIDCAP_150', yahooSymbol: 'NIFTYMIDCAP150.NS' };
  if (cap === 'Small-Cap') return { name: 'NIFTY SMALLCAP 250', key: 'NIFTY_SMALLCAP_250', yahooSymbol: 'NIFTYSMLCAP250.NS' };
  if (cap === 'Micro-Cap' && hasMicrocapIndex) {
    return { name: 'NIFTY MICROCAP 250', key: 'NIFTY_MICROCAP_250', yahooSymbol: 'NIFTYMICROCAP250.NS' };
  }
  return { name: 'NIFTY SMALLCAP 250', key: 'NIFTY_SMALLCAP_250', yahooSymbol: 'NIFTYSMLCAP250.NS' };
}

function parseNseDateToISO(nseDateStr) {
  const months = {
    Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
    Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12'
  };
  const parts = String(nseDateStr || '').trim().split('-');
  if (parts.length !== 3) return null;
  const [dd, mon, yyyy] = parts;
  const mm = months[mon];
  if (!mm) return null;
  return `${yyyy}-${mm}-${dd.padStart(2, '0')}`;
}

async function fetchNseSupplementaryData() {
  const ua = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
  let cookieHeader = '';

  try {
    const homeCtrl = new AbortController();
    const homeTimer = setTimeout(() => homeCtrl.abort(), 5000);
    const homeResp = await fetch('https://www.nseindia.com/', {
      headers: { 'User-Agent': ua, 'Accept': 'text/html,application/xhtml+xml' },
      signal: homeCtrl.signal
    });
    clearTimeout(homeTimer);
    const setCookies = homeResp.headers.getSetCookie ? homeResp.headers.getSetCookie() : [];
    cookieHeader = setCookies.map(c => c.split(';')[0]).join('; ');
  } catch (e) {
    // Non-fatal
  }

  async function nseGetJson(url) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    try {
      const resp = await fetch(url, {
        headers: {
          'User-Agent': ua,
          'Accept': 'application/json',
          'Referer': 'https://www.nseindia.com/',
          ...(cookieHeader ? { 'Cookie': cookieHeader } : {})
        },
        signal: ctrl.signal
      });
      clearTimeout(t);
      if (!resp.ok) return null;
      return await resp.json();
    } catch (e) {
      clearTimeout(t);
      return null;
    }
  }

  const [fiiRaw, advanceRaw, eventsRaw] = await Promise.all([
    nseGetJson('https://www.nseindia.com/api/fiidiiTradeReact'),
    nseGetJson('https://www.nseindia.com/api/live-analysis-advance'),
    nseGetJson('https://www.nseindia.com/api/event-calendar')
  ]);

  return { fiiRaw, advanceRaw, eventsRaw };
}

function mergeFiiDiiLedger(fiiRaw, mcSessions = []) {
  let ledger = readJsonSafe(FII_LEDGER_FILE);
  if (!Array.isArray(ledger)) {
    ledger = [];
  }

  let liveSourceOk = false;
  let liveSourceName = '';
  let liveDateISO = null;

  // 1. Merge fresh Moneycontrol daily cash market sessions (up to 10 recent sessions)
  if (Array.isArray(mcSessions) && mcSessions.length > 0) {
    const byDate = new Map(ledger.map(x => [x.date, x]));
    for (const row of mcSessions) {
      if (row && row.date) {
        byDate.set(row.date, row);
      }
    }
    ledger = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
    liveSourceOk = true;
    liveSourceName = 'NSE/BSE Cash Market Flows (via Moneycontrol)';
    liveDateISO = mcSessions[0].date;
  }

  // 2. Overlay official NSE fiidiiTradeReact row if NSE API responded (highest authority)
  if (Array.isArray(fiiRaw) && fiiRaw.length > 0) {
    const fiiRow = fiiRaw.find(r => String(r.category || '').toUpperCase().includes('FII'));
    const diiRow = fiiRaw.find(r => String(r.category || '').toUpperCase().includes('DII'));
    const rawDate = fiiRow?.date || diiRow?.date;
    const parsedIso = parseNseDateToISO(rawDate);

    if (parsedIso && fiiRow && diiRow) {
      const fiiNet = Number(parseFloat(fiiRow.netValue).toFixed(2));
      const diiNet = Number(parseFloat(diiRow.netValue).toFixed(2));
      const combined = Number((fiiNet + diiNet).toFixed(2));
      const label = rawDate.replace(/-/g, ' ');
      const entry = {
        date: parsedIso,
        label,
        fii: fiiNet,
        dii: diiNet,
        net: combined,
        fiiBuy: Number(parseFloat(fiiRow.buyValue).toFixed(2)),
        fiiSell: Number(parseFloat(fiiRow.sellValue).toFixed(2)),
        diiBuy: Number(parseFloat(diiRow.buyValue).toFixed(2)),
        diiSell: Number(parseFloat(diiRow.sellValue).toFixed(2)),
        note: 'Official NSE Daily Turnover',
        source: 'NSE India (fiidiiTradeReact)'
      };

      const existingIdx = ledger.findIndex(x => x.date === parsedIso);
      if (existingIdx >= 0) {
        ledger[existingIdx] = entry;
      } else {
        ledger.unshift(entry);
      }
      ledger.sort((a, b) => b.date.localeCompare(a.date));
      ledger = ledger.slice(0, 10);
      liveSourceOk = true;
      liveSourceName = 'NSE Cash Market Daily Turnover API + Historical Settlement';
      if (!liveDateISO || parsedIso > liveDateISO) liveDateISO = parsedIso;
    }
  }

  if (liveSourceOk && ledger.length > 0) {
    writeJsonAtomic(FII_LEDGER_FILE, ledger);
  }

  const latest = ledger[0] || null;
  return {
    asOf: latest ? sessionCloseISO(latest.date) : null,
    asOfDisplay: latest ? `${latest.label} (Provisional EOD)` : 'Unavailable',
    source: liveSourceOk
      ? liveSourceName
      : (latest ? 'Cached Institutional Cash Market Ledger (Live feeds unreachable)' : 'Institutional Cash Market Feed (Unavailable)'),
    liveFetchSucceeded: liveSourceOk,
    latestDateISO: liveDateISO || latest?.date || null,
    summary: latest
      ? {
          date: latest.date,
          label: latest.label,
          fiiNet: latest.fii,
          diiNet: latest.dii,
          combinedNet: latest.net
        }
      : null,
    sessions: ledger
  };
}

function buildBreadthSection(advanceRaw, compactStocks = [], sessionDate = null, fullStocks = []) {
  const universeCount = Array.isArray(compactStocks) ? compactStocks.length : 0;
  let above50Count = 0;
  let above200Count = 0;
  let highs52 = 0;
  let lows52 = 0;
  const fullBySym = new Map((fullStocks || []).map(s => [s.symbol, s]));
  for (const s of (compactStocks || [])) {
    if (s.above50Sma) above50Count++;
    if (s.above200Sma) above200Count++;
    const full = fullBySym.get(s.symbol);
    const distHigh = (full?.high52 && s.price) ? ((full.high52 - s.price) / full.high52) * 100 : s.dist52Pct;
    const distLow = (full?.low52 && s.price) ? ((s.price - full.low52) / full.low52) * 100 : null;
    if (distHigh != null && distHigh <= 5) highs52++;
    if (distLow != null && distLow <= 5) lows52++;
  }
  const dmaExtras = universeCount > 0 ? {
    universeCount,
    above50Count,
    above50Pct: Number(((above50Count / universeCount) * 100).toFixed(1)),
    above200Count,
    above200Pct: Number(((above200Count / universeCount) * 100).toFixed(1)),
    highs52,
    lows52
  } : {};

  const cnt = advanceRaw?.advance?.count;
  if (cnt && cnt.Total != null) {
    const adv = Number(cnt.Advances || 0);
    const dec = Number(cnt.Declines || 0);
    const unc = Number(cnt.Unchange || 0);
    const total = Number(cnt.Total || (adv + dec + unc));
    return {
      available: true,
      mode: 'nse_api',
      asOf: advanceRaw.timestamp || formatISTDateTime(new Date()),
      source: 'NSE India Live Market Breadth Feed',
      advances: adv,
      declines: dec,
      unchanged: unc,
      total,
      advancesPct: total > 0 ? Number(((adv / total) * 100).toFixed(1)) : 0,
      declinesPct: total > 0 ? Number(((dec / total) * 100).toFixed(1)) : 0,
      unchangedPct: total > 0 ? Number(((unc / total) * 100).toFixed(1)) : 0,
      ...dmaExtras
    };
  }

  // Fallback: compute real breadth directly across the loaded liquid NSE equity universe (MCap >= Rs 1,000 Cr)
  if (Array.isArray(compactStocks) && compactStocks.length > 0) {
    let adv = 0;
    let dec = 0;
    let unc = 0;
    for (const s of compactStocks) {
      if (s.chgPct > 0) adv++;
      else if (s.chgPct < 0) dec++;
      else unc++;
    }
    const total = adv + dec + unc;
    const asOfStr = sessionDate ? formatISTDateTime(sessionCloseISO(sessionDate)) : formatISTDateTime(new Date());
    return {
      available: total > 0,
      mode: 'universe_eod',
      asOf: asOfStr,
      source: `Computed from Loaded NSE Liquid Universe (${total.toLocaleString('en-IN')} Equities, MCap ≥ ₹1,000 Cr)`,
      advances: adv,
      declines: dec,
      unchanged: unc,
      total,
      advancesPct: total > 0 ? Number(((adv / total) * 100).toFixed(1)) : 0,
      declinesPct: total > 0 ? Number(((dec / total) * 100).toFixed(1)) : 0,
      unchangedPct: total > 0 ? Number(((unc / total) * 100).toFixed(1)) : 0,
      ...dmaExtras
    };
  }

  return {
    available: false,
    mode: 'unavailable',
    asOf: null,
    source: 'NSE India Market Breadth Feed (Unavailable)',
    advances: null,
    declines: null,
    unchanged: null,
    total: null
  };
}

const SECTOR_ROTATION_CATALOG = [
  { key: 'NIFTY_BANK', indexKey: 'BANK_NIFTY', name: 'Nifty Bank', yahooSymbol: '^NSEBANK', mappedSector: 'Financial Services' },
  { key: 'NIFTY_IT', indexKey: 'NIFTY_IT', name: 'Nifty IT', yahooSymbol: '^CNXIT', mappedSector: 'Information Technology' },
  { key: 'NIFTY_AUTO', indexKey: 'NIFTY_AUTO', name: 'Nifty Auto', yahooSymbol: '^CNXAUTO', mappedSector: 'Automobile and Auto Components' },
  { key: 'NIFTY_PHARMA', indexKey: 'NIFTY_PHARMA', name: 'Nifty Pharma', yahooSymbol: '^CNXPHARMA', mappedSector: 'Healthcare' },
  { key: 'NIFTY_FMCG', indexKey: 'NIFTY_FMCG', name: 'Nifty FMCG', yahooSymbol: '^CNXFMCG', mappedSector: 'Fast Moving Consumer Goods' },
  { key: 'NIFTY_METAL', indexKey: 'NIFTY_METAL', name: 'Nifty Metal', yahooSymbol: '^CNXMETAL', mappedSector: 'Metals & Mining' },
  { key: 'NIFTY_ENERGY', indexKey: 'NIFTY_ENERGY', name: 'Nifty Energy', yahooSymbol: '^CNXENERGY', mappedSector: 'Oil Gas & Consumable Fuels' },
  { key: 'NIFTY_PSU_BANK', indexKey: 'NIFTY_PSU_BANK', name: 'Nifty PSU Bank', yahooSymbol: '^CNXPSUBANK', mappedSector: 'Financial Services' },
  { key: 'NIFTY_REALTY', indexKey: 'NIFTY_REALTY', name: 'Nifty Realty', yahooSymbol: '^CNXREALTY', mappedSector: 'Realty' },
  { key: 'NIFTY_INFRA', indexKey: 'NIFTY_INFRA', name: 'Nifty Infra', yahooSymbol: '^CNXINFRA', mappedSector: 'Capital Goods' }
];

async function buildSectorRotationSection(indexBarsByKey, compactStocks, latestIndexDate, expectedLatestSession, yf) {
  const niftyBars = indexBarsByKey.get('NIFTY_50') || [];
  const niftyByDate = new Map(niftyBars.map(b => [b.date, b.c]));

  const retOver = (bars, endIdx, lookback) => {
    const startIdx = endIdx - lookback;
    if (startIdx < 0 || endIdx >= bars.length) return null;
    const c0 = bars[startIdx]?.c;
    const c1 = bars[endIdx]?.c;
    if (!c0 || c0 <= 0 || !c1 || c1 <= 0) return null;
    return ((c1 - c0) / c0) * 100;
  };

  const ratioScoreAt = (bars, offsetFromEnd) => {
    const endIdx = bars.length - 1 - offsetFromEnd;
    if (endIdx < 65) return null;
    const wRet = (lb) => {
      const i0 = endIdx - lb;
      if (i0 < 0) return null;
      const d0 = bars[i0].date;
      const d1 = bars[endIdx].date;
      const n0 = niftyByDate.get(d0);
      const n1 = niftyByDate.get(d1);
      if (!n0 || !n1 || !bars[i0].c || !bars[endIdx].c) return null;
      const r0 = bars[i0].c / n0;
      const r1 = bars[endIdx].c / n1;
      return ((r1 - r0) / r0) * 100;
    };
    const r1m = wRet(21);
    const r3m = wRet(63);
    if (r1m == null && r3m == null) return null;
    return (r1m ?? 0) * 0.4 + (r3m ?? 0) * 0.6;
  };

  const fetchedSeries = await runWithConcurrency(SECTOR_ROTATION_CATALOG, 4, async (item) => {
    let bars = indexBarsByKey.get(item.indexKey);
    if (!bars || bars.length < 70) {
      try {
        const res = await fetchDailyEodBars(item.yahooSymbol, expectedLatestSession, 1, 180, yf);
        bars = res?.bars || [];
      } catch (_) {
        bars = [];
      }
    }
    if (!bars || bars.length < 70) return null;
    const endIdx = bars.length - 1;
    const ret1W = retOver(bars, endIdx, 5);
    const ret1M = retOver(bars, endIdx, 21);
    const nEndIdx = niftyBars.length - 1;
    const nRet1W = retOver(niftyBars, nEndIdx, 5);
    const nRet1M = retOver(niftyBars, nEndIdx, 21);
    return {
      key: item.key,
      name: item.name,
      mappedSector: item.mappedSector,
      scoreNow: ratioScoreAt(bars, 0),
      score1W: ratioScoreAt(bars, 5),
      score1M: ratioScoreAt(bars, 21),
      ret1W: ret1W != null ? Number(ret1W.toFixed(2)) : null,
      ret1M: ret1M != null ? Number(ret1M.toFixed(2)) : null,
      alpha1W: (ret1W != null && nRet1W != null) ? Number((ret1W - nRet1W).toFixed(2)) : null,
      alpha1M: (ret1M != null && nRet1M != null) ? Number((ret1M - nRet1M).toFixed(2)) : null
    };
  });

  const valid = fetchedSeries.filter(x => x && x.scoreNow != null);
  const rankMap = (field) => {
    const sorted = [...valid].filter(x => x[field] != null).sort((a, b) => b[field] - a[field]);
    return new Map(sorted.map((x, idx) => [x.key, idx + 1]));
  };
  const rNow = rankMap('scoreNow');
  const r1W = rankMap('score1W');
  const r1M = rankMap('score1M');

  const indices = valid
    .map((x) => {
      const rank = rNow.get(x.key) ?? valid.length;
      const prev1W = r1W.get(x.key) ?? rank;
      const prev1M = r1M.get(x.key) ?? rank;
      const rank1WDelta = prev1W - rank;
      const rank1MDelta = prev1M - rank;
      let quadrant = 'Lagging';
      if (rank <= Math.ceil(valid.length / 2)) {
        quadrant = rank1MDelta >= 0 ? 'Leading' : 'Weakening';
      } else {
        quadrant = rank1MDelta > 0 ? 'Improving' : 'Lagging';
      }
      return {
        key: x.key,
        name: x.name,
        mappedSector: x.mappedSector,
        rank,
        rank1WDelta,
        rank1MDelta,
        ret1W: x.ret1W,
        ret1M: x.ret1M,
        alpha1W: x.alpha1W,
        alpha1M: x.alpha1M,
        quadrant
      };
    })
    .sort((a, b) => a.rank - b.rank);

  // Aggregate universe sectors by median RS and % above 50-DMA
  const secBuckets = new Map();
  for (const s of (compactStocks || [])) {
    if (!s.sector || s.sector === 'Unclassified') continue;
    if (!secBuckets.has(s.sector)) secBuckets.set(s.sector, []);
    secBuckets.get(s.sector).push(s);
  }
  const universeSectors = Array.from(secBuckets.entries())
    .filter(([, arr]) => arr.length >= 5)
    .map(([sector, arr]) => {
      const rsVals = arr.map(s => s.rs).filter(v => v != null).sort((a, b) => a - b);
      const medianRs = rsVals.length ? rsVals[Math.floor(rsVals.length / 2)] : 0;
      const above50 = arr.filter(s => s.above50Sma).length;
      return {
        sector,
        count: arr.length,
        medianRs,
        above50Pct: Number(((above50 / arr.length) * 100).toFixed(1))
      };
    })
    .sort((a, b) => b.medianRs - a.medianRs)
    .slice(0, 16);

  return {
    asOf: latestIndexDate,
    indices,
    universeSectors
  };
}

function buildFactBackedBullets({ indices, stocks, fiiDii, breadth, sessionDate, universeStats }) {
  const bullets = [];
  const sessionCloseStr = `${sessionDate} 15:30 IST`;
  const nifty50 = indices.find(i => i.key === 'NIFTY_50');
  const nifty500 = indices.find(i => i.key === 'NIFTY_500');
  const bankNifty = indices.find(i => i.key === 'BANK_NIFTY');
  const midcap = indices.find(i => i.key === 'NIFTY_MIDCAP_150') || indices.find(i => i.key === 'NIFTY_MIDCAP_100');
  const smallcap = indices.find(i => i.key === 'NIFTY_SMALLCAP_250') || indices.find(i => i.key === 'NIFTY_SMALLCAP_100');

  if (nifty50 && nifty500) {
    bullets.push({
      category: 'Benchmark Close',
      tag: 'macro',
      title: `NIFTY 50 closed at ${nifty50.price.toLocaleString('en-IN')} (${nifty50.chgPct >= 0 ? '+' : ''}${nifty50.chgPct}%) • NIFTY 500 at ${nifty500.price.toLocaleString('en-IN')} (${nifty500.chgPct >= 0 ? '+' : ''}${nifty500.chgPct}%)`,
      desc: `Latest completed EOD settlement (${sessionDate}). NIFTY 50 is ${nifty50.price > nifty50.ema21 ? 'above' : 'below'} its 21 EMA (${nifty50.ema21.toLocaleString('en-IN')}) with RSI(14) at ${nifty50.rsi14}.`,
      asOf: sessionCloseStr,
      source: nifty50.source
    });
  }

  if (universeStats) {
    bullets.push({
      category: 'Universe Coverage',
      tag: 'macro',
      title: `Rule-Based NSE Screen: ${stocks.length.toLocaleString('en-IN')} Equities Loaded (MCap ≥ ₹${universeStats.minMcapCr} Cr)`,
      desc: `Tier breakdown — Large-Cap (1–100): ${universeStats.large}, Mid-Cap (101–250): ${universeStats.mid}, Small-Cap (251–500): ${universeStats.small}, Micro-Cap (501+): ${universeStats.micro}. Adjusted close prices used for all quant & RS returns.`,
      asOf: sessionCloseStr,
      source: 'NSE EQUITY_L.csv + Yahoo Finance EOD'
    });
  }

  if (fiiDii?.summary) {
    const s = fiiDii.summary;
    bullets.push({
      category: 'Institutional Flows',
      tag: 'institutional',
      title: `FII Net ${s.fiiNet >= 0 ? '+' : ''}₹${s.fiiNet.toLocaleString('en-IN')} Cr • DII Net ${s.diiNet >= 0 ? '+' : ''}₹${s.diiNet.toLocaleString('en-IN')} Cr (${s.label})`,
      desc: `Combined institutional cash flow stood at ${s.combinedNet >= 0 ? '+' : ''}₹${s.combinedNet.toLocaleString('en-IN')} Cr in the latest NSE turnover report.`,
      asOf: fiiDii.asOfDisplay,
      source: fiiDii.source
    });
  }

  if (breadth?.available) {
    bullets.push({
      category: 'Market Breadth',
      tag: 'breadth',
      title: `NSE Breadth: ${breadth.advances.toLocaleString()} Advances vs ${breadth.declines.toLocaleString()} Declines (${breadth.advancesPct}% Adv)`,
      desc: `${breadth.total.toLocaleString()} NSE stocks tracked (${breadth.unchanged} unchanged) in the latest breadth snapshot.`,
      asOf: breadth.asOf,
      source: breadth.source
    });
  }

  if (bankNifty && midcap && smallcap) {
    const fmtChg = (idx) => idx.chgPct != null ? `${idx.chgPct >= 0 ? '+' : ''}${idx.chgPct}%` : `Close ${idx.price.toLocaleString('en-IN')}`;
    bullets.push({
      category: 'Broader Market',
      tag: 'sectoral',
      title: `${bankNifty.name} ${fmtChg(bankNifty)} • ${midcap.name} ${fmtChg(midcap)} • ${smallcap.name} ${fmtChg(smallcap)}`,
      desc: `Cross-cap EOD performance comparison: ${bankNifty.name} settled at ${bankNifty.price.toLocaleString('en-IN')}, ${midcap.name} at ${midcap.price.toLocaleString('en-IN')}, ${smallcap.name} at ${smallcap.price.toLocaleString('en-IN')}.`,
      asOf: sessionCloseStr,
      source: 'Yahoo Finance (NSE Indices EOD)'
    });
  }

  const topRs = [...stocks].sort((a, b) => b.rs - a.rs).slice(0, 3);
  if (topRs.length > 0) {
    bullets.push({
      category: 'RS Leaders',
      tag: 'sectoral',
      title: `Top Universe RS Leaders: ${topRs.map(s => `${s.symbol} (RS ${s.rs})`).join(', ')}`,
      desc: `Percentile ranked by weighted adjusted 3/6/9/12M returns (40/20/20/20%) across all ${stocks.length.toLocaleString('en-IN')} qualifying NSE equities.`,
      asOf: sessionCloseStr,
      source: 'NSE Adjusted Close Returns (EOD)'
    });
  }

  const topGainer = [...stocks].sort((a, b) => b.chgPct - a.chgPct)[0];
  const topLoser = [...stocks].sort((a, b) => a.chgPct - b.chgPct)[0];
  if (topGainer && topLoser) {
    bullets.push({
      category: 'Session Movers',
      tag: 'order',
      title: `Top Gainer: ${topGainer.symbol} (${topGainer.chgPct >= 0 ? '+' : ''}${topGainer.chgPct}%) • Weakest: ${topLoser.symbol} (${topLoser.chgPct >= 0 ? '+' : ''}${topLoser.chgPct}%)`,
      desc: `${topGainer.symbol} closed at ₹${topGainer.price.toLocaleString('en-IN')} (${topGainer.volRatio}x 20D avg vol); ${topLoser.symbol} closed at ₹${topLoser.price.toLocaleString('en-IN')}.`,
      asOf: sessionCloseStr,
      source: 'Yahoo Finance EOD'
    });
  }

  const sectorals = indices.filter(i => i.group === 'Sectoral').sort((a, b) => b.chgPct - a.chgPct);
  if (sectorals.length >= 2) {
    const best = sectorals[0];
    const worst = sectorals[sectorals.length - 1];
    bullets.push({
      category: 'Sector Rotation',
      tag: 'sectoral',
      title: `Leading Sector: ${best.name} (${best.chgPct >= 0 ? '+' : ''}${best.chgPct}%) • Lagging: ${worst.name} (${worst.chgPct >= 0 ? '+' : ''}${worst.chgPct}%)`,
      desc: `${best.name} settled at ${best.price.toLocaleString('en-IN')} while ${worst.name} closed at ${worst.price.toLocaleString('en-IN')}.`,
      asOf: sessionCloseStr,
      source: 'Yahoo Finance (NSE Indices EOD)'
    });
  }

  return bullets;
}

/**
 * Main loader for market data, full stock details, and batched history snapshots.
 * Returns `{ ...payload, _detailsBySymbol, _historyBySymbol }` (note: underscore fields are non-enumerable
 * or stripped before JSON API/market.json serialization so market.json stays compact).
 */
async function getMarketData(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && marketCache.data && (now - marketCache.fetchedAt) < CACHE_TTL_MS) {
    return {
      ...marketCache.data,
      meta: {
        ...marketCache.data.meta,
        cacheHit: true,
        cacheAgeSeconds: Math.round((now - marketCache.fetchedAt) / 1000)
      }
    };
  }

  if (inflightMarketPromise) {
    return inflightMarketPromise;
  }

  inflightMarketPromise = (async () => {
    try {
      const cfg = loadScreenerConfig();
      const workerUrl = resolveWorkerUrl(cfg);
      const expectedLatestSession = getLatestCompletedSessionDate(new Date());
      const yf = await getYahooFinance(cfg);
      console.log(`Yahoo transport mode: ${yf.mode === 'worker' ? `Cloudflare Worker (${workerUrl})` : 'Direct yahoo-finance2'}`);

      // Stage 1 & 2: Two-stage rule-based NSE universe + sector cache
      const universeRes = await buildAndSaveUniverse(yf);
      const universe = universeRes.universe;
      const stage2QuoteMap = universeRes.quoteMap || new Map();

      // Fetch quotes for benchmark indices
      const idxQuoteMap = new Map();
      try {
        const idxQuotes = await yf.quote(INDEX_CATALOG.filter(i => !i.optional).map(i => i.yahooSymbol));
        for (const q of idxQuotes) {
          if (q && q.symbol) idxQuoteMap.set(q.symbol, q);
        }
      } catch (e) {
        console.warn('Index quote fetch partial failure:', e.message);
      }

      // Fetch Index EOD bars (including optional Nifty Microcap 250 probe)
      const indexResults = await runWithConcurrency(INDEX_CATALOG, 4, async (idxMeta) => {
        if (!idxMeta.hasFullHistory) {
          const q = idxQuoteMap.get(idxMeta.yahooSymbol);
          const marketTimeDate = q?.regularMarketTime ? toISTDateStr(q.regularMarketTime) : null;
          const isNewerLiveSession = Boolean(marketTimeDate && marketTimeDate > expectedLatestSession && q?.regularMarketPreviousClose);
          const eodPrice = isNewerLiveSession
            ? Number(q.regularMarketPreviousClose.toFixed(2))
            : (q?.regularMarketPrice ? Number(q.regularMarketPrice.toFixed(2)) : null);

          if (eodPrice == null) return null;

          const eodPrevClose = !isNewerLiveSession && q?.regularMarketPreviousClose != null
            ? Number(q.regularMarketPreviousClose.toFixed(2))
            : null;
          const eodChg = !isNewerLiveSession && q?.regularMarketChange != null
            ? Number(q.regularMarketChange.toFixed(2))
            : null;
          const eodChgPct = !isNewerLiveSession && q?.regularMarketChangePercent != null
            ? Number(q.regularMarketChangePercent.toFixed(2))
            : null;

          return {
            key: idxMeta.key,
            name: idxMeta.name,
            yahooSymbol: idxMeta.yahooSymbol,
            group: idxMeta.group,
            sessionDate: expectedLatestSession,
            asOf: sessionCloseISO(expectedLatestSession),
            source: 'Yahoo Finance (NSE Index EOD Quote)',
            price: eodPrice,
            prevClose: eodPrevClose,
            chg: eodChg,
            chgPct: eodChgPct,
            high52: q?.fiftyTwoWeekHigh ? Number(q.fiftyTwoWeekHigh.toFixed(2)) : null,
            low52: q?.fiftyTwoWeekLow ? Number(q.fiftyTwoWeekLow.toFixed(2)) : null,
            ema21: null,
            sma50: null,
            sma200: null,
            rsi14: null,
            trend: 'EOD Quote (1Y series via Midcap 150 / Smallcap 250)',
            bars: []
          };
        }

        try {
          const { bars, meta } = await fetchDailyEodBars(idxMeta.yahooSymbol, expectedLatestSession, cfg.MAX_RETRIES, 1120, yf);
          if (!bars || bars.length < 2) {
            if (idxMeta.optional) return null;
            throw new Error(`Insufficient EOD bars for index ${idxMeta.yahooSymbol}`);
          }
          const tech = computeTechnicals(bars);
          const latestBar = bars[bars.length - 1];
          const q = idxQuoteMap.get(idxMeta.yahooSymbol);
          const trendLabel = tech.price > tech.ema21 && tech.ema21 > tech.sma50
            ? 'Above 21 EMA & 50 SMA'
            : tech.price > tech.sma200
              ? 'Above 200 SMA'
              : 'Below Major MAs';

          // Sanity-check 52-week High/Low against actual bar history and latest close
          const rawHigh52 = q?.fiftyTwoWeekHigh || meta?.fiftyTwoWeekHigh || tech.high52;
          const rawLow52 = q?.fiftyTwoWeekLow || meta?.fiftyTwoWeekLow || tech.low52;
          const validQuoteRange =
            Number.isFinite(rawHigh52) &&
            Number.isFinite(rawLow52) &&
            rawHigh52 >= tech.price * 0.995 &&
            rawLow52 <= tech.price * 1.005 &&
            rawLow52 > 0 &&
            rawHigh52 > rawLow52 * 1.02;
          const safeHigh52 = Number(Math.max(validQuoteRange ? rawHigh52 : tech.high52, tech.price).toFixed(2));
          const safeLow52 = Number(Math.min(validQuoteRange ? rawLow52 : tech.low52, tech.price).toFixed(2));

          return {
            key: idxMeta.key,
            name: idxMeta.name,
            yahooSymbol: idxMeta.yahooSymbol,
            group: idxMeta.group,
            sessionDate: latestBar.date,
            asOf: sessionCloseISO(latestBar.date),
            source: 'Yahoo Finance (NSE Indices EOD)',
            price: tech.price,
            prevClose: tech.prevClose,
            chg: tech.chg,
            chgPct: tech.chgPct,
            high52: safeHigh52,
            low52: safeLow52,
            ema21: tech.ema21,
            sma50: tech.sma50,
            sma200: tech.sma200,
            rsi14: tech.rsi14,
            trend: trendLabel,
            bars
          };
        } catch (err) {
          if (idxMeta.optional) {
            console.log(`Optional index ${idxMeta.name} (${idxMeta.yahooSymbol}) unavailable; falling back cleanly.`);
            return null;
          }
          throw err;
        }
      });

      const indexBarsByKey = new Map();
      const indicesPublic = indexResults.filter(Boolean).map(({ bars, ...rest }) => {
        if (bars && bars.length > 0) indexBarsByKey.set(rest.key, bars);
        return rest;
      });

      const nifty50Bars = indexBarsByKey.get('NIFTY_50');
      const n500Bars = indexBarsByKey.get('NIFTY_500');
      const microBars = indexBarsByKey.get('NIFTY_MICROCAP_250');
      const hasMicrocapIndex = Boolean(microBars && microBars.length >= cfg.MIN_BARS);

      if (!nifty50Bars || !n500Bars) {
        throw new Error('Core Nifty 50 / Nifty 500 benchmark bars unavailable.');
      }

      const latestIndexDate = nifty50Bars[nifty50Bars.length - 1].date;

      // Persist Nifty 500 trimmed history for RS charts
      const n500HistPayload = {
        symbol: '^CRSLDX',
        yahooSymbol: '^CRSLDX',
        name: 'NIFTY 500',
        asOf: sessionCloseISO(n500Bars[n500Bars.length - 1].date),
        asOfDisplay: formatISTDateTime(sessionCloseISO(n500Bars[n500Bars.length - 1].date)),
        source: 'Yahoo Finance Daily OHLCV',
        bars: n500Bars.slice(-(cfg.HISTORY_BARS_OUTPUT || 460))
      };
      historyCache.set('^CRSLDX', { data: n500HistPayload, fetchedAt: Date.now() });
      writeJsonAtomic(path.join(HISTORY_DIR, `${sanitizeSymbolFilename('^CRSLDX')}.json`), n500HistPayload);

      // Stage 3: Fetch daily OHLCV history in batches of 15 with 1s pause and 2 retries
      const failedBySymbol = new Map();
      const skippedList = [];
      const fallbackUsedList = [];
      const detailsBySymbol = new Map();
      const historyBySymbol = new Map();
      historyBySymbol.set('^CRSLDX', n500HistPayload);

      const effectiveBatchSize = Math.max(1, Number(process.env.BATCH_SIZE) || cfg.BATCH_SIZE || 20);
      const effectiveBatchPause = process.env.BATCH_PAUSE_MS != null && process.env.BATCH_PAUSE_MS !== ''
        ? Math.max(0, Number(process.env.BATCH_PAUSE_MS))
        : (cfg.BATCH_PAUSE_MS ?? 400);

      function buildStockEntryFromBars(stockMeta, bars) {
        // Quality check 1: minimum bars (default 252)
        if (!bars || bars.length < cfg.MIN_BARS) {
          const reason = `Insufficient bars (${bars ? bars.length : 0} < ${cfg.MIN_BARS})`;
          skippedList.push({ symbol: stockMeta.symbol, reason });
          return null;
        }

        // Quality check 2: <= 10% zero-volume days in the last MIN_BARS sessions
        const recentWindow = bars.slice(-cfg.MIN_BARS);
        const zeroVolDays = recentWindow.filter(b => !b.v || b.v <= 0).length;
        const zeroVolPct = (zeroVolDays / cfg.MIN_BARS) * 100;
        if (zeroVolPct > (cfg.MAX_ZERO_VOL_PCT ?? 10)) {
          const reason = `Zero-volume days ${zeroVolDays}/${cfg.MIN_BARS} (${zeroVolPct.toFixed(1)}% > ${cfg.MAX_ZERO_VOL_PCT}%)`;
          skippedList.push({ symbol: stockMeta.symbol, reason });
          return null;
        }

        // Persist up to 3Y bars (780 trading sessions) to data/history/<SYM>.json for 3Y weekly & full SMA 200 charts
        const trimmedBars = bars.slice(-(Math.max(cfg.HISTORY_BARS_OUTPUT || 780, 780)));
        const latestBarDate = trimmedBars[trimmedBars.length - 1].date;
        const histPayload = {
          symbol: stockMeta.symbol,
          yahooSymbol: stockMeta.yahooSymbol,
          name: stockMeta.name,
          asOf: sessionCloseISO(latestBarDate),
          asOfDisplay: formatISTDateTime(sessionCloseISO(latestBarDate)),
          source: 'Yahoo Finance Daily OHLCV',
          bars: trimmedBars
        };
        historyCache.set(stockMeta.symbol, { data: histPayload, fetchedAt: Date.now() });
        historyBySymbol.set(stockMeta.symbol, histPayload);
        writeJsonAtomic(path.join(HISTORY_DIR, `${sanitizeSymbolFilename(stockMeta.symbol)}.json`), histPayload);

        // Compute technicals (ret3M/6M/9M/12M use adjusted close!) & corporate-action anomaly detection
        const tech = computeTechnicals(bars);
        const anomaly = detectPriceAnomalies(bars, 252);
        const q = stage2QuoteMap.get(stockMeta.yahooSymbol);
        const mcapCr = stockMeta.marketCapCr != null
          ? Math.round(stockMeta.marketCapCr)
          : (q?.marketCap ? Math.round(q.marketCap / 1e7) : null);
        const cap = stockMeta.cap || stockMeta.defaultCap;
        const bmInfo = benchmarkForCap(cap, hasMicrocapIndex);
        const relevantBmBars = indexBarsByKey.get(bmInfo.key) || nifty50Bars;

        const quantRelevant = computeBenchmarkComparison(bars, relevantBmBars);
        const quantNifty500 = computeBenchmarkComparison(bars, n500Bars);

        const rawHigh52 = stockMeta.high52 || q?.fiftyTwoWeekHigh || tech.high52;
        const rawLow52 = stockMeta.low52 || q?.fiftyTwoWeekLow || tech.low52;
        const validStockRange =
          Number.isFinite(rawHigh52) &&
          Number.isFinite(rawLow52) &&
          rawHigh52 >= tech.price * 0.995 &&
          rawLow52 <= tech.price * 1.005 &&
          rawLow52 > 0;
        const high52 = Number(Math.max(validStockRange ? rawHigh52 : tech.high52, tech.price).toFixed(2));
        const low52 = Number(Math.min(validStockRange ? rawLow52 : tech.low52, tech.price).toFixed(2));
        const dist52Pct = high52 > 0 ? Number((Math.abs((tech.price - high52) / high52) * 100).toFixed(2)) : 0;

        const breakout52W = compute52WBreakoutFlags(bars);
        const circuitLimit = detectCircuitLimit(bars, tech.chgPct);
        const tradedValCr = (tech.latestVolume > 0 && tech.price > 0)
          ? Number(((tech.latestVolume * tech.price) / 1e7).toFixed(2))
          : 0;

        return {
          symbol: stockMeta.symbol,
          yahooSymbol: stockMeta.yahooSymbol,
          name: stockMeta.name,
          sector: stockMeta.sector || 'Unclassified',
          cap,
          rank: stockMeta.rank ?? null,
          marketCapCr: mcapCr,
          avgTradedValCr: stockMeta.avgTradedValCr != null ? Number(stockMeta.avgTradedValCr.toFixed(2)) : null,
          benchmarkName: bmInfo.name,
          benchmarkKey: bmInfo.key,
          sessionDate: latestBarDate,
          asOf: sessionCloseISO(latestBarDate),
          source: 'Yahoo Finance (NSE EOD)',
          price: tech.price,
          prevClose: tech.prevClose,
          chg: tech.chg,
          chgPct: tech.chgPct,
          isUpper: tech.isUpper,
          high52,
          low52,
          dist52Pct,
          isNew52WHigh: breakout52W.isNew52WHigh,
          isNew52WLow: breakout52W.isNew52WLow,
          circuitLimit,
          tradedValCr,
          volRatio: tech.volRatio,
          latestVolume: tech.latestVolume,
          barsCount: bars.length,
          zeroVolDays252: zeroVolDays,
          ema21: tech.ema21,
          sma50: tech.sma50,
          sma200: tech.sma200,
          rsi14: tech.rsi14,
          macd: tech.macd,
          macdSig: tech.macdSig,
          macdHist: tech.macdHist,
          ret3M: tech.ret3M,
          ret6M: tech.ret6M,
          ret9M: tech.ret9M,
          ret12M: tech.ret12M,
          ...(anomaly.hasAnomaly ? { dataFlags: anomaly.flags } : {}),
          quant: {
            relevantBenchmark: bmInfo.name,
            relevant: quantRelevant,
            nifty500: quantNifty500
          }
        };
      }

      const rawStockResults = await processInBatches(
        universe,
        effectiveBatchSize,
        effectiveBatchPause,
        async (stockMeta) => {
          try {
            const { bars } = await fetchDailyEodBars(
              stockMeta.yahooSymbol,
              expectedLatestSession,
              cfg.MAX_RETRIES ?? 2,
              1120,
              yf
            );
            return buildStockEntryFromBars(stockMeta, bars);
          } catch (stockErr) {
            console.warn(`Failed ${stockMeta.symbol} (${stockMeta.yahooSymbol}): ${stockErr.message}`);
            failedBySymbol.set(stockMeta.symbol, { stockMeta, reason: stockErr.message });
            return null;
          }
        }
      );

      const fullStockEntries = rawStockResults.filter(Boolean);

      // Recovery pass: gently retry any stocks that failed Stage 3 (prioritizing Large/Mid-Caps first)
      if (failedBySymbol.size > 0) {
        const retryTargets = Array.from(failedBySymbol.values())
          .sort((a, b) => (a.stockMeta.rank ?? 99999) - (b.stockMeta.rank ?? 99999));
        console.log(`Stage 3 recovery pass for ${retryTargets.length} failed stock(s)...`);
        await sleep(2000);

        const recovered = await runWithConcurrency(retryTargets, 3, async ({ stockMeta }) => {
          try {
            const { bars } = await fetchDailyEodBars(
              stockMeta.yahooSymbol,
              expectedLatestSession,
              3,
              1120,
              yf
            );
            failedBySymbol.delete(stockMeta.symbol);
            return buildStockEntryFromBars(stockMeta, bars);
          } catch (retryErr) {
            failedBySymbol.set(stockMeta.symbol, { stockMeta, reason: retryErr.message });
            // Final fallback: reuse recent verified on-disk history for this symbol (within 5 trading days)
            // so transient Yahoo rate-limiting never drops bellwethers like RELIANCE or TCS
            const safeName = `${sanitizeSymbolFilename(stockMeta.symbol)}.json`;
            const diskHist = readJsonSafe(path.join(HISTORY_DIR, safeName))
              || readJsonSafe(path.join(__dirname, '..', 'web', 'data', 'history', safeName));
            if (diskHist && Array.isArray(diskHist.bars) && diskHist.bars.length >= cfg.MIN_BARS) {
              const lastBarDate = diskHist.bars[diskHist.bars.length - 1]?.date;
              const ageDays = lastBarDate ? countTradingDaysBetween(lastBarDate, expectedLatestSession) : 99;
              if (ageDays <= 5) {
                failedBySymbol.delete(stockMeta.symbol);
                fallbackUsedList.push(stockMeta.symbol);
                console.warn(`Recovered ${stockMeta.symbol} from verified cached history (${lastBarDate}).`);
                return buildStockEntryFromBars(stockMeta, diskHist.bars);
              }
            }
            return null;
          }
        });
        for (const entry of recovered) {
          if (entry) fullStockEntries.push(entry);
        }
      }

      const failedList = Array.from(failedBySymbol.entries()).map(([symbol, info]) => ({
        symbol,
        reason: info.reason
      }));

      if (fullStockEntries.length === 0) {
        throw new Error('All universe stocks failed or were skipped.');
      }

      // Compute RS rank percentile across the entire final valid universe
      assignUniverseRSPercentiles(fullStockEntries);

      // Persist full per-stock quant detail files (data/stocks/<SYM>.json) & build compact market.json rows
      const compactStocks = [];
      const tierCounts = { large: 0, mid: 0, small: 0, micro: 0 };

      for (const s of fullStockEntries) {
        if (s.cap === 'Large-Cap') tierCounts.large++;
        else if (s.cap === 'Mid-Cap') tierCounts.mid++;
        else if (s.cap === 'Small-Cap') tierCounts.small++;
        else tierCounts.micro++;

        detailsBySymbol.set(s.symbol, s);
        stockDetailCache.set(s.symbol, { data: s, fetchedAt: Date.now() });
        writeJsonAtomic(path.join(STOCKS_DIR, `${sanitizeSymbolFilename(s.symbol)}.json`), s);

        compactStocks.push({
          symbol: s.symbol,
          yahooSymbol: s.yahooSymbol,
          name: s.name,
          sector: s.sector,
          cap: s.cap,
          rank: s.rank,
          marketCapCr: s.marketCapCr,
          price: s.price,
          chgPct: s.chgPct,
          rs: s.rs,
          rsi14: s.rsi14,
          dist52Pct: s.dist52Pct,
          high52: s.high52,
          low52: s.low52,
          isNew52WHigh: Boolean(s.isNew52WHigh),
          isNew52WLow: Boolean(s.isNew52WLow),
          circuitLimit: s.circuitLimit || null,
          tradedValCr: s.tradedValCr ?? 0,
          above50Sma: s.price != null && s.sma50 != null ? s.price > s.sma50 : false,
          above200Sma: s.price != null && s.sma200 != null ? s.price > s.sma200 : false,
          alpha3M: s.quant?.relevant?.['3M']?.alpha ?? null,
          volRatio: s.volRatio,
          sd1Y: s.quant?.relevant?.['1Y']?.sdStock ?? null,
          beta1Y: s.quant?.relevant?.['1Y']?.beta ?? null,
          benchmarkName: s.benchmarkName,
          ...(s.dataFlags ? { dataFlags: s.dataFlags } : {})
        });
      }

      // Fetch NSE Supplementary Data + Moneycontrol FII/DII + Enriched Quarterly Results + Sector Rotation + Corporate Announcements concurrently
      const [nseData, mcFiiSessions, enrichedResultsPayload, sectorRotation, announcements] = await Promise.all([
        fetchNseSupplementaryData(),
        fetchMoneycontrolFiiDii(),
        fetchEnrichedQuarterlyResults(fullStockEntries, yf),
        buildSectorRotationSection(indexBarsByKey, compactStocks, latestIndexDate, expectedLatestSession, yf),
        fetchOfficialNseAnnouncements(compactStocks, { now: new Date(), sessionDate: latestIndexDate })
      ]);

      const highsLows52W = buildHighsLows52WSection(compactStocks, latestIndexDate);
      const volumeMovers = buildVolumeMoversSection(compactStocks, cfg, latestIndexDate, announcements);

      const quarterlyResults = enrichedResultsPayload.items || [];
      const fiiDii = mergeFiiDiiLedger(nseData.fiiRaw, mcFiiSessions);
      const breadth = buildBreadthSection(nseData.advanceRaw, compactStocks, latestIndexDate, fullStockEntries);
      if (indexBarsByKey.has('NIFTY_50')) {
        const niftyHistPayload = {
          symbol: '_NIFTY50',
          yahooSymbol: '^NSEI',
          name: 'NIFTY 50',
          asOf: sessionCloseISO(latestIndexDate),
          asOfDisplay: formatISTDateTime(sessionCloseISO(latestIndexDate)),
          source: 'Yahoo Finance (NSE EOD 3Y)',
          bars: indexBarsByKey.get('NIFTY_50').slice(-780)
        };
        historyCache.set('_NIFTY50', { data: niftyHistPayload, fetchedAt: Date.now() });
        historyBySymbol.set('_NIFTY50', niftyHistPayload);
        writeJsonAtomic(path.join(HISTORY_DIR, '_NIFTY50.json'), niftyHistPayload);
      }
      const earningsRadar = await buildCombinedEarningsRadar(
        nseData.eventsRaw,
        fullStockEntries,
        yf,
        enrichedResultsPayload.quoteSummaryCache
      );
      const bullets = buildFactBackedBullets({
        indices: indicesPublic,
        stocks: compactStocks,
        fiiDii,
        breadth,
        sessionDate: latestIndexDate,
        universeStats: {
          ...tierCounts,
          minMcapCr: cfg.MIN_MCAP_CR
        }
      });

      const tradingDaysOld = countTradingDaysBetween(latestIndexDate, expectedLatestSession);
      const isStale = tradingDaysOld >= 1 || latestIndexDate !== expectedLatestSession;
      const generatedAt = new Date().toISOString();
      const microBmUsed = hasMicrocapIndex ? 'NIFTY MICROCAP 250' : 'NIFTY SMALLCAP 250';

      const payload = {
        meta: {
          asOf: sessionCloseISO(latestIndexDate),
          asOfDisplay: formatISTDateTime(sessionCloseISO(latestIndexDate)),
          generatedAt,
          generatedAtIST: formatISTDateTime(generatedAt),
          sessionDate: latestIndexDate,
          expectedSessionDate: expectedLatestSession,
          tradingDaysOld,
          isStale,
          fromSnapshot: false,
          cacheHit: false,
          workerUrl: workerUrl || '',
          livePollIntervalMs: cfg.LIVE_POLL_INTERVAL_MS || 25000,
          yahooTransport: yf.mode,
          universeStage1Count: universeRes.stage1Count,
          universeFullCount: universeRes.fullUniverseCount,
          universeTotal: universe.length,
          universeCount: compactStocks.length,
          capTiers: tierCounts,
          microcapBenchmarkUsed: microBmUsed,
          skippedSymbols: skippedList.map(x => x.symbol),
          skippedDetails: skippedList,
          failedSymbols: failedList.map(x => x.symbol),
          failedDetails: failedList,
          reusedSavedUniverse: Boolean(universeRes.reusedSavedUniverse),
          maxStocksApplied: universeRes.maxStocksApplied,
          configUsed: {
            MIN_MCAP_CR: cfg.MIN_MCAP_CR,
            MIN_AVG_TRADED_VALUE_CR: cfg.MIN_AVG_TRADED_VALUE_CR,
            MIN_BARS: cfg.MIN_BARS,
            MAX_ZERO_VOL_PCT: cfg.MAX_ZERO_VOL_PCT,
            VOLUME_MOVER_MIN_CHG_PCT: cfg.VOLUME_MOVER_MIN_CHG_PCT ?? 5,
            VOLUME_MOVER_MIN_VOL_RATIO: cfg.VOLUME_MOVER_MIN_VOL_RATIO ?? 2
          },
          source: yf.mode === 'worker'
            ? 'NSE EQUITY_L.csv + Yahoo Finance EOD (via Cloudflare Worker) + NSE India API'
            : 'NSE EQUITY_L.csv + Yahoo Finance EOD (yahoo-finance2) + NSE India API'
        },
        indices: indicesPublic,
        stocks: compactStocks,
        fiiDii,
        breadth,
        highsLows52W,
        volumeMovers,
        announcements,
        sectorRotation,
        bullets,
        results: {
          asOf: formatISTDateTime(generatedAt),
          source: 'Screener.in (Consolidated/Standalone Quarterly Filings) + Yahoo Finance Consensus + Google News RSS',
          items: quarterlyResults
        },
        earningsRadar
      };

      // Cache in memory and persist compact market snapshot to disk
      marketCache = { data: payload, fetchedAt: Date.now() };
      writeJsonAtomic(SNAPSHOT_FILE, payload);

      // Attach non-enumerable maps so build-static-data.js can write web/data/stocks/ & web/data/history/ directly
      Object.defineProperty(payload, '_detailsBySymbol', { value: detailsBySymbol, enumerable: false });
      Object.defineProperty(payload, '_historyBySymbol', { value: historyBySymbol, enumerable: false });

      return payload;
    } catch (liveErr) {
      // Never swallow JavaScript programming errors (e.g. ReferenceError / TypeError / SyntaxError)
      // into a silent cached snapshot fallback.
      if (
        liveErr instanceof ReferenceError ||
        liveErr instanceof TypeError ||
        liveErr instanceof SyntaxError ||
        liveErr instanceof RangeError
      ) {
        console.error('Fatal programming error in live market refresh:', liveErr);
        throw liveErr;
      }

      console.error('Live market fetch failed:', liveErr.message);

      const snapshot = readJsonSafe(SNAPSHOT_FILE);
      if (snapshot && snapshot.meta && snapshot.meta.sessionDate) {
        const expectedLatestSession = getLatestCompletedSessionDate(new Date());
        const tradingDaysOld = countTradingDaysBetween(snapshot.meta.sessionDate, expectedLatestSession);
        const isStale = tradingDaysOld >= 1 || snapshot.meta.sessionDate !== expectedLatestSession;
        return {
          ...snapshot,
          meta: {
            ...snapshot.meta,
            expectedSessionDate: expectedLatestSession,
            tradingDaysOld,
            isStale,
            fromSnapshot: true,
            cacheHit: false,
            liveError: liveErr.message
          }
        };
      }

      throw liveErr;
    } finally {
      inflightMarketPromise = null;
    }
  })();

  return inflightMarketPromise;
}

/**
 * Fetches full quant detail for /api/stock/:symbol (15m memory cache + disk snapshot).
 */
async function getStockDetail(rawSymbol) {
  const clean = String(rawSymbol || '').trim().toUpperCase();
  if (!clean) throw new Error('Symbol parameter is required.');

  const now = Date.now();
  const cached = stockDetailCache.get(clean);
  if (cached && (now - cached.fetchedAt) < CACHE_TTL_MS) {
    return cached.data;
  }

  const diskFile = path.join(STOCKS_DIR, `${sanitizeSymbolFilename(clean)}.json`);
  const disk = readJsonSafe(diskFile);
  if (disk) {
    stockDetailCache.set(clean, { data: disk, fetchedAt: now });
    return disk;
  }

  throw new Error(`Stock detail not found for ${clean}`);
}

/**
 * Fetches real daily OHLCV history (last 300 bars) for /api/history/:symbol.
 */
async function getSymbolHistory(rawSymbol) {
  const clean = String(rawSymbol || '').trim().toUpperCase();
  if (!clean) {
    throw new Error('Symbol parameter is required.');
  }

  const universe = loadStockUniverse();
  const stockMeta = universe.find(s => s.symbol === clean || s.yahooSymbol.toUpperCase() === clean);
  const indexMeta = INDEX_CATALOG.find(i => i.key === clean || i.yahooSymbol.toUpperCase() === clean);

  const yahooSymbol = stockMeta ? stockMeta.yahooSymbol : (indexMeta ? indexMeta.yahooSymbol : (clean.includes('.') || clean.startsWith('^') ? clean : `${clean}.NS`));
  const displayName = stockMeta ? stockMeta.name : (indexMeta ? indexMeta.name : clean);
  const cacheKey = stockMeta ? stockMeta.symbol : yahooSymbol;

  const now = Date.now();
  const cached = historyCache.get(cacheKey);
  if (cached && (now - cached.fetchedAt) < CACHE_TTL_MS) {
    return { ...cached.data, cacheHit: true };
  }

  const cfg = loadScreenerConfig();
  const diskFile = path.join(HISTORY_DIR, `${sanitizeSymbolFilename(cacheKey)}.json`);
  try {
    const expectedLatestSession = getLatestCompletedSessionDate(new Date());
    const { bars } = await fetchDailyEodBars(yahooSymbol, expectedLatestSession, cfg.MAX_RETRIES ?? 2, 760);
    if (!bars || bars.length === 0) {
      throw new Error(`No historical bars returned for ${yahooSymbol}`);
    }

    const trimmedBars = bars.slice(-(cfg.HISTORY_BARS_OUTPUT || 460));
    const latestDate = trimmedBars[trimmedBars.length - 1].date;
    const payload = {
      symbol: cacheKey,
      yahooSymbol,
      name: displayName,
      asOf: sessionCloseISO(latestDate),
      asOfDisplay: formatISTDateTime(sessionCloseISO(latestDate)),
      source: 'Yahoo Finance Daily OHLCV',
      bars: trimmedBars
    };

    historyCache.set(cacheKey, { data: payload, fetchedAt: now });
    writeJsonAtomic(diskFile, payload);
    return { ...payload, cacheHit: false };
  } catch (err) {
    const disk = readJsonSafe(diskFile);
    if (disk && Array.isArray(disk.bars) && disk.bars.length > 0) {
      return { ...disk, fromSnapshot: true, liveError: err.message };
    }
    throw err;
  }
}

/**
 * Computes whether today's adjusted high strictly exceeds the highest adjusted high
 * of the previous 252 sessions (and same for adjusted low).
 */
function compute52WBreakoutFlags(bars, lookbackSessions = 252) {
  if (!Array.isArray(bars) || bars.length < 2) {
    return { isNew52WHigh: false, isNew52WLow: false, prev252High: null, prev252Low: null };
  }

  const adjHigh = b => {
    const close = Number(b.c);
    const adjC = Number(b.adjC);
    const factor = close > 0 && Number.isFinite(adjC) && adjC > 0 ? adjC / close : 1;
    const h = Number(b.h);
    return Number.isFinite(h) && h > 0 ? h * factor : (Number.isFinite(adjC) && adjC > 0 ? adjC : close);
  };
  const adjLow = b => {
    const close = Number(b.c);
    const adjC = Number(b.adjC);
    const factor = close > 0 && Number.isFinite(adjC) && adjC > 0 ? adjC / close : 1;
    const l = Number(b.l);
    return Number.isFinite(l) && l > 0 ? l * factor : (Number.isFinite(adjC) && adjC > 0 ? adjC : close);
  };

  const today = bars[bars.length - 1];
  const prevStart = Math.max(0, bars.length - 1 - lookbackSessions);
  const prevWindow = bars.slice(prevStart, bars.length - 1);
  if (prevWindow.length === 0) {
    return { isNew52WHigh: false, isNew52WLow: false, prev252High: null, prev252Low: null };
  }

  let prev252High = -Infinity;
  let prev252Low = Infinity;
  for (const bar of prevWindow) {
    const h = adjHigh(bar);
    const l = adjLow(bar);
    if (Number.isFinite(h) && h > prev252High) prev252High = h;
    if (Number.isFinite(l) && l > 0 && l < prev252Low) prev252Low = l;
  }

  const todayH = adjHigh(today);
  const todayL = adjLow(today);
  const EPS = 1e-6;

  return {
    isNew52WHigh: Number.isFinite(todayH) && Number.isFinite(prev252High) && todayH > prev252High + EPS,
    isNew52WLow: Number.isFinite(todayL) && Number.isFinite(prev252Low) && todayL > 0 && todayL < prev252Low - EPS,
    prev252High: Number.isFinite(prev252High) ? Number(prev252High.toFixed(2)) : null,
    prev252Low: Number.isFinite(prev252Low) ? Number(prev252Low.toFixed(2)) : null
  };
}

/**
 * Tags stocks locked at standard NSE daily circuit bands (2%, 5%, 10%, 20%).
 */
function detectCircuitLimit(bars, chgPct) {
  if (!Array.isArray(bars) || bars.length === 0 || !Number.isFinite(chgPct)) return null;
  const today = bars[bars.length - 1];
  const close = Number(today?.c);
  const high = Number(today?.h);
  const low = Number(today?.l);
  if (!Number.isFinite(close) || close <= 0) return null;

  const BANDS = [2, 5, 10, 20];
  const absChg = Math.abs(chgPct);
  const matchesBand = BANDS.some(band => Math.abs(absChg - band) <= 0.15) || absChg >= 19.85;
  if (!matchesBand) return null;

  if (chgPct > 0 && Number.isFinite(high) && high > 0 && Math.abs(high - close) / high <= 0.002) {
    return 'UPPER';
  }
  if (chgPct < 0 && Number.isFinite(low) && low > 0 && Math.abs(close - low) / low <= 0.002) {
    return 'LOWER';
  }
  return null;
}

function buildHighsLows52WSection(compactStocks, latestIndexDate) {
  const list = Array.isArray(compactStocks) ? compactStocks : [];
  const byVolRatioDesc = (a, b) =>
    ((b.volRatio ?? 0) - (a.volRatio ?? 0)) || ((b.tradedValCr ?? 0) - (a.tradedValCr ?? 0));

  const mapItem = s => ({
    symbol: s.symbol,
    name: s.name,
    sector: s.sector,
    cap: s.cap,
    price: s.price,
    chgPct: s.chgPct,
    volRatio: s.volRatio,
    tradedValCr: s.tradedValCr ?? 0,
    high52: s.high52 ?? null,
    low52: s.low52 ?? null,
    circuitLimit: s.circuitLimit || null
  });

  const allHighs = list.filter(s => Boolean(s.isNew52WHigh)).sort(byVolRatioDesc);
  const allLows = list.filter(s => Boolean(s.isNew52WLow)).sort(byVolRatioDesc);
  const asOfIso = sessionCloseISO(latestIndexDate);

  return {
    asOf: asOfIso,
    asOfDisplay: formatISTDateTime(asOfIso),
    sessionDate: latestIndexDate,
    source: 'Yahoo Finance Daily Adjusted OHLCV (NSE EOD, 252-session lookback)',
    screenedCount: list.length,
    highsCount: allHighs.length,
    lowsCount: allLows.length,
    highs: allHighs.slice(0, 10).map(mapItem),
    lows: allLows.slice(0, 10).map(mapItem)
  };
}

function buildVolumeMoversSection(compactStocks, cfg, latestIndexDate, announcements = null) {
  const list = Array.isArray(compactStocks) ? compactStocks : [];
  const minChgPct = Number.isFinite(Number(cfg?.VOLUME_MOVER_MIN_CHG_PCT))
    ? Number(cfg.VOLUME_MOVER_MIN_CHG_PCT)
    : 5;
  const minVolRatio = Number.isFinite(Number(cfg?.VOLUME_MOVER_MIN_VOL_RATIO))
    ? Number(cfg.VOLUME_MOVER_MIN_VOL_RATIO)
    : 2;

  const todayAnnSet = new Set(
    Array.isArray(announcements?.symbolsWithAnnouncementToday)
      ? announcements.symbolsWithAnnouncementToday
      : []
  );

  const byVolRatioDesc = (a, b) =>
    ((b.volRatio ?? 0) - (a.volRatio ?? 0)) || (Math.abs(b.chgPct ?? 0) - Math.abs(a.chgPct ?? 0));

  const format52WStatus = s => {
    if (s.isNew52WHigh) return 'New 52W High';
    if (s.isNew52WLow) return 'New 52W Low';
    if (s.dist52Pct != null && Number.isFinite(s.dist52Pct)) {
      return `-${Number(s.dist52Pct).toFixed(1)}% from 52W H`;
    }
    return '—';
  };

  const mapMover = s => ({
    symbol: s.symbol,
    name: s.name,
    sector: s.sector,
    cap: s.cap,
    price: s.price,
    chgPct: s.chgPct,
    volRatio: s.volRatio,
    tradedValCr: s.tradedValCr ?? 0,
    dist52Pct: s.dist52Pct ?? null,
    isNew52WHigh: Boolean(s.isNew52WHigh),
    isNew52WLow: Boolean(s.isNew52WLow),
    status52W: format52WStatus(s),
    circuitLimit: s.circuitLimit || null,
    hasAnnouncementToday: todayAnnSet.has(s.symbol)
  });

  const allGainers = list
    .filter(s => (s.chgPct ?? -Infinity) >= minChgPct && (s.volRatio ?? 0) >= minVolRatio)
    .sort(byVolRatioDesc);
  const allLosers = list
    .filter(s => (s.chgPct ?? Infinity) <= -minChgPct && (s.volRatio ?? 0) >= minVolRatio)
    .sort(byVolRatioDesc);

  const asOfIso = sessionCloseISO(latestIndexDate);

  return {
    asOf: asOfIso,
    asOfDisplay: formatISTDateTime(asOfIso),
    sessionDate: latestIndexDate,
    source: 'Yahoo Finance Daily OHLCV (NSE EOD) + NSE Official Corporate Announcements',
    screenedCount: list.length,
    thresholds: {
      minChgPct,
      minVolRatio
    },
    gainersCount: allGainers.length,
    losersCount: allLosers.length,
    gainers: allGainers.slice(0, 15).map(mapMover),
    losers: allLosers.slice(0, 15).map(mapMover)
  };
}

module.exports = {
  INDEX_CATALOG,
  loadStockUniverse,
  loadScreenerConfig,
  getMarketData,
  getStockDetail,
  getSymbolHistory,
  compute52WBreakoutFlags,
  detectCircuitLimit,
  buildHighsLows52WSection,
  buildVolumeMoversSection
};
