/**
 * lib/yahooClient.js
 * Unified Yahoo Finance transport:
 *   - When WORKER_URL (env YAHOO_WORKER_URL / WORKER_URL or config/screener-config.json WORKER_URL)
 *     is set, routes ALL Yahoo Finance build calls through the Cloudflare Worker (/yahoo/*)
 *     so CI/GitHub Actions IPs are not rate-limited or blocked.
 *   - Otherwise uses direct Yahoo Finance v8/v7 HTTP endpoints (zero-crumb v8 chart + auto-crumb v7/v10)
 *     combined with yahoo-finance2 fallback so GitHub Actions & local builds stay resilient even
 *     without a Cloudflare Worker.
 *   - Also implements the 20s-cached /quotes batch handler for local server.js testing.
 */

const { formatISTDateTime, getISTComponents } = require('./nseCalendar');

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const YAHOO_HOSTS = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'];
const CRUMB_TTL_MS = 25 * 60 * 1000;

let yfSingleton = null;
let yfUnavailable = false;
async function getYahooFinanceInstance() {
  if (yfUnavailable) return null;
  if (!yfSingleton) {
    try {
      const pkg = await import('yahoo-finance2');
      const YahooFinance = pkg.default;
      yfSingleton = typeof YahooFinance === 'function'
        ? new YahooFinance({ suppressNotices: ['yahooSurvey'] })
        : YahooFinance;
    } catch (err) {
      yfUnavailable = true;
      return null;
    }
  }
  return yfSingleton;
}

const directAuthState = {
  cookie: '',
  crumb: '',
  fetchedAt: 0,
  inflight: null
};

function extractSetCookies(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const single = headers.get('set-cookie');
  if (!single) return [];
  return single.split(/,(?=\s*[^;,\s]+=[^;,\s]+)/);
}

