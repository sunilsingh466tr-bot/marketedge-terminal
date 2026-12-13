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

const GROWTH_VERIFY_MAX_PCT = 100;
const GROWTH_VERIFY_MIN_PCT = -60;

function parseMonthYearToPeriodEndIso(label) {
  const s = String(label || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
  const m = s.match(/^([A-Za-z]{3})\s+(\d{4})$/);
  if (!m) return null;
  const months = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
  };
  const mIdx = months[m[1].toLowerCase()];
  const year = Number(m[2]);
  if (mIdx == null || !Number.isFinite(year)) return null;
  return new Date(Date.UTC(year, mIdx + 1, 0)).toISOString().slice(0, 10);
}

function shiftQuarterEndIso(isoDate, deltaQuarters) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [yStr, mStr] = isoDate.split('-');
  const y = Number(yStr);
  const m = Number(mStr); // 1..12
  const totalMonths = (y * 12 + (m - 1)) + deltaQuarters * 3;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIdx = ((totalMonths % 12) + 12) % 12; // 0..11
  return new Date(Date.UTC(targetYear, targetMonthIdx + 1, 0)).toISOString().slice(0, 10);
}

function isoDayDiff(isoA, isoB) {
  if (!isoA || !isoB) return Infinity;
  const a = Date.parse(`${isoA}T00:00:00Z`);
  const b = Date.parse(`${isoB}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return Infinity;
  return Math.abs(Math.round((a - b) / 86400000));
}

function parseScreenerQuartersHtml(html, fallbackBasis) {
  const secMatch = html.match(/<section id="quarters"[\s\S]*?<\/section>/i);
  if (!secMatch) return null;
  const sec = secMatch[0];

  const subText = (sec.match(/<p class="sub"[^>]*>([\s\S]*?)<\/p>/i)?.[1] || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let basis = fallbackBasis;
  if (/Consolidated Figures/i.test(subText)) basis = 'Consolidated';
  else if (/Standalone Figures/i.test(subText)) basis = 'Standalone';

  const headers = [...sec.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)]
    .map(m => m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim())
    .filter(h => /^[A-Za-z]{3}\s+\d{4}$/.test(h));

  if (headers.length === 0) return null;

  const rowMap = new Map();
  for (const tr of sec.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)]
      .map(m => m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim());
    if (tds.length < 2) continue;
    const rawLabel = tds[0].replace(/\s*\+\s*$/, '').trim();
    if (rawLabel) rowMap.set(rawLabel.toLowerCase(), tds.slice(1));
  }

  function findRow(regex) {
    for (const [k, vals] of rowMap.entries()) {
      if (regex.test(k)) return vals;
    }
    return null;
  }

  const revVals = findRow(/^(sales|revenue)$/);
  const patVals = findRow(/^net profit$/);
  const epsVals = findRow(/^eps in rs$/);
  const opmVals = findRow(/^(opm %|financing margin %)$/);

  const quarters = [];
  for (let i = 0; i < headers.length; i++) {
    const periodEnd = parseMonthYearToPeriodEndIso(headers[i]);
    if (!periodEnd) continue;
    const revCr = revVals ? parseIndianNumber(revVals[i]) : null;
    const patCr = patVals ? parseIndianNumber(patVals[i]) : null;
    const eps = epsVals ? parseIndianNumber(epsVals[i]) : null;
    const opmRaw = opmVals ? String(opmVals[i] || '').replace(/%/g, '').trim() : null;
    const opmPct = opmRaw ? parseIndianNumber(opmRaw) : null;

    if (revCr == null && patCr == null && eps == null) continue;
    quarters.push({
      periodEnd,
      basis,
      revCr: revCr != null ? Number(revCr.toFixed(1)) : null,
      patCr: patCr != null ? Number(patCr.toFixed(1)) : null,
      eps: eps != null ? Number(eps.toFixed(2)) : null,
      opmPct: opmPct != null ? Number(opmPct.toFixed(1)) : null,
      source: 'Screener.in'
    });
  }

  if (quarters.length === 0) return null;
  quarters.sort((a, b) => a.periodEnd.localeCompare(b.periodEnd));
  return { basis, quarters };
}

async function fetchScreenerPageWithRetry(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      const resp = await fetch(url, {
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept': 'text/html,application/xhtml+xml'
        },
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (resp.status === 429 && attempt === 0) {
        await new Promise(r => setTimeout(r, 1500));
        continue;
      }
      if (!resp.ok) return null;
      return await resp.text();
    } catch (e) {
      clearTimeout(timer);
      if (attempt === 0) await new Promise(r => setTimeout(r, 600));
    }
  }
  return null;
}

function parseScreenerOwnershipAndMeta(html) {
  if (!html) return { shareholdingQuarters: [], dividendYieldPct: null, bseCode: null, announcements: [] };

  // 1. Dividend Yield %
  const divMatch = html.match(/Dividend Yield[\s\S]{0,250}?<span class="number">([\d.,]+)<\/span>/i);
  const dividendYieldPct = divMatch ? parseIndianNumber(divMatch[1]) : null;

  // 2. BSE 6-digit scrip code from BSE link
  const bseMatch = html.match(/bseindia\.com\/stock-share-price\/[^/]+\/[^/]+\/(\d{6})\//i)
    || html.match(/BSE:\s*<\/span>\s*<span[^>]*>\s*(\d{6})/i)
    || html.match(/BSE:\s*(\d{6})/i);
  const bseCode = bseMatch ? bseMatch[1] : null;

  // 3. Quarterly Shareholding Pattern table (<section id="shareholding">)
  const shareholdingQuarters = [];
  const shSec = html.match(/<section id="shareholding"[\s\S]*?<\/section>/i)?.[0] || '';
  if (shSec) {
    // Prefer the quarterly tab (#quarterly-shp) if present so we don't mix yearly rows
    const qBlock = shSec.match(/<div[^>]*id="quarterly-shp"[\s\S]*?<\/table>/i)?.[0] || shSec;
    const headers = [...qBlock.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)]
      .map(m => m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim())
      .filter(h => /^[A-Za-z]{3}\s+\d{4}$/.test(h));

    const rowMap = new Map();
    for (const tr of qBlock.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)]
        .map(m => m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim());
      if (tds.length < 2) continue;
      const lbl = tds[0].replace(/\s*\+\s*$/, '').trim().toLowerCase();
      if (lbl && !rowMap.has(lbl)) rowMap.set(lbl, tds.slice(1));
    }

    const pickRow = (re) => {
      for (const [k, vals] of rowMap.entries()) {
        if (re.test(k)) return vals;
      }
      return null;
    };
    const promRow = pickRow(/^promoters?$/);
    const fiiRow = pickRow(/^fiis?$/);
    const diiRow = pickRow(/^diis?$/);
    const govRow = pickRow(/^government$/);
    const pubRow = pickRow(/^public$/);

    const parsePctCell = (arr, idx) => {
      if (!arr || idx >= arr.length) return null;
      const cleaned = String(arr[idx] || '').replace(/%/g, '').trim();
      return parseIndianNumber(cleaned);
    };

    for (let i = 0; i < headers.length; i++) {
      const promoterPct = parsePctCell(promRow, i);
      const fiiPct = parsePctCell(fiiRow, i);
      const diiPct = parsePctCell(diiRow, i);
      const govPct = parsePctCell(govRow, i);
      const publicPct = parsePctCell(pubRow, i);
      if (promoterPct == null && fiiPct == null && diiPct == null && publicPct == null) continue;
      shareholdingQuarters.push({
        period: headers[i],
        periodEnd: parseMonthYearToPeriodEndIso(headers[i]),
        promoterPct,
        pledgePct: null,
        fiiPct,
        diiPct,
        publicPct: publicPct != null ? Number((publicPct + (govPct || 0)).toFixed(2)) : null
      });
    }
  }

  // 4. Exchange Announcements from <section id="documents">
  const announcements = [];
  const docsSec = html.match(/<section id="documents"[\s\S]*?<\/section>/i)?.[0] || '';
  if (docsSec) {
    for (const m of docsSec.matchAll(/<a[^>]+href="(https:\/\/www\.bseindia\.com\/stockinfo\/AnnPdfOpen\.aspx[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
      const url = decodeXmlEntities(m[1]);
      const rawText = decodeXmlEntities(m[2].replace(/<[^>]+>/g, ' '));
      if (!rawText || rawText.length < 10) continue;
      const dateMatch = rawText.match(/\b(\d{1,2}\s+[A-Za-z]{3}(?:\s+\d{4})?)\b/);
      let category = 'Exchange Filing';
      if (/sast|reg\.?\s*29|insider|pit\b/i.test(rawText)) category = 'SAST / Insider';
      else if (/pledge|encumbrance|reg\.?\s*31/i.test(rawText)) category = 'Promoter Pledge';
      else if (/dividend|interim|final\s+div/i.test(rawText)) category = 'Dividend';
      else if (/bonus|split|sub-division/i.test(rawText)) category = 'Split / Bonus';
      else if (/bulk|block\s+deal/i.test(rawText)) category = 'Bulk / Block';
      announcements.push({
        date: dateMatch ? dateMatch[1] : '',
        category,
        title: rawText.slice(0, 180),
        url,
        source: 'BSE / NSE Exchange Filing'
      });
      if (announcements.length >= 4) break;
    }
  }

  return {
    shareholdingQuarters: shareholdingQuarters.slice(-4),
    dividendYieldPct,
    bseCode,
    announcements
  };
}

/**
 * Fetches audited Indian quarterly financials (₹ Cr & ₹ EPS) with explicit Consolidated / Standalone
 * basis tagging from Screener.in, plus Shareholding Pattern, Dividend Yield, BSE code, and exchange filings.
 */
async function fetchScreenerQuarterlyFinancials(symbol) {
  const encoded = encodeURIComponent(symbol);
  const consHtml = await fetchScreenerPageWithRetry(`https://www.screener.in/company/${encoded}/consolidated/`);
  if (consHtml) {
    const parsed = parseScreenerQuartersHtml(consHtml, 'Consolidated');
    if (parsed && parsed.quarters.length >= 1) {
      return { ...parsed, meta: parseScreenerOwnershipAndMeta(consHtml) };
    }
  }

  const stHtml = await fetchScreenerPageWithRetry(`https://www.screener.in/company/${encoded}/`);
  if (stHtml) {
    const parsed = parseScreenerQuartersHtml(stHtml, 'Standalone');
    if (parsed && parsed.quarters.length >= 1) {
      return { ...parsed, meta: parseScreenerOwnershipAndMeta(stHtml) };
    }
  }
  return null;
}

/**
 * Fetches Moneycontrol Shareholding Pattern (including official Promoter Pledge % across last 4 quarters)
 * and recent NSE/BSE Large/Bulk/Block Deals for an NSE equity.
 */
async function fetchMoneycontrolOwnershipAndDeals(symbol) {
  const hdr = { 'User-Agent': BROWSER_UA, 'Referer': 'https://www.moneycontrol.com/' };
  try {
    const searchUrl = `https://www.moneycontrol.com/mccode/common/autosuggestion_solr.php?classic=true&query=${encodeURIComponent(symbol)}&type=1&format=json`;
    const sr = await fetch(searchUrl, { headers: hdr, signal: AbortSignal.timeout(5500) });
    if (!sr.ok) return null;
    const suggestions = await sr.json();
    if (!Array.isArray(suggestions) || suggestions.length === 0) return null;

    const symUp = String(symbol).toUpperCase();
    const match = suggestions.find(s => {
      const pdt = String(s?.pdt_dis_nm || '').toUpperCase();
      return new RegExp(`\\b${symUp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(pdt);
    }) || suggestions[0];

    const scId = match?.sc_id;
    const linkSrc = String(match?.link_src || '');
    const slugMatch = linkSrc.match(/\/stockpricequote\/[^/]+\/([^/]+)\//i);
    const slug = slugMatch ? slugMatch[1] : null;
    if (!scId) return null;

    const [shHtmlRes, dealsRes] = await Promise.allSettled([
      slug
        ? fetch(`https://www.moneycontrol.com/company-facts/${slug}/shareholding-pattern/${scId}`, {
            headers: hdr,
            signal: AbortSignal.timeout(6500)
          }).then(r => (r.ok ? r.text() : ''))
        : Promise.resolve(''),
      fetch(`https://api.moneycontrol.com/mcapi/v1/stock/large-deals?scId=${encodeURIComponent(scId)}`, {
        headers: hdr,
        signal: AbortSignal.timeout(5500)
      }).then(r => (r.ok ? r.json() : null))
    ]);

    let mcQuarters = [];
    if (shHtmlRes.status === 'fulfilled' && shHtmlRes.value) {
      const m = shHtmlRes.value.match(/var\s+trend_jsn\s*=\s*'([\s\S]*?)';/);
      if (m) {
        try {
          const trend = JSON.parse(m[1]);
          const promObj = trend.Promoter || {};
          const fiiObj = trend.FII || {};
          const diiObj = trend.DII || {};
          const pubObj = trend.Public || {};
          const periods = Object.keys(promObj);
          mcQuarters = periods.map(period => {
            const pObj = promObj[period];
            const promVal = typeof pObj === 'object' ? numVal(pObj?.Holding) : numVal(pObj);
            const pledgeVal = typeof pObj === 'object' ? numVal(pObj?.Pledge) : null;
            const fiiVal = typeof fiiObj[period] === 'object' ? numVal(fiiObj[period]?.Holding) : numVal(fiiObj[period]);
            const diiVal = typeof diiObj[period] === 'object' ? numVal(diiObj[period]?.Holding) : numVal(diiObj[period]);
            const pubVal = typeof pubObj[period] === 'object' ? numVal(pubObj[period]?.Holding) : numVal(pubObj[period]);
            return {
              period,
              periodEnd: parseMonthYearToPeriodEndIso(period),
              promoterPct: promVal != null ? Number(promVal.toFixed(2)) : null,
              pledgePct: pledgeVal != null ? Number(pledgeVal.toFixed(2)) : null,
              fiiPct: fiiVal != null ? Number(fiiVal.toFixed(2)) : null,
              diiPct: diiVal != null ? Number(diiVal.toFixed(2)) : null,
              publicPct: pubVal != null ? Number(pubVal.toFixed(2)) : null
            };
          }).filter(q => q.promoterPct != null || q.fiiPct != null || q.diiPct != null);
        } catch (e) {}
      }
    }

    const largeDeals = [];
    if (dealsRes.status === 'fulfilled' && Array.isArray(dealsRes.value?.data)) {
      for (const d of dealsRes.value.data.slice(0, 4)) {
        largeDeals.push({
          date: String(d.date || '').trim(),
          time: String(d.time || '').trim(),
          exchange: String(d.exchange || 'NSE').trim(),
          qty: String(d.qty || '').trim(),
          price: parseIndianNumber(d.price),
          valueCr: parseIndianNumber(d.value)
        });
      }
    }

    return {
      mcQuarters: mcQuarters.slice(-4),
      largeDeals
    };
  } catch (e) {
    return null;
  }
}

