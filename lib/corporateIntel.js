/**
 * lib/corporateIntel.js
 * Fetches real, up-to-date supplementary corporate & institutional intelligence:
 *   1. Official FII / DII Cash Market flows from Moneycontrol (__NEXT_DATA__) when NSE API returns 403.
 *   2. Enriched Quarterly Financial Results (50 stocks across Large, Mid & Small caps) combining:
 *      - Yahoo Finance earnings.financialsChart.quarterly (INR-native for .NS) + fundamentalsTimeSeries
 *        + quoteSummary (financialData, earnings, earningsHistory, earningsTrend, calendarEvents, defaultKeyStatistics)
 *      - Consistent INR currency (₹ Cr & ₹ EPS) across every NSE card (fixes HCLTECH/INFY USD/INR mismatch)
 *      - Honest consensus-based verdicts (Beat / In-Line / Miss based strictly on EPS surprise vs consensus;
 *        growth-only labels when no consensus estimate exists — never contradicting its own numbers)
 *      - Automatic data sanity checks (`dataFlags`) for corporate-action / merger / EPS-vs-PAT anomalies
 *      - Filtered, source-attributed Related News & Coverage via Google News RSS (excluding pre-result previews & forecast spam)
 *   3. Chronologically sorted Upcoming Earnings Calendar merging NSE Event Calendar + Yahoo calendarEvents.
 */

const { formatISTDateTime, toISTDateStr } = require('./nseCalendar');

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return results;
}

function parseIndianNumber(str) {
  if (str == null) return null;
  const cleaned = String(str).replace(/,/g, '').trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function formatShortDateLabel(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return String(isoDate || '');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, m, d] = isoDate.split('-');
  return `${d} ${months[Number(m) - 1]} ${y}`;
}