async function refreshDirectYahooAuth(force = false) {
  const now = Date.now();
  if (!force && directAuthState.crumb && directAuthState.cookie && (now - directAuthState.fetchedAt) < CRUMB_TTL_MS) {
    return directAuthState;
  }
  if (directAuthState.inflight) return directAuthState.inflight;

  directAuthState.inflight = (async () => {
    try {
      let cookieStr = '';
      try {
        const r1 = await fetch('https://fc.yahoo.com', {
          headers: { 'User-Agent': BROWSER_UA },
          redirect: 'manual'
        });
        const c1 = extractSetCookies(r1.headers).map(c => c.split(';')[0].trim()).filter(Boolean);
        if (c1.length > 0) cookieStr = c1.join('; ');
      } catch (e) {
        // try secondary seed
      }

      if (!cookieStr) {
        const r1b = await fetch('https://finance.yahoo.com/quote/%5ENSEI', {
          headers: { 'User-Agent': BROWSER_UA },
          redirect: 'follow'
        });
        const c1b = extractSetCookies(r1b.headers).map(c => c.split(';')[0].trim()).filter(Boolean);
        if (c1b.length > 0) cookieStr = c1b.join('; ');
      }

      const r2 = await fetch('https://query1.finance.yahoo.com/v1/test/getcrumb', {
        headers: {
          'User-Agent': BROWSER_UA,
          ...(cookieStr ? { Cookie: cookieStr } : {}),
          origin: 'https://finance.yahoo.com',
          referer: 'https://finance.yahoo.com/quote/%5ENSEI',
          accept: '*/*'
        }
      });

      if (!r2.ok) {
        throw new Error(`Yahoo getcrumb HTTP ${r2.status}`);
      }
      const crumb = (await r2.text()).trim();
      if (!crumb || crumb.includes('<')) {
        throw new Error('Yahoo returned invalid crumb');
      }

      directAuthState.cookie = cookieStr;
      directAuthState.crumb = crumb;
      directAuthState.fetchedAt = Date.now();
      return directAuthState;
    } finally {
      directAuthState.inflight = null;
    }
  })();

  return directAuthState.inflight;
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 20000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { ...options, signal: ctrl.signal });
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      throw new Error(`HTTP ${resp.status} from ${url}: ${text.slice(0, 120)}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Zero-crumb direct Yahoo Finance v8 chart fetcher.
 * Works reliably on GitHub Actions & standard Node 20/24 runners without crumb auth.
 */
async function directHttpChart(symbol, opts = {}) {
  const p1 = opts.period1 instanceof Date
    ? Math.floor(opts.period1.getTime() / 1000)
    : Math.floor(Number(opts.period1 || (Date.now() / 1000 - 500 * 86400)));
  const p2 = opts.period2 instanceof Date
    ? Math.floor(opts.period2.getTime() / 1000)
    : Math.floor(Number(opts.period2 || Date.now() / 1000));
  const interval = opts.interval || '1d';

  let lastErr = null;
  for (const host of YAHOO_HOSTS) {
    const url = `${host}/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=${encodeURIComponent(interval)}&events=history`;
    try {
      const json = await fetchJsonWithTimeout(url, {
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept': 'application/json'
        }
      }, 15000);

      const result = json?.chart?.result?.[0];
      if (!result) {
        const errDesc = json?.chart?.error?.description || 'Empty chart result';
        throw new Error(errDesc);
      }

      const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
      const quoteObj = result.indicators?.quote?.[0] || {};
      const adjObj = result.indicators?.adjclose?.[0] || {};
      const opens = quoteObj.open || [];
      const highs = quoteObj.high || [];
      const lows = quoteObj.low || [];
      const closes = quoteObj.close || [];
      const volumes = quoteObj.volume || [];
      const adjCloses = adjObj.adjclose || [];

      const meta = result.meta || {};
      const metaTimeMs = typeof meta.regularMarketTime === 'number' ? meta.regularMarketTime * 1000 : null;
      const metaDateStr = metaTimeMs ? getISTComponents(new Date(metaTimeMs)).dateStr : null;
      const metaPrice = Number.isFinite(meta.regularMarketPrice) && meta.regularMarketPrice > 0
        ? meta.regularMarketPrice
        : null;

      const quotes = [];
      let sawMetaDate = false;
      for (let i = 0; i < timestamps.length; i++) {
        const ts = timestamps[i];
        if (ts == null) continue;
        const barDate = new Date(ts * 1000);
        const barDateStr = getISTComponents(barDate).dateStr;
        let c = closes[i];
        let o = opens[i];
        let h = highs[i];
        let l = lows[i];
        let v = volumes[i];
        let adj = adjCloses[i];

        if ((c == null || !Number.isFinite(c) || c <= 0) && metaPrice != null && barDateStr === metaDateStr) {
          c = metaPrice;
          o = (o != null && Number.isFinite(o) && o > 0) ? o : c;
          h = (h != null && Number.isFinite(h) && h > 0) ? Math.max(h, c) : (meta.regularMarketDayHigh || c);
          l = (l != null && Number.isFinite(l) && l > 0) ? Math.min(l, c) : (meta.regularMarketDayLow || c);
          v = (v != null && Number.isFinite(v) && v > 0) ? v : (meta.regularMarketVolume || 0);
          adj = c;
        }

        if (c == null || !Number.isFinite(c) || c <= 0) continue;
        if (barDateStr === metaDateStr) sawMetaDate = true;
        quotes.push({
          date: barDate,
          open: o ?? c,
          high: h ?? c,
          low: l ?? c,
          close: c,
          adjclose: (adj != null && Number.isFinite(adj) && adj > 0) ? adj : c,
          volume: v ?? 0
        });
      }

      if (!sawMetaDate && metaDateStr && metaPrice != null && metaTimeMs) {
        quotes.push({
          date: new Date(metaTimeMs),
          open: metaPrice,
          high: meta.regularMarketDayHigh || metaPrice,
          low: meta.regularMarketDayLow || metaPrice,
          close: metaPrice,
          adjclose: metaPrice,
          volume: meta.regularMarketVolume || 0
        });
      }

      return {
        meta,
        quotes
      };
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error(`Direct chart fetch failed for ${symbol}`);
}

async function directHttpAuthedJson(pathBuilder, timeoutMs = 15000) {
  let auth = await refreshDirectYahooAuth(false);
  let lastErr = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    for (const host of YAHOO_HOSTS) {
      const url = `${host}${pathBuilder(auth.crumb)}`;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          const resp = await fetch(url, {
            headers: {
              'User-Agent': BROWSER_UA,
              ...(auth.cookie ? { Cookie: auth.cookie } : {}),
              'Accept': 'application/json'
            },
            signal: ctrl.signal
          });
          if (resp.status === 401 || resp.status === 403) {
            lastErr = new Error(`Yahoo HTTP ${resp.status}`);
            break; // refresh crumb outside host loop
          }
          if (!resp.ok) {
            throw new Error(`Yahoo HTTP ${resp.status}`);
          }
          return await resp.json();
        } finally {
          clearTimeout(timer);
        }
      } catch (err) {
        lastErr = err;
      }
    }
    if (attempt === 0) {
      auth = await refreshDirectYahooAuth(true);
    }
  }
  throw lastErr || new Error('Yahoo authenticated request failed');
}

async function directHttpQuote(symbols) {
  const symList = Array.isArray(symbols) ? symbols : [symbols];
  if (symList.length === 0) return [];
  const data = await directHttpAuthedJson(
    (crumb) => `/v7/finance/quote?symbols=${encodeURIComponent(symList.join(','))}&crumb=${encodeURIComponent(crumb)}`,
    20000
  );
  return Array.isArray(data?.quoteResponse?.result) ? data.quoteResponse.result : [];
}

async function directHttpQuoteSummary(symbol, opts = {}) {
  const modules = Array.isArray(opts.modules) ? opts.modules.join(',') : (opts.modules || 'assetProfile');
  const data = await directHttpAuthedJson(
    (crumb) => `/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=${encodeURIComponent(modules)}&crumb=${encodeURIComponent(crumb)}`,
    15000
  );
  return data?.quoteSummary?.result?.[0] || {};
}

async function directHttpFundamentals(symbol, opts = {}) {
  const p1Date = opts.period1 ? new Date(opts.period1) : new Date('2025-05-01T00:00:00Z');
  const p1 = Math.floor(p1Date.getTime() / 1000);
  const p2 = Math.floor(Date.now() / 1000);
  const types = [
    'quarterlyTotalRevenue',
    'quarterlyOperatingRevenue',
    'quarterlyNetIncome',
    'quarterlyNetIncomeCommonStockholders',
    'quarterlyDilutedEPS',
    'quarterlyBasicEPS',
    'quarterlyOperatingIncome',
    'quarterlyEBITDA'
  ].join(',');
  const data = await directHttpAuthedJson(
    (crumb) => `/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(symbol)}?type=${encodeURIComponent(types)}&period1=${p1}&period2=${p2}&crumb=${encodeURIComponent(crumb)}`,
    15000
  );

  const byDate = new Map();
  const list = data?.timeseries?.result || [];
  for (const item of list) {
    const key = Object.keys(item).find(k => k.startsWith('quarterly'));
    if (!key || !Array.isArray(item[key])) continue;
    for (const pt of item[key]) {
      const dt = pt?.asOfDate;
      const val = pt?.reportedValue?.raw;
      if (!dt || val == null) continue;
      if (!byDate.has(dt)) byDate.set(dt, { date: new Date(dt), currencyCode: pt?.currencyCode || null });
      const shortKey = key.replace(/^quarterly/, '');
      const camelKey = shortKey.charAt(0).toLowerCase() + shortKey.slice(1);
      const entry = byDate.get(dt);
      entry[camelKey] = val;
      if (pt?.currencyCode && !entry.currencyCode) entry.currencyCode = pt.currencyCode;
    }
  }
  return Array.from(byDate.values()).map(row => {
    if (row.totalRevenue == null && row.operatingRevenue != null) row.totalRevenue = row.operatingRevenue;
    if (row.netIncome == null && row.netIncomeCommonStockholders != null) row.netIncome = row.netIncomeCommonStockholders;
    return row;
  }).sort((a, b) => a.date - b.date);
}

function normalizeWorkerUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) return '';
  return s.replace(/\/+$/, '');
}

function resolveWorkerUrl(cfg = {}) {
  return normalizeWorkerUrl(
    process.env.YAHOO_WORKER_URL ||
    process.env.WORKER_URL ||
    cfg.WORKER_URL ||
    ''
  );
}

/**
 * Creates a Yahoo client matching yahoo-finance2 method signatures:
 *   - quote(symbols)
 *   - chart(symbol, { period1, period2, interval })
 *   - quoteSummary(symbol, { modules })
 *   - fundamentalsTimeSeries(symbol, { period1, type, module })
 */
function createYahooClient(workerUrl = '') {
  const baseUrl = normalizeWorkerUrl(workerUrl);

  if (!baseUrl) {
    return {
      mode: 'direct',
      workerUrl: '',
      async quote(symbols) {
        const yf = await getYahooFinanceInstance();
        if (yf) {
          try {
            return await yf.quote(symbols);
          } catch (e) {
            // Fall through to direct authed HTTP quote
          }
        }
        return directHttpQuote(symbols);
      },
      async chart(symbol, opts) {
        // Direct v8 chart requires no crumb and avoids yahoo-finance2 schema/auth failures
        try {
          return await directHttpChart(symbol, opts);
        } catch (directErr) {
          const yf = await getYahooFinanceInstance();
          if (yf) {
            return yf.chart(symbol, opts);
          }
          throw directErr;
        }
      },
      async quoteSummary(symbol, opts) {
        const yf = await getYahooFinanceInstance();
        if (yf) {
          try {
            return await yf.quoteSummary(symbol, opts);
          } catch (e) {
            // Fall through to direct authed HTTP quoteSummary
          }
        }
        return directHttpQuoteSummary(symbol, opts);
      },
      async fundamentalsTimeSeries(symbol, opts) {
        const yf = await getYahooFinanceInstance();
        if (yf) {
          try {
            return await yf.fundamentalsTimeSeries(symbol, opts);
          } catch (e) {
            // Fall through to direct authed HTTP fundamentals
          }
        }
        return directHttpFundamentals(symbol, opts);
      }
    };
  }

  return {
    mode: 'worker',
    workerUrl: baseUrl,

    async quote(symbols) {
      const symList = Array.isArray(symbols) ? symbols : [symbols];
      if (symList.length === 0) return [];
      const data = await fetchJsonWithTimeout(`${baseUrl}/yahoo/quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols: symList })
      }, 25000);
      return Array.isArray(data?.quotes) ? data.quotes : [];
    },

    async chart(symbol, opts = {}) {
      const p1 = opts.period1 instanceof Date
        ? Math.floor(opts.period1.getTime() / 1000)
        : Math.floor(Number(opts.period1 || (Date.now() / 1000 - 500 * 86400)));
      const p2 = opts.period2 instanceof Date
        ? Math.floor(opts.period2.getTime() / 1000)
        : Math.floor(Number(opts.period2 || Date.now() / 1000));
      const interval = opts.interval || '1d';
      const u = `${baseUrl}/yahoo/chart?symbol=${encodeURIComponent(symbol)}&period1=${p1}&period2=${p2}&interval=${encodeURIComponent(interval)}`;
      const data = await fetchJsonWithTimeout(u, {}, 20000);
      return {
        meta: data?.meta || {},
        quotes: Array.isArray(data?.quotes) ? data.quotes : []
      };
    },

    async quoteSummary(symbol, opts = {}) {
      const modules = Array.isArray(opts.modules) ? opts.modules.join(',') : (opts.modules || 'assetProfile');
      const u = `${baseUrl}/yahoo/quoteSummary?symbol=${encodeURIComponent(symbol)}&modules=${encodeURIComponent(modules)}`;
      return fetchJsonWithTimeout(u, {}, 15000);
    },

    async fundamentalsTimeSeries(symbol, opts = {}) {
      const p1Date = opts.period1 ? new Date(opts.period1) : new Date('2025-05-01T00:00:00Z');
      const p1 = Math.floor(p1Date.getTime() / 1000);
      const p2 = Math.floor(Date.now() / 1000);
      const u = `${baseUrl}/yahoo/fundamentals?symbol=${encodeURIComponent(symbol)}&period1=${p1}&period2=${p2}`;
      const data = await fetchJsonWithTimeout(u, {}, 15000);
      return Array.isArray(data?.series) ? data.series : [];
    }
  };
}