/**
 * Fetches official BSE Corporate Actions (Dividends, Splits, Bonuses) and recent SAST/Insider/Reg 30 filings.
 */
async function fetchBseActionsAndFilings(bseCode) {
  if (!bseCode || !/^\d{6}$/.test(String(bseCode))) return null;
  const bseHeaders = {
    'User-Agent': BROWSER_UA,
    'Referer': 'https://www.bseindia.com/',
    'Origin': 'https://www.bseindia.com',
    'Accept': 'application/json'
  };
  const now = new Date();
  const prev = new Date(now.getTime() - 120 * 86400000);
  const fmtBseDt = (dt) => `${dt.getUTCFullYear()}${String(dt.getUTCMonth() + 1).padStart(2, '0')}${String(dt.getUTCDate()).padStart(2, '0')}`;

  const [caRes, annRes] = await Promise.allSettled([
    fetch(`https://api.bseindia.com/BseIndiaAPI/api/CorporateAction/w?scripcode=${bseCode}`, {
      headers: bseHeaders,
      signal: AbortSignal.timeout(5500)
    }).then(r => (r.ok ? r.json() : null)),
    fetch(`https://api.bseindia.com/BseIndiaAPI/api/AnnSubCategoryGetData/w?pageno=1&strCat=-1&strPrevDate=${fmtBseDt(prev)}&strScrip=${bseCode}&strSearch=P&strToDate=${fmtBseDt(now)}&strType=C&subcategory=-1`, {
      headers: bseHeaders,
      signal: AbortSignal.timeout(5500)
    }).then(r => (r.ok ? r.json() : null))
  ]);

  const dividends = [];
  const splitsBonuses = [];
  if (caRes.status === 'fulfilled' && Array.isArray(caRes.value?.Table)) {
    for (const row of caRes.value.Table) {
      const purpose = String(row.purpose_name || row.Purpose || '').trim();
      const exDate = String(row.BCRD_from || row.Ex_date || '').trim();
      const amount = numVal(row.Amount);
      if (/dividend/i.test(purpose)) {
        if (dividends.length < 4) {
          dividends.push({ exDate, purpose, amount: amount != null ? Number(amount.toFixed(2)) : null });
        }
      } else if (/bonus|split|sub-division|rights/i.test(purpose)) {
        if (splitsBonuses.length < 3) {
          splitsBonuses.push({ exDate, purpose });
        }
      }
    }
  }

  const filings = [];
  if (annRes.status === 'fulfilled' && Array.isArray(annRes.value?.Table)) {
    const scored = annRes.value.Table.map(row => {
      const title = String(row.NEWSSUB || row.HEADLINE || '').trim();
      const catRaw = String(row.CATEGORYNAME || '').trim();
      const dtIso = String(row.DT_TM || '').slice(0, 10);
      const att = String(row.ATTACHMENTNAME || '').trim();
      const url = att ? `https://www.bseindia.com/xml-data/corpfiling/AttachLive/${att}` : null;
      let category = 'Exchange Filing';
      let prio = 1;
      if (/sast|reg\.?\s*29|insider|pit\b/i.test(`${title} ${catRaw}`)) { category = 'SAST / Insider'; prio = 5; }
      else if (/pledge|encumbrance|reg\.?\s*31/i.test(`${title} ${catRaw}`)) { category = 'Promoter Pledge'; prio = 5; }
      else if (/bulk|block\s+deal/i.test(`${title} ${catRaw}`)) { category = 'Bulk / Block'; prio = 4; }
      else if (/dividend/i.test(`${title} ${catRaw}`)) { category = 'Dividend'; prio = 3; }
      else if (/bonus|split/i.test(`${title} ${catRaw}`)) { category = 'Split / Bonus'; prio = 3; }
      else if (/board\s+meeting|financial\s+result/i.test(`${title} ${catRaw}`)) { category = 'Board / Results'; prio = 2; }
      return { date: dtIso ? formatShortDateLabel(dtIso) : '', dateIso: dtIso, category, title: title.slice(0, 180), url, source: 'BSE Filing', _prio: prio };
    }).filter(x => x.title.length >= 8);

    scored.sort((a, b) => (b._prio - a._prio) || b.dateIso.localeCompare(a.dateIso));
    const seen = new Set();
    for (const f of scored) {
      const k = f.title.toLowerCase().slice(0, 48);
      if (seen.has(k)) continue;
      seen.add(k);
      const { _prio, ...clean } = f;
      filings.push(clean);
      if (filings.length >= 4) break;
    }
  }

  return { dividends, splitsBonuses, filings };
}