function parseFlexibleDateToIso(rawStr) {
  const s = String(rawStr || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  const months = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
  };

  // Match "16-Jan-2027" or "08 Dec 2026"
  const m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = months[m[2].toLowerCase()];
    if (mm) return `${m[3]}-${mm}-${dd}`;
  }

  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) {
    return toISTDateStr(dt);
  }
  return null;
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function numVal(v) {
  if (v == null) return null;
  if (typeof v === 'object' && 'raw' in v) return numVal(v.raw);
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function dateVal(v) {
  if (v == null) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === 'object' && 'raw' in v) return dateVal(v.raw);
  if (typeof v === 'number') {
    const ms = v < 1e12 ? v * 1000 : v;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseFiscalQuarterToIso(label) {
  // Converts Yahoo '3Q2026' (calendar quarter) -> '2026-09-30'
  const m = String(label || '').match(/^([1-4])Q(\d{4})$/);
  if (!m) return null;
  const q = Number(m[1]);
  const y = m[2];
  if (q === 1) return `${y}-03-31`;
  if (q === 2) return `${y}-06-30`;
  if (q === 3) return `${y}-09-30`;
  return `${y}-12-31`;
}

/**
 * Fetches live FII/DII daily cash market activity from Moneycontrol's server-rendered __NEXT_DATA__.
 * Returns an array of normalized daily sessions sorted newest-first, or [] if unreachable.
 */
async function fetchMoneycontrolFiiDii() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const resp = await fetch('https://www.moneycontrol.com/stocks/marketstats/fii_dii_activity/index.php', {
      headers: {
        'User-Agent': BROWSER_UA,
        'Accept': 'text/html,application/xhtml+xml'
      },
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!resp.ok) return [];

    const html = await resp.text();
    const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!match) return [];

    const parsed = JSON.parse(match[1]);
    const rows = parsed?.props?.pageProps?.FiiDiiData?.fiiDiiData;
    if (!Array.isArray(rows) || rows.length === 0) return [];

    const sessions = [];
    for (const r of rows) {
      const iso = String(r?.date || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue;
      const fii = parseIndianNumber(r.fiiCM);
      const dii = parseIndianNumber(r.diiCM);
      if (fii == null || dii == null) continue;
      const net = Number((fii + dii).toFixed(2));
      sessions.push({
        date: iso,
        label: formatShortDateLabel(iso),
        fii: Number(fii.toFixed(2)),
        dii: Number(dii.toFixed(2)),
        net,
        fiiIdxFut: parseIndianNumber(r.fiiIdxFut),
        fiiStkFut: parseIndianNumber(r.fiiStkFut),
        note: 'Official Cash Market Provisional',
        source: 'NSE/BSE Cash Market via Moneycontrol'
      });
    }

    sessions.sort((a, b) => b.date.localeCompare(a.date));
    return sessions.slice(0, 10);
  } catch (e) {
    clearTimeout(timer);
    return [];
  }
}

function cleanCompanyQueryName(symbol, fullName) {
  const cleaned = String(fullName || symbol)
    .replace(/\b(Limited|Ltd\.?|India\s+Limited|Corporation\s+Of\s+India|Enterprises\s+Limited)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 3 ? cleaned : symbol;
}

/**
 * Classifies and filters real news headlines for Related Coverage.
 * Rejects pre-result previews, generic stock-forecast SEO pages, and live-price noise.
 * Uses strictly honest news labels (never calling media headlines "Management Quotes").
 */
function scoreAndTagRelatedCoverage(title) {
  const t = title.toLowerCase();

  // Hard-reject pre-results previews, generic forecast/prediction SEO pages, and live price spam
  if (/\b(preview|what\s+to\s+expect|ahead\s+of\s+q[1-4]|estimates?\s+ahead|share\s+price\s+target\s+202|share\s+price\s+forecast|stock\s+forecast|price\s+prediction|should\s+you\s+buy|buy\s+or\s+sell|share\s+price\s+today|live\s+updates|stock\s+price\s+live|intraday\s+tips|check\s+price|outlook\s+for\s+the\s+week)\b/i.test(t)) {
    return { score: -100, tag: 'Reject' };
  }

  let score = 0;
  let tag = 'Market News';

  if (/\b(order\s+book|order\s+win|wins?\s+order|contract|capex|expansion|demerger|listing|acquisition|buyback|dividend|bonus|split|deal|jv|joint\s+venture|approval|usfda)\b/i.test(t)) {
    score += 36;
    tag = 'Order / Corporate Action';
  }
  if (/\b(q[1-4]|quarterly|results?|profit|pat\b|ebitda|margin|revenue|beat|miss|jumps?|surges?|rises?|falls?|drops?|slumps?)\b/i.test(t)) {
    score += 30;
    if (tag === 'Market News') tag = 'Earnings Coverage';
  }
  if (/\b(ceo|cfo|md\b|chairman|management|earnings\s+call|concall|guidance|outlook|plans\s+to|aims\s+to|to\s+invest|step\s+down|resign|appoint)\b/i.test(t)) {
    score += 28;
    if (tag === 'Market News') tag = 'Corporate Update';
  }
  if (/\b(brokerage|analyst|upgrade|downgrade|reiterate|coverage)\b/i.test(t)) {
    score += 14;
    if (tag === 'Market News') tag = 'Analyst Note';
  }

  return { score, tag };
}

/**
 * Fetches up to 3 recent, filtered Related News & Coverage articles via Google News RSS.
 */
async function fetchCompanyRelatedCoverageRss(symbol, fullName) {
  const queryName = cleanCompanyQueryName(symbol, fullName);
  const query = `"${queryName}" (Q2 OR Q3 OR results OR profit OR "order book" OR capex OR guidance OR demerger OR acquisition) when:75d`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': BROWSER_UA, 'Accept': 'application/rss+xml,application/xml,text/xml' },
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!resp.ok) return [];

    const xml = await resp.text();
    const matches = [...xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>[\s\S]*?<pubDate>([\s\S]*?)<\/pubDate>[\s\S]*?(?:<source[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/source>)?[\s\S]*?<\/item>/g)];

    const candidates = [];
    const seenPrefix = new Set();

    for (const m of matches.slice(0, 35)) {
      let rawTitle = decodeXmlEntities(m[1]);
      const link = decodeXmlEntities(m[2]);
      const pubDateRaw = decodeXmlEntities(m[3]);
      let publisher = decodeXmlEntities(m[4] || '');

      if (publisher && rawTitle.endsWith(` - ${publisher}`)) {
        rawTitle = rawTitle.slice(0, -(publisher.length + 3)).trim();
      } else {
        const dashIdx = rawTitle.lastIndexOf(' - ');
        if (dashIdx > 25 && !publisher) {
          publisher = rawTitle.slice(dashIdx + 3).trim();
          rawTitle = rawTitle.slice(0, dashIdx).trim();
        }
      }

      if (!rawTitle || rawTitle.length < 18) continue;

      const { score, tag } = scoreAndTagRelatedCoverage(rawTitle);
      if (score < 0) continue; // Reject pre-result previews & forecast spam

      const normKey = rawTitle.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 42);
      if (seenPrefix.has(normKey)) continue;
      seenPrefix.add(normKey);

      const dt = new Date(pubDateRaw);
      const pubIso = Number.isNaN(dt.getTime()) ? '' : toISTDateStr(dt);
      const ageDays = Number.isNaN(dt.getTime()) ? 60 : Math.max(0, (Date.now() - dt.getTime()) / 86400000);
      const recencyBonus = Math.max(0, 15 - ageDays * 0.25);

      candidates.push({
        headline: rawTitle,
        publisher: publisher || 'News',
        date: pubIso ? formatShortDateLabel(pubIso) : pubDateRaw,
        dateIso: pubIso,
        url: link,
        tag,
        _score: score + recencyBonus
      });
    }

    candidates.sort((a, b) => b._score - a._score);
    return candidates.slice(0, 3).map(({ _score, ...rest }) => rest);
  } catch (e) {
    clearTimeout(timer);
    return [];
  }
}