// Local server 20s cache mirroring the Cloudflare Worker /quotes contract
const localLiveQuoteCache = new Map();

function formatISTShortTime(dateInput = new Date()) {
  const c = getISTComponents(new Date(dateInput));
  return `${String(c.hours).padStart(2, '0')}:${String(c.minutes).padStart(2, '0')} IST`;
}

async function fetchLiveQuotesCached(symbols, ttlSec = 20, workerUrl = '') {
  const cleanSymbols = Array.from(
    new Set(
      (symbols || [])
        .map(s => String(s || '').trim().toUpperCase())
        .filter(Boolean)
    )
  );
  if (cleanSymbols.length === 0) {
    throw new Error('symbols list is empty');
  }

  const clampedTtl = Math.min(30, Math.max(15, Math.round(Number(ttlSec) || 20)));
  const cacheKey = [...cleanSymbols].sort().join(',');
  const now = Date.now();
  const hit = localLiveQuoteCache.get(cacheKey);
  if (hit && (now - hit.fetchedAt) < clampedTtl * 1000) {
    return { ...hit.payload, cacheHit: true };
  }

  // If external Cloudflare Worker URL is configured, forward directly to it
  const extWorker = normalizeWorkerUrl(workerUrl);
  if (extWorker) {
    const extPayload = await fetchJsonWithTimeout(`${extWorker}/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbols: cleanSymbols })
    }, 20000);
    localLiveQuoteCache.set(cacheKey, { payload: extPayload, fetchedAt: now });
    return extPayload;
  }

  // Direct batched fetch (150 symbols per chunk) with yahoo-finance2 + direct HTTP fallback
  const client = createYahooClient('');
  const chunkSize = 150;
  const rawList = [];
  for (let i = 0; i < cleanSymbols.length; i += chunkSize) {
    const chunk = cleanSymbols.slice(i, i + chunkSize);
    const res = await client.quote(chunk);
    if (Array.isArray(res)) rawList.push(...res);
  }

  const quotesMap = {};
  let latestMs = 0;
  for (const q of rawList) {
    if (!q || !q.symbol || q.regularMarketPrice == null) continue;
    const tMs = q.regularMarketTime
      ? (typeof q.regularMarketTime === 'number' && q.regularMarketTime < 1e12
        ? q.regularMarketTime * 1000
        : new Date(q.regularMarketTime).getTime())
      : 0;
    if (tMs > latestMs) latestMs = tMs;

    quotesMap[q.symbol] = {
      symbol: q.symbol,
      price: Number(Number(q.regularMarketPrice).toFixed(2)),
      chg: q.regularMarketChange != null ? Number(Number(q.regularMarketChange).toFixed(2)) : null,
      chgPct: q.regularMarketChangePercent != null ? Number(Number(q.regularMarketChangePercent).toFixed(2)) : null,
      prevClose: q.regularMarketPreviousClose != null ? Number(Number(q.regularMarketPreviousClose).toFixed(2)) : null,
      high52: q.fiftyTwoWeekHigh != null ? Number(Number(q.fiftyTwoWeekHigh).toFixed(2)) : null,
      low52: q.fiftyTwoWeekLow != null ? Number(Number(q.fiftyTwoWeekLow).toFixed(2)) : null,
      time: tMs ? Math.floor(tMs / 1000) : null,
      marketState: q.marketState || null
    };
  }

  const asOfDate = latestMs > 0 ? new Date(latestMs) : new Date();
  const payload = {
    asOf: asOfDate.toISOString(),
    asOfIST: formatISTShortTime(asOfDate),
    asOfDisplay: formatISTDateTime(asOfDate),
    fetchedAt: new Date().toISOString(),
    cacheTtlSeconds: clampedTtl,
    cacheHit: false,
    count: Object.keys(quotesMap).length,
    quotes: quotesMap
  };

  localLiveQuoteCache.set(cacheKey, { payload, fetchedAt: now });
  if (localLiveQuoteCache.size > 60) {
    const oldest = localLiveQuoteCache.keys().next().value;
    localLiveQuoteCache.delete(oldest);
  }

  return payload;
}

module.exports = {
  normalizeWorkerUrl,
  resolveWorkerUrl,
  createYahooClient,
  fetchLiveQuotesCached
};