/**
 * Combines Screener, Moneycontrol, and BSE corporate governance data (Shareholding Pattern + Promoter Pledge %,
 * Dividends/Splits/Bonuses, Large/Bulk Deals, and SAST/Insider/Reg 30 filings) without inventing any values.
 */
async function fetchCorporateGovernanceProfile(symbol, screenerMeta = null) {
  const [mcData, bseData] = await Promise.all([
    fetchMoneycontrolOwnershipAndDeals(symbol),
    screenerMeta?.bseCode ? fetchBseActionsAndFilings(screenerMeta.bseCode) : Promise.resolve(null)
  ]);

  const scQuarters = screenerMeta?.shareholdingQuarters || [];
  const mcQuarters = mcData?.mcQuarters || [];

  // Merge: prefer Moneycontrol quarters when present (includes real Promoter Pledge %), fallback to Screener quarters
  let quarters = mcQuarters.length >= 2 ? mcQuarters : scQuarters;
  if (quarters === scQuarters && mcQuarters.length > 0) {
    const mcByPeriod = new Map(mcQuarters.map(q => [q.period.toLowerCase(), q]));
    quarters = scQuarters.map(q => {
      const m = mcByPeriod.get(q.period.toLowerCase());
      return m && m.pledgePct != null ? { ...q, pledgePct: m.pledgePct } : q;
    });
  }
  quarters = quarters.slice(-4);

  let shareholding = null;
  if (quarters.length > 0) {
    const first = quarters[0];
    const last = quarters[quarters.length - 1];
    shareholding = {
      source: mcQuarters.length >= 2 ? 'Moneycontrol / Exchange SHP' : 'Screener.in / Exchange SHP',
      quarters,
      latestPeriod: last.period,
      latestPromoterPct: last.promoterPct,
      latestPledgePct: last.pledgePct,
      latestFiiPct: last.fiiPct,
      latestDiiPct: last.diiPct,
      latestPublicPct: last.publicPct,
      promoterDelta4Q: (last.promoterPct != null && first.promoterPct != null)
        ? Number((last.promoterPct - first.promoterPct).toFixed(2)) : null,
      fiiDelta4Q: (last.fiiPct != null && first.fiiPct != null)
        ? Number((last.fiiPct - first.fiiPct).toFixed(2)) : null,
      diiDelta4Q: (last.diiPct != null && first.diiPct != null)
        ? Number((last.diiPct - first.diiPct).toFixed(2)) : null
    };
  }

  const corporateActions = {
    dividendYieldPct: screenerMeta?.dividendYieldPct ?? null,
    dividends: bseData?.dividends || [],
    splitsBonuses: bseData?.splitsBonuses || []
  };

  const filings = (bseData?.filings && bseData.filings.length > 0)
    ? bseData.filings
    : (screenerMeta?.announcements || []);

  const dealsAndFilings = {
    largeDeals: mcData?.largeDeals || [],
    filings
  };

  return {
    bseCode: screenerMeta?.bseCode || null,
    shareholding,
    corporateActions,
    dealsAndFilings
  };
}