/**
 * Fetches USD/INR spot rate once per build as fallback conversion if any stock reports financials purely in USD.
 */
async function fetchUsdInrRate(yfClient) {
  try {
    const quotes = await yfClient.quote(['USDINR=X']);
    const rate = numVal(quotes?.[0]?.regularMarketPrice);
    if (rate && rate > 50 && rate < 150) return rate;
  } catch (e) {
    // Non-fatal fallback
  }
  return 85;
}

/**
 * Fetches up-to-date quarterly financial results, consensus EPS surprise, forward consensus estimates,
 * data sanity flags, and filtered Related News Coverage for 50 NSE equities across Large, Mid & Small caps.
 */
async function fetchEnrichedQuarterlyResults(stockEntries, yfClient) {
  const bellwetherOrder = [
    'RELIANCE', 'TCS', 'HDFCBANK', 'ICICIBANK', 'INFY', 'BHARTIARTL',
    'LT', 'SBIN', 'BAJFINANCE', 'SUNPHARMA', 'M&M', 'ITC',
    'TRENT', 'BEL', 'HAL', 'DIXON', 'AXISBANK', 'KOTAKBANK',
    'HCLTECH', 'TITAN', 'MARUTI', 'ULTRACEMCO', 'NTPC', 'TATAMOTORS',
    'WIPRO'
  ];

  const bySym = new Map(stockEntries.map(s => [s.symbol, s]));
  const targets = [];
  const added = new Set();

  function addTarget(s) {
    if (s && !added.has(s.symbol)) {
      added.add(s.symbol);
      targets.push(s);
    }
  }

  // 1. 25 Large-Cap bellwethers
  for (const sym of bellwetherOrder) {
    addTarget(bySym.get(sym));
  }

  // 2. Top 15 high-RS Mid-Cap leaders (so Mid-Cap users have rich results coverage)
  const midLeaders = [...stockEntries]
    .filter(s => s.cap === 'Mid-Cap')
    .sort((a, b) => (b.rs || 0) - (a.rs || 0))
    .slice(0, 15);
  midLeaders.forEach(addTarget);

  // 3. Top 10 high-RS Small-Cap leaders (so Small-Cap users have rich results coverage)
  const smallLeaders = [...stockEntries]
    .filter(s => s.cap === 'Small-Cap')
    .sort((a, b) => (b.rs || 0) - (a.rs || 0))
    .slice(0, 10);
  smallLeaders.forEach(addTarget);

  // 4. Fill up to 50 if universe is small
  if (targets.length < 50) {
    for (const s of stockEntries) {
      addTarget(s);
      if (targets.length >= 50) break;
    }
  }

  const usdInrRate = await fetchUsdInrRate(yfClient);
  const lookback900d = new Date(Date.now() - 900 * 86400 * 1000).toISOString().slice(0, 10);
  const quoteSummaryCache = new Map();
  const todayMs = Date.now();

  const results = await runWithConcurrency(targets, 5, async (stock) => {
    try {
      const [series, qs, relatedCoverage] = await Promise.all([
        yfClient.fundamentalsTimeSeries(stock.yahooSymbol, {
          period1: lookback900d,
          type: 'quarterly',
          module: 'financials'
        }).catch(() => []),
        yfClient.quoteSummary(stock.yahooSymbol, {
          modules: ['financialData', 'earnings', 'earningsHistory', 'earningsTrend', 'calendarEvents', 'defaultKeyStatistics']
        }).catch(() => null),
        fetchCompanyRelatedCoverageRss(stock.symbol, stock.name)
      ]);

      if (qs) quoteSummaryCache.set(stock.symbol, qs);

      const fin = qs?.financialData || {};
      const finCurrency = String(fin.financialCurrency || qs?.earnings?.financialCurrency || 'INR').toUpperCase();

      // Build unified INR quarterly timeline:
      // Note: For NSE `.NS` listings, Yahoo's `earnings.financialsChart.quarterly` is ALWAYS in INR
      // (even for IT bellwethers like INFY and HCLTECH where `financialData.financialCurrency === 'USD'`),
      // whereas `fundamentalsTimeSeries` sometimes returns USD (e.g. INFY $5.14B) and sometimes INR (HCLTECH ₹356B).
      // Therefore: load `earnings.financialsChart.quarterly` first (native INR), and merge `fundamentalsTimeSeries`
      // with unit-checked INR normalization so every single NSE card is 100% consistent in ₹ Crores.
      const qMap = new Map();

      const chartQs = qs?.earnings?.financialsChart?.quarterly || [];
      for (const cq of chartQs) {
        const iso = parseFiscalQuarterToIso(cq?.date);
        const rev = numVal(cq?.revenue);
        const ni = numVal(cq?.earnings);
        if (!iso || (rev == null && ni == null)) continue;
        qMap.set(iso, {
          date: iso,
          totalRevenue: rev,
          netIncome: ni,
          isInrNative: true
        });
      }

      if (Array.isArray(series)) {
        for (const q of series) {
          if (!q || !q.date) continue;
          let rev = numVal(q.totalRevenue);
          let ni = numVal(q.netIncome);
          if (rev == null && ni == null) continue;
          const dt = dateVal(q.date);
          if (!dt) continue;
          const iso = dt.toISOString().slice(0, 10);

          const existing = qMap.get(iso);
          if (existing && existing.isInrNative) {
            // Keep INR-native financialsChart values when already present for this quarter
            continue;
          }

          // If financialCurrency !== 'INR', detect whether fundamentalsTimeSeries is actually in USD
          // by comparing against INR-native chartQ (if any) or marketCapINR.
          if (finCurrency === 'USD' && rev != null && rev > 0) {
            const sampleInrChart = Array.from(qMap.values()).find(x => x.isInrNative && x.totalRevenue > 0);
            const looksUsdByChart = sampleInrChart && (sampleInrChart.totalRevenue / rev) > 25;
            const mcapInr = (stock.marketCapCr || 0) * 1e7;
            const looksUsdByMcap = !sampleInrChart && mcapInr > 0 && ((rev * 4) / mcapInr) < 0.02;
            if (looksUsdByChart || looksUsdByMcap) {
              rev = rev * usdInrRate;
              if (ni != null) ni = ni * usdInrRate;
            }
          }

          qMap.set(iso, {
            date: iso,
            totalRevenue: existing?.totalRevenue ?? rev,
            netIncome: existing?.netIncome ?? ni,
            isInrNative: false
          });
        }
      }

      const sorted = Array.from(qMap.values()).sort((a, b) => a.date.localeCompare(b.date));
      const finRevGrowth = numVal(fin.revenueGrowth);
      const finEarnGrowth = numVal(fin.earningsGrowth);

      if (sorted.length === 0 && finRevGrowth == null && finEarnGrowth == null) {
        return null;
      }

      const latestQ = sorted.length > 0 ? sorted[sorted.length - 1] : null;
      const prevQ = sorted.length >= 2 ? sorted[sorted.length - 2] : null;
      const mrqDate = dateVal(qs?.defaultKeyStatistics?.mostRecentQuarter);
      const periodEnd = latestQ?.date || (mrqDate ? mrqDate.toISOString().slice(0, 10) : stock.sessionDate);

      // Flag stale financial statements (e.g., if Yahoo hasn't updated past June quarter yet)
      const periodMs = new Date(periodEnd).getTime();
      const periodAgeDays = Number.isNaN(periodMs) ? 0 : Math.round((todayMs - periodMs) / 86400000);
      // Skip cards older than 210 days (2+ quarters stale) to avoid showing outdated reports
      if (periodAgeDays > 210) {
        return null;
      }

      let yoyQ = null;
      if (latestQ) {
        const latestMs = new Date(latestQ.date).getTime();
        yoyQ = sorted.find(q => {
          const diffDays = Math.abs((latestMs - new Date(q.date).getTime()) / 86400000);
          return diffDays >= 340 && diffDays <= 390;
        });
      }

      const revCr = latestQ?.totalRevenue != null ? Number((latestQ.totalRevenue / 1e7).toFixed(1)) : null;
      const patCr = latestQ?.netIncome != null ? Number((latestQ.netIncome / 1e7).toFixed(1)) : null;
      const revDisplay = revCr != null ? `₹${Math.round(revCr).toLocaleString('en-IN')} Cr` : null;
      const patDisplay = patCr != null ? `₹${Math.round(patCr).toLocaleString('en-IN')} Cr` : null;

      let revYoyPct = (yoyQ?.totalRevenue > 0 && latestQ?.totalRevenue != null)
        ? Number((((latestQ.totalRevenue - yoyQ.totalRevenue) / yoyQ.totalRevenue) * 100).toFixed(1))
        : null;
      if (revYoyPct == null && finRevGrowth != null) {
        revYoyPct = Number((finRevGrowth * 100).toFixed(1));
      }

      const revQoqPct = (prevQ?.totalRevenue > 0 && latestQ?.totalRevenue != null)
        ? Number((((latestQ.totalRevenue - prevQ.totalRevenue) / prevQ.totalRevenue) * 100).toFixed(1))
        : null;

      let patYoyPct = (yoyQ?.netIncome && Math.abs(yoyQ.netIncome) > 0 && latestQ?.netIncome != null)
        ? Number((((latestQ.netIncome - yoyQ.netIncome) / Math.abs(yoyQ.netIncome)) * 100).toFixed(1))
        : null;
      if (patYoyPct == null && finEarnGrowth != null) {
        patYoyPct = Number((finEarnGrowth * 100).toFixed(1));
      }

      const patQoqPct = (prevQ?.netIncome && Math.abs(prevQ.netIncome) > 0 && latestQ?.netIncome != null)
        ? Number((((latestQ.netIncome - prevQ.netIncome) / Math.abs(prevQ.netIncome)) * 100).toFixed(1))
        : null;

      // Latest EPS Actual vs Consensus Estimate (in ₹)
      const epsHistArr = qs?.earningsHistory?.history || [];
      const latestEpsRow = [...epsHistArr]
        .filter(h => h && numVal(h.epsActual) != null)
        .sort((a, b) => (dateVal(a.quarter)?.getTime() || 0) - (dateVal(b.quarter)?.getTime() || 0))
        .pop() || null;

      const rawEpsActual = numVal(latestEpsRow?.epsActual);
      const rawEpsEst = numVal(latestEpsRow?.epsEstimate);
      const rawSurprise = numVal(latestEpsRow?.surprisePercent);

      const epsActual = rawEpsActual != null ? Number(rawEpsActual.toFixed(2)) : null;
      const epsEstimate = rawEpsEst != null ? Number(rawEpsEst.toFixed(2)) : null;
      const epsSurprisePct = rawSurprise != null ? Number((rawSurprise * 100).toFixed(1)) : null;

      const rawOpMargin = numVal(fin.operatingMargins);
      const opMarginPct = rawOpMargin != null ? Number((rawOpMargin * 100).toFixed(1)) : null;

      // Forward Consensus Estimates (factual Street estimates only — no Buy/Sell ratings for compliance)
      const trendArr = qs?.earningsTrend?.trend || [];
      const nextQtrTrend = trendArr.find(t => t.period === '0q') || null;
      const fyTrend = trendArr.find(t => t.period === '0y') || null;
      const nextFyTrend = trendArr.find(t => t.period === '+1y') || null;

      const rawTargetMean = numVal(fin.targetMeanPrice);
      const rawTargetHigh = numVal(fin.targetHighPrice);
      const rawTargetLow = numVal(fin.targetLowPrice);

      const targetMean = rawTargetMean != null ? Number(rawTargetMean.toFixed(0)) : null;
      const targetHigh = rawTargetHigh != null ? Number(rawTargetHigh.toFixed(0)) : null;
      const targetLow = rawTargetLow != null ? Number(rawTargetLow.toFixed(0)) : null;
      const impliedUpsidePct = (targetMean != null && stock.price > 0)
        ? Number((((targetMean - stock.price) / stock.price) * 100).toFixed(1))
        : null;

      const nqEnd = dateVal(nextQtrTrend?.endDate);
      const nqEpsEst = numVal(nextQtrTrend?.earningsEstimate?.avg);
      const nqEpsGrowth = numVal(nextQtrTrend?.growth);
      const nqRevGrowth = numVal(nextQtrTrend?.revenueEstimate?.growth);
      const fyEpsGrowth = numVal(fyTrend?.growth);
      const nextFyEpsGrowth = numVal(nextFyTrend?.growth);
      const analystCount = numVal(fin.numberOfAnalystOpinions);

      const guidance = {
        nextQuarterEnd: nqEnd ? nqEnd.toISOString().slice(0, 10) : null,
        nextQtrEpsEst: nqEpsEst != null ? Number(nqEpsEst.toFixed(2)) : null,
        nextQtrEpsGrowthPct: nqEpsGrowth != null ? Number((nqEpsGrowth * 100).toFixed(1)) : null,
        nextQtrRevGrowthPct: nqRevGrowth != null ? Number((nqRevGrowth * 100).toFixed(1)) : null,
        fyEpsGrowthPct: fyEpsGrowth != null ? Number((fyEpsGrowth * 100).toFixed(1)) : null,
        nextFyEpsGrowthPct: nextFyEpsGrowth != null ? Number((nextFyEpsGrowth * 100).toFixed(1)) : null,
        targetMean,
        targetHigh,
        targetLow,
        impliedUpsidePct,
        analystCount: analystCount != null ? Math.round(analystCount) : null
      };

      // Data Sanity Checks (flag potential corporate actions, splits, mergers, or stale quarters transparently)
      const dataFlags = [];
      if (periodAgeDays > 135) {
        dataFlags.push(`Older filing (ended ${formatShortDateLabel(periodEnd)}) — newer quarter may not be indexed yet`);
      }
      if (revYoyPct != null && Math.abs(revYoyPct) > 65) {
        dataFlags.push(`Large YoY revenue swing (${revYoyPct > 0 ? '+' : ''}${revYoyPct}%) — verify merger/restatement or base effect`);
      }
      if (patYoyPct != null && Math.abs(patYoyPct) > 100) {
        dataFlags.push(`Extreme PAT YoY change (${patYoyPct > 0 ? '+' : ''}${patYoyPct}%) — verify exceptional item or low base`);
      }
      if (
        epsSurprisePct != null &&
        patYoyPct != null &&
        ((epsSurprisePct >= 25 && patYoyPct <= -15) || (epsSurprisePct <= -25 && patYoyPct >= 15))
      ) {
        dataFlags.push(`EPS surprise (${epsSurprisePct > 0 ? '+' : ''}${epsSurprisePct}%) diverges from PAT YoY (${patYoyPct > 0 ? '+' : ''}${patYoyPct}%) — verify split/bonus or one-off adjustment`);
      }

      // Honest Verdict Logic:
      // When consensus EPS surprise is available, "Beat" / "In-Line" / "Miss" strictly reflects actual vs consensus estimate.
      // When no consensus estimate exists, label strictly by PAT YoY growth ("Strong Growth" / "Steady" / "Decline").
      let verdict = 'IN_LINE';
      let verdictLabel = 'In-Line vs Est';
      let verdictBasis = 'consensus';

      if (epsSurprisePct != null) {
        if (epsSurprisePct >= 5) {
          verdict = 'BEAT';
          verdictLabel = `Beat Est (+${epsSurprisePct}%)`;
        } else if (epsSurprisePct <= -5) {
          verdict = 'MISS';
          verdictLabel = `Missed Est (${epsSurprisePct}%)`;
        } else {
          verdict = 'IN_LINE';
          verdictLabel = `In-Line (${epsSurprisePct >= 0 ? '+' : ''}${epsSurprisePct}%)`;
        }
      } else {
        verdictBasis = 'growth';
        if (patYoyPct != null && patYoyPct >= 15) {
          verdict = 'BEAT';
          verdictLabel = `Strong Growth (+${patYoyPct}% PAT)`;
        } else if (patYoyPct != null && patYoyPct < 0) {
          verdict = 'MISS';
          verdictLabel = `PAT Decline (${patYoyPct}%)`;
        } else {
          verdict = 'IN_LINE';
          verdictLabel = 'Steady Growth';
        }
      }

      // Concise, strictly factual takeaway (no buy/sell advice)
      const summaryParts = [];
      if (patYoyPct != null && revYoyPct != null) {
        summaryParts.push(`Qtr ended ${formatShortDateLabel(periodEnd)}: Revenue ${revYoyPct >= 0 ? '+' : ''}${revYoyPct}% YoY, PAT ${patYoyPct >= 0 ? '+' : ''}${patYoyPct}% YoY${opMarginPct != null ? ` (Op Margin ${opMarginPct}%)` : ''}.`);
      } else if (patYoyPct != null) {
        summaryParts.push(`Qtr ended ${formatShortDateLabel(periodEnd)}: PAT ${patYoyPct >= 0 ? '+' : ''}${patYoyPct}% YoY.`);
      }
      if (epsActual != null && epsEstimate != null && epsSurprisePct != null) {
        const surpriseWord = epsSurprisePct >= 2 ? `beat estimate by +${epsSurprisePct}%` : epsSurprisePct <= -2 ? `missed estimate by ${epsSurprisePct}%` : `in-line (${epsSurprisePct >= 0 ? '+' : ''}${epsSurprisePct}%)`;
        summaryParts.push(`EPS ₹${epsActual} vs ₹${epsEstimate} consensus (${surpriseWord}).`);
      }
      if (guidance.nextQtrEpsGrowthPct != null || guidance.fyEpsGrowthPct != null) {
        const projBits = [];
        if (guidance.nextQtrEpsGrowthPct != null) projBits.push(`Next-Qtr EPS ${guidance.nextQtrEpsGrowthPct >= 0 ? '+' : ''}${guidance.nextQtrEpsGrowthPct}%`);
        if (guidance.fyEpsGrowthPct != null) projBits.push(`FY EPS ${guidance.fyEpsGrowthPct >= 0 ? '+' : ''}${guidance.fyEpsGrowthPct}%`);
        summaryParts.push(`Analyst estimates: ${projBits.join(', ')}.`);
      }

      return {
        symbol: stock.symbol,
        yahooSymbol: stock.yahooSymbol,
        name: stock.name,
        sector: stock.sector,
        cap: stock.cap,
        periodEnd,
        financialCurrency: 'INR',
        revCr,
        revDisplay,
        revYoyPct,
        revQoqPct,
        patCr,
        patDisplay,
        patYoyPct,
        patQoqPct,
        opMarginPct,
        epsActual,
        epsEstimate,
        epsSurprisePct,
        verdict,
        verdictLabel,
        verdictBasis,
        latestPrice: stock.price,
        chgPct: stock.chgPct,
        volRatio: stock.volRatio,
        guidance,
        conclusion: summaryParts.join(' '),
        relatedCoverage,
        dataFlags: dataFlags.length > 0 ? dataFlags : undefined
      };
    } catch (e) {
      return null;
    }
  });

  return {
    items: results.filter(Boolean),
    quoteSummaryCache
  };
}

