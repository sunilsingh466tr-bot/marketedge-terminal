#!/usr/bin/env node
/**
 * scripts/test-announcements.js
 * Probes the official NSE and official BSE corporate announcement feeds for the last 24 hours.
 * Reports connectivity, HTTP status, rate-limit headers, available fields, and 24h announcement count.
 * Never uses a fallback if a source is blocked or unreachable.
 */

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function formatDDMMYYYY(d) {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = ist.getUTCFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatYYYYMMDD(d) {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = ist.getUTCFullYear();
  return `${yyyy}${mm}${dd}`;
}

function extractRateLimitHeaders(headers) {
  const out = {};
  if (!headers) return out;
  for (const [k, v] of headers.entries()) {
    if (/rate|limit|retry|quota|cf-|akamai|x-cache/i.test(k)) {
      out[k] = v;
    }
  }
  return out;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const started = Date.now();
  try {
    const resp = await fetch(url, { ...options, signal: ctrl.signal });
    const elapsedMs = Date.now() - started;
    clearTimeout(timer);
    return { resp, elapsedMs };
  } catch (err) {
    clearTimeout(timer);
    const elapsedMs = Date.now() - started;
    err.elapsedMs = elapsedMs;
    throw err;
  }
}

async function probeNSE(now) {
  const report = {
    source: 'NSE Official Corporate Announcements API',
    endpoint: 'https://www.nseindia.com/api/corporate-announcements',
    works: false,
    blockedReason: null,
    httpStatus: null,
    elapsedMs: null,
    rateLimitHeaders: {},
    countLast24h: 0,
    totalReturned: 0,
    fieldsAvailable: null,
    rawKeysSample: []
  };

  const fromDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const fromStr = formatDDMMYYYY(fromDate);
  const toStr = formatDDMMYYYY(now);
  const apiUrl = `https://www.nseindia.com/api/corporate-announcements?index=equities&from_date=${fromStr}&to_date=${toStr}`;
  report.endpoint = apiUrl;

  let cookieHeader = '';
  try {
    const home = await fetchWithTimeout('https://www.nseindia.com/', {
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    }, 10000);
    const setCookies = home.resp.headers.getSetCookie ? home.resp.headers.getSetCookie() : [];
    cookieHeader = setCookies.map(c => c.split(';')[0]).join('; ');
  } catch (err) {
    report.blockedReason = `Homepage handshake failed/timed out after ${err.elapsedMs || '?'}ms: ${err.name === 'AbortError' ? 'Timeout (likely Akamai/IP block)' : err.message}`;
    return report;
  }

  try {
    const { resp, elapsedMs } = await fetchWithTimeout(apiUrl, {
      headers: {
        'User-Agent': UA,
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://www.nseindia.com/companies-listing/corporate-filings-announcements',
        ...(cookieHeader ? { 'Cookie': cookieHeader } : {})
      }
    }, 12000);

    report.httpStatus = resp.status;
    report.elapsedMs = elapsedMs;
    report.rateLimitHeaders = extractRateLimitHeaders(resp.headers);

    if (!resp.ok) {
      report.blockedReason = `HTTP ${resp.status} ${resp.statusText}`;
      return report;
    }

    const data = await resp.json();
    if (!Array.isArray(data)) {
      report.blockedReason = `Unexpected non-array JSON payload (${typeof data})`;
      return report;
    }

    report.works = true;
    report.totalReturned = data.length;
    const cutoffMs = now.getTime() - 24 * 60 * 60 * 1000;
    const last24h = data.filter((item) => {
      const t = Date.parse(item.an_dt || item.sort_date || '');
      return Number.isNaN(t) ? true : t >= cutoffMs;
    });
    report.countLast24h = last24h.length;

    const sample = data[0];
    if (sample) {
      report.rawKeysSample = Object.keys(sample);
      report.fieldsAvailable = {
        company: sample.sm_name ?? null,
        symbol: sample.symbol ?? null,
        time: sample.an_dt ?? sample.sort_date ?? null,
        category: sample.desc ?? null,
        subject: sample.attchmntText ?? sample.desc ?? null,
        attachmentLink: sample.attchmntFile ?? null
      };
    }
    return report;
  } catch (err) {
    report.elapsedMs = err.elapsedMs || null;
    report.blockedReason = `API request failed/timed out: ${err.name === 'AbortError' ? 'Timeout (likely blocked from cloud runner)' : err.message}`;
    return report;
  }
}

async function probeBSE(now) {
  const report = {
    source: 'BSE Official Corporate Announcements API',
    endpoint: 'https://api.bseindia.com/BseIndiaAPI/api/AnnSubCategoryGetData/w',
    works: false,
    blockedReason: null,
    httpStatus: null,
    elapsedMs: null,
    rateLimitHeaders: {},
    pagesFetched: 0,
    totalReturned: 0,
    countLast24h: 0,
    fieldsAvailable: null,
    rawKeysSample: [],
    sampleItems: []
  };

  // Query last 2 calendar days in IST so 24h rolling window is always fully covered
  const fromDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const strFrom = formatYYYYMMDD(fromDate);
  const strTo = formatYYYYMMDD(now);
  const cutoffMs = now.getTime() - 24 * 60 * 60 * 1000;
  const allItems = [];
  let totalReported = null;

  try {
    for (let page = 1; page <= 25; page++) {
      const url = `https://api.bseindia.com/BseIndiaAPI/api/AnnSubCategoryGetData/w?pageno=${page}&strCat=-1&strPrevDate=${strFrom}&strScrip=&strSearch=P&strToDate=${strTo}&strType=C&subcategory=-1`;
      if (page === 1) report.endpoint = url;

      const { resp, elapsedMs } = await fetchWithTimeout(url, {
        headers: {
          'User-Agent': UA,
          'Accept': 'application/json, text/plain, */*',
          'Origin': 'https://www.bseindia.com',
          'Referer': 'https://www.bseindia.com/'
        }
      }, 12000);

      if (page === 1) {
        report.httpStatus = resp.status;
        report.elapsedMs = elapsedMs;
        report.rateLimitHeaders = extractRateLimitHeaders(resp.headers);
      }

      if (!resp.ok) {
        if (page === 1) {
          report.blockedReason = `HTTP ${resp.status} ${resp.statusText}`;
          return report;
        }
        break;
      }

      const json = await resp.json();
      const rows = Array.isArray(json?.Table) ? json.Table : [];
      if (page === 1 && json?.Table1?.[0]?.ROWCNT != null) {
        totalReported = Number(json.Table1[0].ROWCNT);
      }
      report.pagesFetched++;
      if (rows.length === 0) break;

      allItems.push(...rows);
      if (totalReported != null && allItems.length >= totalReported) break;
      if (rows.length < 50) break;
      await new Promise(r => setTimeout(r, 150));
    }

    report.works = true;
    report.totalReturned = totalReported ?? allItems.length;
    const within24h = allItems.filter((item) => {
      const rawTime = item.NEWS_DT || item.DT_TM || '';
      const parsed = Date.parse(rawTime.includes('T') ? `${rawTime}+05:30` : rawTime);
      return Number.isNaN(parsed) ? true : parsed >= cutoffMs;
    });
    report.countLast24h = within24h.length;

    const sample = allItems[0];
    if (sample) {
      report.rawKeysSample = Object.keys(sample);
      const attach = sample.ATTACHMENTNAME
        ? `https://www.bseindia.com/xml-data/corpfiling/AttachLive/${sample.ATTACHMENTNAME}`
        : null;
      report.fieldsAvailable = {
        company: sample.SLONGNAME ?? null,
        symbolOrCode: sample.SCRIP_CD ?? null,
        nsurl: sample.NSURL ?? null,
        time: sample.NEWS_DT ?? sample.DT_TM ?? null,
        category: sample.CATEGORYNAME ?? null,
        subCategory: sample.SUBCATNAME ?? null,
        subject: sample.NEWSSUB ?? sample.HEADLINE ?? null,
        attachmentLink: attach
      };
      report.sampleItems = allItems.slice(0, 3).map((x) => ({
        scripCode: x.SCRIP_CD,
        company: x.SLONGNAME,
        time: x.NEWS_DT,
        category: x.CATEGORYNAME,
        subCategory: x.SUBCATNAME,
        subject: x.NEWSSUB,
        attachment: x.ATTACHMENTNAME ? `https://www.bseindia.com/xml-data/corpfiling/AttachLive/${x.ATTACHMENTNAME}` : null
      }));
    }
    return report;
  } catch (err) {
    report.elapsedMs = err.elapsedMs || null;
    report.blockedReason = `BSE request failed/timed out: ${err.name === 'AbortError' ? 'Timeout' : err.message}`;
    return report;
  }
}

async function main() {
  const now = new Date();
  console.log(`=== Official NSE & BSE Corporate Announcements Probe (${now.toISOString()}) ===`);

  const [nse, bse] = await Promise.all([probeNSE(now), probeBSE(now)]);
  console.log('\n--- NSE OFFICIAL FEED ---');
  console.log(JSON.stringify(nse, null, 2));

  console.log('\n--- BSE OFFICIAL FEED ---');
  console.log(JSON.stringify(bse, null, 2));

  console.log('\n--- SUMMARY ---');
  console.log(`NSE: ${nse.works ? `WORKS (HTTP ${nse.httpStatus}, ${nse.countLast24h} in last 24h)` : `BLOCKED / FAILED (${nse.blockedReason})`}`);
  console.log(`BSE: ${bse.works ? `WORKS (HTTP ${bse.httpStatus}, ${bse.countLast24h} in last 24h, ${bse.totalReturned} across 24h date window)` : `BLOCKED / FAILED (${bse.blockedReason})`}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Probe failed:', err);
    process.exit(1);
  });
}

module.exports = { probeNSE, probeBSE };