/**
 * Matches prior-period quarter strictly by exact expected period-end date (±5 days)
 * AND identical Standalone/Consolidated basis.
 */
function matchPriorQuarter(quarters, latestPeriodEnd, latestBasis, deltaQuarters) {
  const targetIso = shiftQuarterEndIso(latestPeriodEnd, deltaQuarters);
  if (!targetIso || !Array.isArray(quarters) || quarters.length === 0) {
    return { match: null, basisMismatch: false, targetIso };
  }

  const dateCandidates = quarters.filter(q => isoDayDiff(q.periodEnd, targetIso) <= 5);
  if (dateCandidates.length === 0) {
    return { match: null, basisMismatch: false, targetIso };
  }

  const validBasis = latestBasis === 'Consolidated' || latestBasis === 'Standalone';
  if (validBasis) {
    const exactMatch = dateCandidates.find(q => q.basis === latestBasis);
    if (exactMatch) {
      return { match: exactMatch, basisMismatch: false, targetIso };
    }
  }

  // A quarter exists for that exact period-end date, but its basis differs or is unverified
  return {
    match: dateCandidates[0],
    basisMismatch: true,
    targetIso
  };
}

/**
 * Canonical Verify / Suppression Rule for Revenue, Net Profit, and EPS growth (YoY & QoQ).
 * Suppresses growth % (returns pct: null, verify: true) if ANY of:
 *   1. Growth > +100% or < -60%
 *   2. Current or prior-period value is missing, or prior-period date is missing
 *   3. Prior-period value is <= 0 (zero or negative base / loss flip)
 *   4. Reporting basis is missing/unverified or differs between current and prior period
 */