/**
 * Builds the Upcoming Corporate Results Calendar (Earnings Calendar) by merging:
 *   - NSE Event Calendar API (when available) — normalized to ISO YYYY-MM-DD and "DD Mon YYYY"
 *   - Yahoo Finance calendarEvents + earningsTrend across top 55 NSE equities
 * Strictly filters out past dates and sorts the entire combined list chronologically by `dateIso`.
 */
async function buildCombinedEarningsRadar(nseEventsRaw, stockEntries, yfClient, quoteSummaryCache = new Map()) {
  const todayIST = toISTDateStr(new Date());
  const bySym = new Map(stockEntries.map(s => [s.symbol, s]));
  const itemsBySymbol = new Map();

  // 1. Add NSE official upcoming board meeting filings if reachable
  if (Array.isArray(nseEventsRaw) && nseEventsRaw.length > 0) {
    const finEvents = nseEventsRaw.filter(ev =>
      String(ev.purpose || '').toLowerCase().includes('result')
    );

    for (const ev of finEvents) {
      const dateIso = parseFlexibleDateToIso(ev.date);
      if (!dateIso || dateIso < todayIST) continue;
      const stockMatch = bySym.get(ev.symbol);
      itemsBySymbol.set(ev.symbol, {
        symbol: ev.symbol,
        company: stockMatch?.name || ev.company,
        sector: stockMatch?.sector || null,
        date: formatShortDateLabel(dateIso),
        dateIso,
        status: 'NSE Filing',
        purpose: ev.purpose,
        details: ev.bm_desc || ev.purpose,
        inUniverse: Boolean(stockMatch),
        source: 'NSE Corporate Event Calendar'
      });
    }
  }

  // 2. Gather upcoming earnings dates & consensus estimates from Yahoo Finance across top 55 stocks
  const topCandidates = [
    ...stockEntries.slice(0, 35),
    ...[...stockEntries].sort((a, b) => (b.rs || 0) - (a.rs || 0)).slice(0, 25)
  ];
  const uniqueCandidates = [];
  const candSet = new Set();
  for (const s of topCandidates) {
    if (!candSet.has(s.symbol)) {
      candSet.add(s.symbol);
      uniqueCandidates.push(s);
    }
    if (uniqueCandidates.length >= 55) break;
  }

  const yahooEvents = await runWithConcurrency(uniqueCandidates, 5, async (stock) => {
    try {
      let qs = quoteSummaryCache.get(stock.symbol);
      if (!qs) {
        qs = await yfClient.quoteSummary(stock.yahooSymbol, {
          modules: ['calendarEvents', 'earningsTrend']
        });
      }
      const earnCal = qs?.calendarEvents?.earnings;
      const dates = Array.isArray(earnCal?.earningsDate) ? earnCal.earningsDate : [];
      if (dates.length === 0) return null;

      const dt = dateVal(dates[0]);
      if (!dt) return null;
      const dateIso = toISTDateStr(dt);
      if (dateIso < todayIST) return null;

      const nextQ = (qs?.earningsTrend?.trend || []).find(t => t.period === '0q') || null;
      const epsEst = numVal(earnCal.earningsAverage) ?? numVal(nextQ?.earningsEstimate?.avg);
      const revAvg = numVal(earnCal.revenueAverage);
      const revEstCr = revAvg != null ? Number((revAvg / 1e7).toFixed(0)) : null;
      const rawEpsGrowth = numVal(nextQ?.growth);
      const epsGrowthPct = rawEpsGrowth != null ? Number((rawEpsGrowth * 100).toFixed(1)) : null;

      const detailBits = [];
      if (epsEst != null) detailBits.push(`Consensus EPS: ₹${Number(epsEst).toFixed(2)}`);
      if (revEstCr != null && revEstCr > 10) detailBits.push(`Est. Revenue: ₹${revEstCr.toLocaleString('en-IN')} Cr`);
      if (epsGrowthPct != null) detailBits.push(`Est. YoY EPS Growth: ${epsGrowthPct >= 0 ? '+' : ''}${epsGrowthPct}%`);
      if (detailBits.length === 0) detailBits.push('Upcoming quarterly financial results');

      return {
        symbol: stock.symbol,
        company: stock.name,
        sector: stock.sector,
        date: formatShortDateLabel(dateIso),
        dateIso,
        status: earnCal.isEarningsDateEstimate ? 'Estimated Date' : 'Confirmed Date',
        purpose: 'Quarterly Financial Results',
        details: detailBits.join(' • '),
        epsEstimate: epsEst != null ? Number(Number(epsEst).toFixed(2)) : null,
        revEstimateCr: revEstCr,
        epsGrowthPct,
        inUniverse: true,
        source: 'Yahoo Finance Earnings Calendar'
      };
    } catch (e) {
      return null;
    }
  });

  for (const yEv of yahooEvents.filter(Boolean)) {
    if (!itemsBySymbol.has(yEv.symbol)) {
      itemsBySymbol.set(yEv.symbol, yEv);
    } else {
      // Enrich existing NSE filing with consensus estimates while keeping earlier/official NSE filing date
      const existing = itemsBySymbol.get(yEv.symbol);
      if (yEv.epsEstimate != null && !existing.details.includes('Consensus EPS')) {
        existing.details = `${existing.details} • ${yEv.details}`;
        existing.epsEstimate = yEv.epsEstimate;
        existing.epsGrowthPct = yEv.epsGrowthPct;
      }
    }
  }

  // Strictly sort ALL combined events chronologically by dateIso (earliest upcoming first)
  const combined = Array.from(itemsBySymbol.values())
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso) || a.symbol.localeCompare(b.symbol))
    .slice(0, 40);

  const hasNse = combined.some(x => x.status === 'NSE Filing');
  const hasYahoo = combined.some(x => x.source === 'Yahoo Finance Earnings Calendar');
  const sourceLabel = hasNse && hasYahoo
    ? 'NSE Corporate Filings + Yahoo Finance Earnings Calendar'
    : hasNse
      ? 'NSE Corporate Event Calendar'
      : hasYahoo
        ? 'Yahoo Finance Earnings Calendar & Consensus Estimates'
        : 'Corporate Earnings Calendar (Unavailable)';

  return {
    available: combined.length > 0,
    asOf: formatISTDateTime(new Date()),
    source: sourceLabel,
    items: combined
  };
}

module.exports = {
  fetchMoneycontrolFiiDii,
  fetchCompanyRelatedCoverageRss,
  fetchEnrichedQuarterlyResults,
  buildCombinedEarningsRadar,
  parseFlexibleDateToIso
};
