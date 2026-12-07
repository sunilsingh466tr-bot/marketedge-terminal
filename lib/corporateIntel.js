/**
 * lib/corporateIntel.js
 * Fetches real, up-to-date supplementary corporate & institutional intelligence:
 *   1. Official FII / DII Cash Market flows from Moneycontrol (__NEXT_DATA__) when NSE API returns 403.
 *   2. Enriched Quarterly Financial Results (20 bellwethers + top RS leaders) combining:
 *      - Yahoo Finance fundamentalsTimeSeries (900d lookback) + quoteSummary
 *        (earnings, earningsHistory, financialData, earningsTrend, calendarEvents, defaultKeyStatistics)
 *      - Live management commentary, forward guidance & stock-price catalysts via Google News RSS
 *        (verbatim attributed headlines with publisher, date, and link — zero invented quotes).
 *   3. Upcoming Earnings Radar merging NSE Corporate Event Calendar + Yahoo calendarEvents & estimates.
 */

const { formatISTDateTime, toISTDateStr, sessionCloseISO } = require('./nseCalendar');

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

/**
 * Cleans corporate name suffixes (Limited, Ltd., India) for crisp Google News RSS matching.
 */
function cleanCompanyQueryName(symbol, fullName) {
  const cleaned = String(fullName || symbol)
    .replace(/\b(Limited|Ltd\.?|India\s+Limited|Corporation\s+Of\s+India|Enterprises\s+Limited)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 3 ? cleaned : symbol;
}

/**
 * Classifies and scores a real news headline for management guidance / earnings commentary / price triggers.
 */
function scoreAndTagCatalystHeadline(title) {
  const t = title.toLowerCase();
  let score = 0;
  let tag = 'Market Update';

  if (/\b(guidance|outlook|forecast|projection|sees?\s+|expects?\s+|revenue\s+growth|margin\s+guidance|ebitda\s+guidance|growth\s+target)\b/i.test(t)) {
    score += 40;
    tag = 'Guidance / Projection';
  }
  if (/\b(ceo|cfo|md\b|chairman|management|earnings\s+call|concall|says|flags|warns|plans\s+to|aims\s+to|to\s+hire|to\s+invest|step\s+down|resign|appoint)\b/i.test(t)) {
    score += 35;
    if (tag === 'Market Update') tag = 'Management Statement';
  }
  if (/\b(order\s+book|order\s+win|wins?\s+order|contract|capex|expansion|demerger|listing|ipo|acquisition|buyback|dividend|bonus|split|deal|jv|joint\s+venture|approval|usfda)\b/i.test(t)) {
    score += 32;
    if (tag === 'Market Update') tag = 'Price Trigger / Catalyst';
  }
  if (/\b(q[1-4]|quarterly|results?|profit|pat\b|ebitda|margin|revenue|beat|miss|jumps?|surges?|rises?|falls?|drops?|slumps?)\b/i.test(t)) {
    score += 22;
    if (tag === 'Market Update') tag = 'Earnings Takeaway';
  }
  if (/\b(upgrade|downgrade|brokerage|target\s+price|bullish|bearish|reiterate|buy\s+rating)\b/i.test(t)) {
    score += 15;
    if (tag === 'Market Update') tag = 'Street View';
  }

  // Penalize generic SEO / price-today noise
  if (/\b(share\s+price\s+today|live\s+updates|outlook\s+for\s+the\s+week|stock\s+price\s+live|why\s+did|check\s+price|intraday\s+tips)\b/i.test(t)) {
    score -= 35;
  }

  return { score, tag };
}

/**
 * Fetches top 3 real management commentary / guidance / price-trigger headlines via Google News RSS.
 * Every item retains its exact headline, publisher, publish date, and source URL.
 */
async function fetchCompanyCatalystsRss(symbol, fullName) {
  const queryName = cleanCompanyQueryName(symbol, fullName);
  const query = `"${queryName}" (guidance OR outlook OR management OR "order book" OR capex OR Q2 OR Q3 OR results OR target OR demerger) when:75d`;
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

      // Google News appends " - Publisher" to title; strip duplicate suffix cleanly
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

      const normKey = rawTitle.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 42);
      if (seenPrefix.has(normKey)) continue;
      seenPrefix.add(normKey);

      const dt = new Date(pubDateRaw);
      const pubIso = Number.isNaN(dt.getTime()) ? '' : toISTDateStr(dt);
      const ageDays = Number.isNaN(dt.getTime()) ? 60 : Math.max(0, (Date.now() - dt.getTime()) / 86400000);
      const { score, tag } = scoreAndTagCatalystHeadline(rawTitle);

      // Slight recency boost for headlines within the last 30 days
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

function formatRecommendation(key) {
  const k = String(key || '').toLowerCase().trim();
  if (!k || k === 'none') return null;
  const map = {
    strong_buy: 'Strong Buy',
    buy: 'Buy',
    hold: 'Hold',
    underperform: 'Underperform',
    sell: 'Sell'
  };
  return map[k] || k.toUpperCase();
}

/**
 * Fetches up-to-date quarterly financial results, EPS beat/miss, forward projections & analyst guidance,
 * and live management commentary / price-triggering headlines for 20 NSE bellwethers & RS leaders.
 * Also returns a quoteSummaryCache map keyed by symbol so Earnings Radar can reuse it without duplicate calls.
 */
async function fetchEnrichedQuarterlyResults(stockEntries, yfClient) {
  const bellwetherOrder = [
    'RELIANCE', 'TCS', 'HDFCBANK', 'ICICIBANK', 'INFY', 'BHARTIARTL',
    'LT', 'SBIN', 'BAJFINANCE', 'SUNPHARMA', 'M&M', 'ITC',
    'TRENT', 'BEL', 'HAL', 'DIXON', 'AXISBANK', 'KOTAKBANK',
    'HCLTECH', 'TITAN'
  ];

  const bySym = new Map(stockEntries.map(s => [s.symbol, s]));
  const targets = [];
  for (const sym of bellwetherOrder) {
    if (bySym.has(sym)) targets.push(bySym.get(sym));
  }
  // Fill remaining slots up to 20 with highest-RS Large/Mid-cap leaders
  if (targets.length < 20) {
    const byRs = [...stockEntries]
      .filter(s => s.cap === 'Large-Cap' || s.cap === 'Mid-Cap')
      .sort((a, b) => (b.rs || 0) - (a.rs || 0));
    for (const s of byRs) {
      if (!targets.some(t => t.symbol === s.symbol)) {
        targets.push(s);
        if (targets.length >= 20) break;
      }
    }
  }

  const lookback900d = new Date(Date.now() - 900 * 86400 * 1000).toISOString().slice(0, 10);
  const quoteSummaryCache = new Map();

  const results = await runWithConcurrency(targets, 4, async (stock) => {
    try {
      const [series, qs, catalysts] = await Promise.all([
        yfClient.fundamentalsTimeSeries(stock.yahooSymbol, {
          period1: lookback900d,
          type: 'quarterly',
          module: 'financials'
        }).catch(() => []),
        yfClient.quoteSummary(stock.yahooSymbol, {
          modules: ['financialData', 'earnings', 'earningsHistory', 'earningsTrend', 'calendarEvents', 'defaultKeyStatistics']
        }).catch(() => null),
        fetchCompanyCatalystsRss(stock.symbol, stock.name)
      ]);

      if (qs) quoteSummaryCache.set(stock.symbol, qs);

      // Build unified quarterly timeline from fundamentalsTimeSeries + earnings.financialsChart.quarterly
      const qMap = new Map();
      if (Array.isArray(series)) {
        for (const q of series) {
          if (!q || !q.date) continue;
          const rev = numVal(q.totalRevenue);
          const ni = numVal(q.netIncome);
          if (rev == null && ni == null) continue;
          const dt = dateVal(q.date);
          if (!dt) continue;
          const iso = dt.toISOString().slice(0, 10);
          qMap.set(iso, {
            date: iso,
            totalRevenue: rev,
            netIncome: ni
          });
        }
      }

      const chartQs = qs?.earnings?.financialsChart?.quarterly || [];
      for (const cq of chartQs) {
        const iso = parseFiscalQuarterToIso(cq?.date);
        const rev = numVal(cq?.revenue);
        const ni = numVal(cq?.earnings);
        if (!iso || (rev == null && ni == null)) continue;
        const existing = qMap.get(iso);
        if (!existing || (existing.totalRevenue == null && rev != null) || (existing.netIncome == null && ni != null)) {
          qMap.set(iso, {
            date: iso,
            totalRevenue: existing?.totalRevenue ?? rev,
            netIncome: existing?.netIncome ?? ni
          });
        }
      }

      const sorted = Array.from(qMap.values()).sort((a, b) => a.date.localeCompare(b.date));
      const fin = qs?.financialData || {};
      const finRevGrowth = numVal(fin.revenueGrowth);
      const finEarnGrowth = numVal(fin.earningsGrowth);

      if (sorted.length === 0 && finRevGrowth == null && finEarnGrowth == null) {
        return null;
      }

      const latestQ = sorted.length > 0 ? sorted[sorted.length - 1] : null;
      const prevQ = sorted.length >= 2 ? sorted[sorted.length - 2] : null;
      const mrqDate = dateVal(qs?.defaultKeyStatistics?.mostRecentQuarter);
      const periodEnd = latestQ?.date || (mrqDate ? mrqDate.toISOString().slice(0, 10) : stock.sessionDate);

      let yoyQ = null;
      if (latestQ) {
        const latestMs = new Date(latestQ.date).getTime();
        yoyQ = sorted.find(q => {
          const diffDays = Math.abs((latestMs - new Date(q.date).getTime()) / 86400000);
          return diffDays >= 340 && diffDays <= 390;
        });
      }

      const finCurrency = String(fin.financialCurrency || qs?.earnings?.financialCurrency || 'INR').toUpperCase();
      const isInr = finCurrency === 'INR';

      const revCr = (isInr && latestQ?.totalRevenue != null) ? Number((latestQ.totalRevenue / 1e7).toFixed(1)) : null;
      const patCr = (isInr && latestQ?.netIncome != null) ? Number((latestQ.netIncome / 1e7).toFixed(1)) : null;
      const revDisplay = latestQ?.totalRevenue != null
        ? (isInr ? `₹${Math.round(latestQ.totalRevenue / 1e7).toLocaleString('en-IN')} Cr` : `${finCurrency === 'USD' ? '$' : finCurrency + ' '}${Math.round(latestQ.totalRevenue / 1e6).toLocaleString('en-US')}M`)
        : null;
      const patDisplay = latestQ?.netIncome != null
        ? (isInr ? `₹${Math.round(latestQ.netIncome / 1e7).toLocaleString('en-IN')} Cr` : `${finCurrency === 'USD' ? '$' : finCurrency + ' '}${Math.round(latestQ.netIncome / 1e6).toLocaleString('en-US')}M`)
        : null;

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

      // Latest EPS Actual vs Consensus Estimate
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

      // Forward Guidance & Projections (from Yahoo earningsTrend + financialData consensus)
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
        recommendation: formatRecommendation(fin.recommendationKey),
        analystCount: analystCount != null ? Math.round(analystCount) : null
      };

      // Verdict classification based strictly on reported PAT YoY & EPS Beat/Miss
      let verdict = 'IN_LINE';
      if ((patYoyPct != null && patYoyPct >= 20) || (epsSurprisePct != null && epsSurprisePct >= 8 && (patYoyPct == null || patYoyPct >= 10))) {
        verdict = 'STRONG_BEAT';
      } else if ((patYoyPct != null && patYoyPct < 0) || (epsSurprisePct != null && epsSurprisePct <= -8)) {
        verdict = 'WEAK_MISS';
      }

      // Build concise, strictly fact-backed conclusion line
      const conclusionParts = [];
      if (patYoyPct != null && revYoyPct != null) {
        conclusionParts.push(`Qtr ended ${formatShortDateLabel(periodEnd)}: Rev ${revYoyPct >= 0 ? '+' : ''}${revYoyPct}% YoY, PAT ${patYoyPct >= 0 ? '+' : ''}${patYoyPct}% YoY${opMarginPct != null ? ` (Op Margin ${opMarginPct}%)` : ''}.`);
      } else if (patYoyPct != null) {
        conclusionParts.push(`Qtr ended ${formatShortDateLabel(periodEnd)}: PAT ${patYoyPct >= 0 ? '+' : ''}${patYoyPct}% YoY.`);
      }
      if (epsActual != null && epsEstimate != null && epsSurprisePct != null) {
        const beatLabel = epsSurprisePct >= 0 ? `beat consensus by +${epsSurprisePct}%` : `missed consensus by ${epsSurprisePct}%`;
        conclusionParts.push(`EPS ₹${epsActual} vs ₹${epsEstimate} est (${beatLabel}).`);
      }
      if (guidance.nextQtrEpsGrowthPct != null || guidance.fyEpsGrowthPct != null) {
        const projBits = [];
        if (guidance.nextQtrEpsGrowthPct != null) projBits.push(`Next-Qtr EPS ${guidance.nextQtrEpsGrowthPct >= 0 ? '+' : ''}${guidance.nextQtrEpsGrowthPct}%`);
        if (guidance.fyEpsGrowthPct != null) projBits.push(`FY EPS ${guidance.fyEpsGrowthPct >= 0 ? '+' : ''}${guidance.fyEpsGrowthPct}%`);
        conclusionParts.push(`Street projection: ${projBits.join(', ')}.`);
      }
      if (guidance.targetMean != null && guidance.impliedUpsidePct != null) {
        conclusionParts.push(`Consensus target ₹${guidance.targetMean.toLocaleString('en-IN')} (${guidance.impliedUpsidePct >= 0 ? '+' : ''}${guidance.impliedUpsidePct}%${guidance.recommendation ? `, ${guidance.recommendation}` : ''}${guidance.analystCount ? ` across ${guidance.analystCount} analysts` : ''}).`);
      }

      return {
        symbol: stock.symbol,
        yahooSymbol: stock.yahooSymbol,
        name: stock.name,
        sector: stock.sector,
        periodEnd,
        financialCurrency: finCurrency,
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
        latestPrice: stock.price,
        chgPct: stock.chgPct,
        volRatio: stock.volRatio,
        guidance,
        conclusion: conclusionParts.join(' '),
        managementHighlights: catalysts,
        asOf: periodEnd,
        source: catalysts.length > 0
          ? 'Yahoo Finance Financials & Estimates + Google News RSS'
          : 'Yahoo Finance Quarterly Financials & Estimates'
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
 * Builds the Upcoming Corporate Results Calendar (Earnings Radar) by merging:
 *   - NSE Event Calendar API (when available)
 *   - Yahoo Finance calendarEvents + earningsTrend across top 40 liquid NSE bellwethers & RS leaders
 *     (reusing quoteSummaryCache from Results fetch to keep runtime fast).
 */
async function buildCombinedEarningsRadar(nseEventsRaw, stockEntries, yfClient, quoteSummaryCache = new Map()) {
  const todayIST = toISTDateStr(new Date());
  const bySym = new Map(stockEntries.map(s => [s.symbol, s]));
  const items = [];
  const seenSymbols = new Set();

  // 1. Add NSE official upcoming board meeting filings if reachable
  if (Array.isArray(nseEventsRaw) && nseEventsRaw.length > 0) {
    const finEvents = nseEventsRaw.filter(ev =>
      String(ev.purpose || '').toLowerCase().includes('result')
    );
    const prioritized = [
      ...finEvents.filter(ev => bySym.has(ev.symbol)),
      ...finEvents.filter(ev => !bySym.has(ev.symbol))
    ].slice(0, 15);

    for (const ev of prioritized) {
      seenSymbols.add(ev.symbol);
      items.push({
        symbol: ev.symbol,
        company: ev.company,
        date: ev.date,
        dateIso: '',
        status: 'NSE Filing',
        purpose: ev.purpose,
        details: ev.bm_desc || ev.purpose,
        inUniverse: bySym.has(ev.symbol),
        source: 'NSE Corporate Event Calendar API'
      });
    }
  }

  // 2. Gather upcoming earnings dates & consensus estimates from Yahoo Finance for top 40 stocks
  const topCandidates = [
    ...stockEntries.slice(0, 30),
    ...[...stockEntries].sort((a, b) => (b.rs || 0) - (a.rs || 0)).slice(0, 15)
  ];
  const uniqueCandidates = [];
  const candSet = new Set();
  for (const s of topCandidates) {
    if (!candSet.has(s.symbol) && !seenSymbols.has(s.symbol)) {
      candSet.add(s.symbol);
      uniqueCandidates.push(s);
    }
    if (uniqueCandidates.length >= 40) break;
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
      if (dateIso < todayIST) return null; // Skip past dates

      const nextQ = (qs?.earningsTrend?.trend || []).find(t => t.period === '0q') || null;
      const epsEst = numVal(earnCal.earningsAverage) ?? numVal(nextQ?.earningsEstimate?.avg);
      const revAvg = numVal(earnCal.revenueAverage);
      const revEstCr = revAvg != null ? Number((revAvg / 1e7).toFixed(0)) : null;
      const rawEpsGrowth = numVal(nextQ?.growth);
      const epsGrowthPct = rawEpsGrowth != null ? Number((rawEpsGrowth * 100).toFixed(1)) : null;

      const detailBits = [];
      if (epsEst != null) detailBits.push(`Consensus EPS: ₹${Number(epsEst).toFixed(2)}`);
      if (revEstCr != null) detailBits.push(`Est. Revenue: ₹${revEstCr.toLocaleString('en-IN')} Cr`);
      if (epsGrowthPct != null) detailBits.push(`Projected YoY EPS Growth: ${epsGrowthPct >= 0 ? '+' : ''}${epsGrowthPct}%`);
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

  const validYahoo = yahooEvents.filter(Boolean).sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  const combined = [...items, ...validYahoo].slice(0, 30);

  const hasNse = items.length > 0;
  const hasYahoo = validYahoo.length > 0;
  const sourceLabel = hasNse && hasYahoo
    ? 'NSE Corporate Event Calendar + Yahoo Finance Earnings Calendar'
    : hasNse
      ? 'NSE Corporate Event Calendar API'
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
  fetchCompanyCatalystsRss,
  fetchEnrichedQuarterlyResults,
  buildCombinedEarningsRadar
};