function evaluateGrowthMetric({
  label,
  currentVal,
  prevVal,
  prevDate,
  currentBasis,
  prevBasis,
  basisMismatch
}) {
  const isKnownBasis = currentBasis === 'Consolidated' || currentBasis === 'Standalone';

  if (currentVal == null || !Number.isFinite(currentVal)) {
    return {
      pct: null,
      rawPct: null,
      verify: true,
      reason: `${label}: current-period figure missing`
    };
  }
  if (!isKnownBasis) {
    return {
      pct: null,
      rawPct: null,
      verify: true,
      reason: `${label}: Standalone/Consolidated basis unverified`
    };
  }
  if (basisMismatch || !prevBasis || prevBasis !== currentBasis) {
    return {
      pct: null,
      rawPct: null,
      verify: true,
      reason: `${label}: basis mismatch (current ${currentBasis} vs prior ${prevBasis || 'missing'})`
    };
  }
  if (prevVal == null || !Number.isFinite(prevVal) || !prevDate) {
    return {
      pct: null,
      rawPct: null,
      verify: true,
      reason: `${label}: matched prior-period figure missing`
    };
  }
  if (prevVal <= 0) {
    return {
      pct: null,
      rawPct: null,
      verify: true,
      reason: `${label}: prior-period base (${prevVal}) on ${formatShortDateLabel(prevDate)} is zero or negative`
    };
  }

  const rawPct = Number((((currentVal - prevVal) / prevVal) * 100).toFixed(1));
  if (rawPct > GROWTH_VERIFY_MAX_PCT) {
    return {
      pct: null,
      rawPct,
      verify: true,
      reason: `${label} (+${rawPct}%) exceeds +${GROWTH_VERIFY_MAX_PCT}% verify threshold vs ${formatShortDateLabel(prevDate)}`
    };
  }
  if (rawPct < GROWTH_VERIFY_MIN_PCT) {
    return {
      pct: null,
      rawPct,
      verify: true,
      reason: `${label} (${rawPct}%) is below ${GROWTH_VERIFY_MIN_PCT}% verify threshold vs ${formatShortDateLabel(prevDate)}`
    };
  }

  return {
    pct: rawPct,
    rawPct,
    verify: false,
    reason: null
  };
}

/**
 * Fetches up-to-date quarterly financial results, basis-matched YoY & QoQ growth with stored
 * prior-period values/dates, strict Verify suppression (> +100%, < -60%, missing/negative prior,
 * or Standalone/Consolidated mismatch), consensus EPS surprise, and Related News Coverage.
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

  // 2. Top 15 high-RS Mid-Cap leaders
  const midLeaders = [...stockEntries]
    .filter(s => s.cap === 'Mid-Cap')
    .sort((a, b) => (b.rs || 0) - (a.rs || 0))
    .slice(0, 15);
  midLeaders.forEach(addTarget);

  // 3. Top 10 high-RS Small-Cap leaders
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

  const results = await runWithConcurrency(targets, 3, async (stock) => {
    try {
      const [screenerData, qs, relatedCoverage] = await Promise.all([
        fetchScreenerQuarterlyFinancials(stock.symbol).catch(() => null),
        yfClient.quoteSummary(stock.yahooSymbol, {
          modules: ['financialData', 'earningsHistory', 'earningsTrend', 'calendarEvents', 'defaultKeyStatistics']
        }).catch(() => null),
        fetchCompanyRelatedCoverageRss(stock.symbol, stock.name)
      ]);

      if (qs) quoteSummaryCache.set(stock.symbol, qs);
      const fin = qs?.financialData || {};

      // Prefer explicit Consolidated/Standalone quarterly table from Screener.in.
      // Only if unavailable, fall back strictly to Yahoo fundamentalsTimeSeries (never mixing
      // earnings.financialsChart.quarterly which alternates Standalone & Consolidated quarters).
      let quarters = screenerData?.quarters || [];
      let basis = screenerData?.basis || null;
      let financialSource = screenerData ? 'Screener.in' : 'Yahoo Finance';

      if (quarters.length === 0) {
        const series = await yfClient.fundamentalsTimeSeries(stock.yahooSymbol, {
          period1: lookback900d,
          type: 'quarterly',
          module: 'financials'
        }).catch(() => []);

        const finCurrency = String(fin.financialCurrency || 'INR').toUpperCase();
        const epsByIso = new Map();
        for (const h of (qs?.earningsHistory?.history || [])) {
          const dt = dateVal(h?.quarter);
          const act = numVal(h?.epsActual);
          if (dt && act != null) epsByIso.set(dt.toISOString().slice(0, 10), Number(act.toFixed(2)));
        }

        // Yahoo fundamentalsTimeSeries does not carry an explicit Standalone/Consolidated tag
        basis = 'Unverified';
        if (Array.isArray(series)) {
          for (const q of series) {
            const dt = dateVal(q?.date);
            if (!dt) continue;
            const periodEnd = dt.toISOString().slice(0, 10);
            let rev = numVal(q.totalRevenue ?? q.operatingRevenue);
            let ni = numVal(q.netIncome ?? q.netIncomeCommonStockholders);
            const eps = numVal(q.dilutedEPS ?? q.basicEPS) ?? epsByIso.get(periodEnd) ?? null;
            if (rev == null && ni == null && eps == null) continue;

            const qCurr = String(q.currencyCode || finCurrency || 'INR').toUpperCase();
            if (qCurr === 'USD') {
              if (rev != null) rev = rev * usdInrRate;
              if (ni != null) ni = ni * usdInrRate;
            }
            quarters.push({
              periodEnd,
              basis: 'Unverified',
              revCr: rev != null ? Number((rev / 1e7).toFixed(1)) : null,
              patCr: ni != null ? Number((ni / 1e7).toFixed(1)) : null,
              eps: eps != null ? Number(eps.toFixed(2)) : null,
              opmPct: null,
              source: 'Yahoo Finance'
            });
          }
        }
        quarters.sort((a, b) => a.periodEnd.localeCompare(b.periodEnd));
      }

      if (quarters.length === 0) {
        return null;
      }

      const latestQ = quarters[quarters.length - 1];
      const periodEnd = latestQ.periodEnd;
      const periodMs = Date.parse(`${periodEnd}T00:00:00Z`);
      const periodAgeDays = Number.isNaN(periodMs) ? 0 : Math.round((todayMs - periodMs) / 86400000);
      if (periodAgeDays > 210) {
        return null;
      }

      // Strictly match YoY (same quarter prior year: -4 quarters) and QoQ (previous quarter: -1 quarter)
      // by exact period-end date (±5 days) AND identical Standalone/Consolidated basis.
      const yoyLookup = matchPriorQuarter(quarters, periodEnd, latestQ.basis, -4);
      const qoqLookup = matchPriorQuarter(quarters, periodEnd, latestQ.basis, -1);

      const yoyQ = yoyLookup.match;
      const qoqQ = qoqLookup.match;

      const revCr = latestQ.revCr;
      const patCr = latestQ.patCr;
      const revDisplay = revCr != null ? `₹${Math.round(revCr).toLocaleString('en-IN')} Cr` : null;
      const patDisplay = patCr != null ? `₹${Math.round(patCr).toLocaleString('en-IN')} Cr` : null;

      // Latest EPS from the same matched quarterly basis statement (fallback to Yahoo EPS matched by exact periodEnd)
      const epsHistArr = qs?.earningsHistory?.history || [];
      const matchedEpsRow = epsHistArr.find(h => {
        const dt = dateVal(h?.quarter);
        return dt && isoDayDiff(dt.toISOString().slice(0, 10), periodEnd) <= 5;
      }) || null;

      const yahooEpsActual = numVal(matchedEpsRow?.epsActual);
      const epsActual = latestQ.eps != null
        ? latestQ.eps
        : (yahooEpsActual != null ? Number(yahooEpsActual.toFixed(2)) : null);
      const rawEpsEst = numVal(matchedEpsRow?.epsEstimate);
      // Only attach Yahoo consensus EPS estimate when Yahoo's actual EPS aligns with our matched-basis epsActual
      // within ±3% (basic vs diluted rounding) and the estimate is strictly positive, then compute epsSurprisePct
      // directly from epsActual vs epsEstimate so displayed EPS, consensus, and surprise % always agree.
      const yahooBasisAligned = epsActual != null && rawEpsEst != null && rawEpsEst > 0 && (
        latestQ.eps == null ||
        (yahooEpsActual != null && Math.abs(epsActual - yahooEpsActual) / Math.max(Math.abs(yahooEpsActual), 0.01) <= 0.03)
      );
      const epsEstimate = yahooBasisAligned ? Number(rawEpsEst.toFixed(2)) : null;
      const epsSurprisePct = (yahooBasisAligned && epsEstimate != null && epsEstimate > 0)
        ? Number((((epsActual - epsEstimate) / epsEstimate) * 100).toFixed(1))
        : null;

      // Evaluate all 6 growth metrics with the identical Verify / Suppression rule
      const revYoyEval = evaluateGrowthMetric({
        label: 'Revenue YoY',
        currentVal: revCr,
        prevVal: yoyQ?.revCr ?? null,
        prevDate: yoyQ?.periodEnd ?? null,
        currentBasis: latestQ.basis,
        prevBasis: yoyQ?.basis ?? null,
        basisMismatch: yoyLookup.basisMismatch
      });
      const revQoqEval = evaluateGrowthMetric({
        label: 'Revenue QoQ',
        currentVal: revCr,
        prevVal: qoqQ?.revCr ?? null,
        prevDate: qoqQ?.periodEnd ?? null,
        currentBasis: latestQ.basis,
        prevBasis: qoqQ?.basis ?? null,
        basisMismatch: qoqLookup.basisMismatch
      });

      const patYoyEval = evaluateGrowthMetric({
        label: 'Net profit YoY',
        currentVal: patCr,
        prevVal: yoyQ?.patCr ?? null,
        prevDate: yoyQ?.periodEnd ?? null,
        currentBasis: latestQ.basis,
        prevBasis: yoyQ?.basis ?? null,
        basisMismatch: yoyLookup.basisMismatch
      });
      const patQoqEval = evaluateGrowthMetric({
        label: 'Net profit QoQ',
        currentVal: patCr,
        prevVal: qoqQ?.patCr ?? null,
        prevDate: qoqQ?.periodEnd ?? null,
        currentBasis: latestQ.basis,
        prevBasis: qoqQ?.basis ?? null,
        basisMismatch: qoqLookup.basisMismatch
      });

      const epsYoyEval = evaluateGrowthMetric({
        label: 'EPS YoY',
        currentVal: epsActual,
        prevVal: yoyQ?.eps ?? null,
        prevDate: yoyQ?.periodEnd ?? null,
        currentBasis: latestQ.basis,
        prevBasis: yoyQ?.basis ?? null,
        basisMismatch: yoyLookup.basisMismatch
      });
      const epsQoqEval = evaluateGrowthMetric({
        label: 'EPS QoQ',
        currentVal: epsActual,
        prevVal: qoqQ?.eps ?? null,
        prevDate: qoqQ?.periodEnd ?? null,
        currentBasis: latestQ.basis,
        prevBasis: qoqQ?.basis ?? null,
        basisMismatch: qoqLookup.basisMismatch
      });

      const rawOpMargin = latestQ.opmPct != null
        ? latestQ.opmPct
        : (numVal(fin.operatingMargins) != null ? Number((numVal(fin.operatingMargins) * 100).toFixed(1)) : null);
      const opMarginPct = rawOpMargin != null ? Number(rawOpMargin.toFixed(1)) : null;

      // Forward Consensus Estimates (factual Street estimates only)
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

      // Collect all active Verify flags transparently
      const dataFlags = [];
      for (const ev of [revYoyEval, revQoqEval, patYoyEval, patQoqEval, epsYoyEval, epsQoqEval]) {
        if (ev.verify && ev.reason) dataFlags.push(ev.reason);
      }
      if (periodAgeDays > 135) {
        dataFlags.push(`Older filing (ended ${formatShortDateLabel(periodEnd)}) — newer quarter may not be indexed yet`);
      }

      // Honest Verdict Logic (never leaks suppressed percentages; identical ±5% threshold in badge & summary)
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
          verdictLabel = `In-Line (${epsSurprisePct > 0 ? '+' : ''}${epsSurprisePct}%)`;
        }
      } else {
        verdictBasis = 'growth';
        if (patYoyEval.pct != null && patYoyEval.pct >= 15) {
          verdict = 'BEAT';
          verdictLabel = `Strong Growth (+${patYoyEval.pct}% PAT)`;
        } else if (patYoyEval.pct != null && patYoyEval.pct < 0) {
          verdict = 'MISS';
          verdictLabel = `PAT Decline (${patYoyEval.pct}%)`;
        } else if (patYoyEval.verify) {
          verdict = 'IN_LINE';
          verdictLabel = 'Reported (Verify PAT)';
        } else {
          verdict = 'IN_LINE';
          verdictLabel = patYoyEval.pct != null ? `Steady Growth (${patYoyEval.pct > 0 ? '+' : ''}${patYoyEval.pct}% PAT)` : 'Steady Growth';
        }
      }

      // Concise factual takeaway using ONLY non-suppressed figures
      const summaryParts = [];
      const revDesc = revYoyEval.verify
        ? 'Revenue YoY n/a (verify)'
        : `Revenue ${revYoyEval.pct > 0 ? '+' : ''}${revYoyEval.pct}% YoY`;
      const patDesc = patYoyEval.verify
        ? 'PAT YoY n/a (verify)'
        : `PAT ${patYoyEval.pct > 0 ? '+' : ''}${patYoyEval.pct}% YoY`;
      const epsDesc = epsYoyEval.verify
        ? 'EPS YoY n/a (verify)'
        : `EPS ${epsYoyEval.pct > 0 ? '+' : ''}${epsYoyEval.pct}% YoY`;
      summaryParts.push(
        `Qtr ended ${formatShortDateLabel(periodEnd)} (${basis}): ${revDesc}, ${patDesc}, ${epsDesc}${opMarginPct != null ? ` (OPM ${opMarginPct}%)` : ''}.`
      );
      if (epsActual != null && epsEstimate != null && epsSurprisePct != null) {
        const surpriseWord = epsSurprisePct >= 5
          ? `beat estimate by +${epsSurprisePct}%`
          : epsSurprisePct <= -5
            ? `missed estimate by ${epsSurprisePct}%`
            : `in-line with estimate (${epsSurprisePct > 0 ? '+' : ''}${epsSurprisePct}%)`;
        summaryParts.push(`EPS ₹${epsActual} vs ₹${epsEstimate} consensus (${surpriseWord}).`);
      }

      return {
        symbol: stock.symbol,
        yahooSymbol: stock.yahooSymbol,
        name: stock.name,
        sector: stock.sector,
        cap: stock.cap,
        periodEnd,
        basis,
        financialSource,
        financialCurrency: 'INR',

        // Revenue + matched prior-period YoY & QoQ values/dates/bases + Verify flags
        revCr,
        revDisplay,
        revYoyPct: revYoyEval.pct,
        revYoyRawPct: revYoyEval.rawPct,
        revYoyPrevCr: yoyQ?.revCr ?? null,
        revYoyPrevDate: yoyQ?.periodEnd ?? null,
        revYoyPrevBasis: yoyQ?.basis ?? null,
        revYoyVerify: revYoyEval.verify,
        revYoyVerifyReason: revYoyEval.reason,
        revQoqPct: revQoqEval.pct,
        revQoqRawPct: revQoqEval.rawPct,
        revQoqPrevCr: qoqQ?.revCr ?? null,
        revQoqPrevDate: qoqQ?.periodEnd ?? null,
        revQoqPrevBasis: qoqQ?.basis ?? null,
        revQoqVerify: revQoqEval.verify,
        revQoqVerifyReason: revQoqEval.reason,

        // Net Profit (PAT) + matched prior-period YoY & QoQ values/dates/bases + Verify flags
        patCr,
        patDisplay,
        patYoyPct: patYoyEval.pct,
        patYoyRawPct: patYoyEval.rawPct,
        patYoyPrevCr: yoyQ?.patCr ?? null,
        patYoyPrevDate: yoyQ?.periodEnd ?? null,
        patYoyPrevBasis: yoyQ?.basis ?? null,
        patYoyVerify: patYoyEval.verify,
        patYoyVerifyReason: patYoyEval.reason,
        patQoqPct: patQoqEval.pct,
        patQoqRawPct: patQoqEval.rawPct,
        patQoqPrevCr: qoqQ?.patCr ?? null,
        patQoqPrevDate: qoqQ?.periodEnd ?? null,
        patQoqPrevBasis: qoqQ?.basis ?? null,
        patQoqVerify: patQoqEval.verify,
        patQoqVerifyReason: patQoqEval.reason,

        // EPS + matched prior-period YoY & QoQ values/dates/bases + Verify flags
        epsActual,
        epsYoyPct: epsYoyEval.pct,
        epsYoyRawPct: epsYoyEval.rawPct,
        epsYoyPrev: yoyQ?.eps ?? null,
        epsYoyPrevDate: yoyQ?.periodEnd ?? null,
        epsYoyPrevBasis: yoyQ?.basis ?? null,
        epsYoyVerify: epsYoyEval.verify,
        epsYoyVerifyReason: epsYoyEval.reason,
        epsQoqPct: epsQoqEval.pct,
        epsQoqRawPct: epsQoqEval.rawPct,
        epsQoqPrev: qoqQ?.eps ?? null,
        epsQoqPrevDate: qoqQ?.periodEnd ?? null,
        epsQoqPrevBasis: qoqQ?.basis ?? null,
        epsQoqVerify: epsQoqEval.verify,
        epsQoqVerifyReason: epsQoqEval.reason,

        // 4–8 quarter trend for Stock Drawer sparklines & table
        quarterlyTrend: quarters.slice(-8).map(q => ({
          periodEnd: q.periodEnd,
          basis: q.basis,
          revCr: q.revCr,
          opmPct: q.opmPct,
          patCr: q.patCr,
          eps: q.eps
        })),
        ...(await (async () => {
          const gov = await fetchCorporateGovernanceProfile(stock.symbol, screenerData?.meta || null);
          return {
            shareholding: gov.shareholding || undefined,
            corporateActions: gov.corporateActions || undefined,
            dealsAndFilings: gov.dealsAndFilings || undefined
          };
        })()),

        opMarginPct,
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
  fetchScreenerQuarterlyFinancials,
  fetchMoneycontrolOwnershipAndDeals,
  fetchBseActionsAndFilings,
  fetchCorporateGovernanceProfile,
  fetchEnrichedQuarterlyResults,
  buildCombinedEarningsRadar,
  parseFlexibleDateToIso,
  matchPriorQuarter,
  evaluateGrowthMetric,
  GROWTH_VERIFY_MAX_PCT,
  GROWTH_VERIFY_MIN_PCT
};
