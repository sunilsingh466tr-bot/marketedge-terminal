/**
 * lib/announcements.js
 * Fetches official NSE corporate announcements, filters to our screened NSE universe,
 * drops routine boilerplate filings, and classifies each announcement strictly from
 * config/announcement-rules.json without inventing summaries or figures.
 */

const fs = require('fs');
const path = require('path');
const { getISTComponents, formatISTDateTime } = require('./nseCalendar');

const RULES_FILE = path.join(__dirname, '..', 'config', 'announcement-rules.json');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const VALID_SENTIMENTS = new Set(['Good', 'Bad', 'Red flag', 'Neutral']);
const VALID_TYPES = new Set([
  'Order or Contract',
  'Acquisition or Deal',
  'Fund raising',
  'Results or Board meeting',
  'Management or Auditor change',
  'Rating',
  'Regulatory or Legal',
  'Corporate action',
  'Expansion',
  'Other'
]);

function loadAnnouncementRules(rulesPath = RULES_FILE) {
  const raw = JSON.parse(fs.readFileSync(rulesPath, 'utf-8'));
  const dropCategorySet = new Set((raw.dropCategories || []).map(c => String(c).trim().toLowerCase()));
  const dropRegexes = (raw.dropPatterns || []).map(p => new RegExp(p, 'i'));
  const typeRules = (raw.typeRules || []).map(r => ({
    type: r.type,
    categories: new Set((r.categories || []).map(c => String(c).trim().toLowerCase())),
    regexes: (r.patterns || []).map(p => new RegExp(p, 'i'))
  }));
  const sentimentRules = [...(raw.sentimentRules || [])]
    .sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))
    .map(r => ({
      sentiment: r.sentiment,
      regexes: (r.patterns || []).map(p => new RegExp(p, 'i'))
    }));
  return { raw, dropCategorySet, dropRegexes, typeRules, sentimentRules };
}

function formatNseDate(dateObj) {
  const ist = new Date(dateObj.getTime() + IST_OFFSET_MS);
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = ist.getUTCFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function parseNseAnnouncementDate(rawTime, sortDate) {
  // sort_date format from NSE is typically "2026-12-13 22:12:34"
  if (sortDate && /^\d{4}-\d{2}-\d{2}/.test(String(sortDate))) {
    const clean = String(sortDate).trim();
    const dateIso = clean.slice(0, 10);
    const iso = clean.includes(' ') ? `${clean.replace(' ', 'T')}+05:30` : `${dateIso}T00:00:00+05:30`;
    return { dateIso, timestampIso: iso };
  }
  const s = String(rawTime || '').trim();
  const m = /^(\d{2})-([A-Za-z]{3})-(\d{4})(?:\s+(\d{2}:\d{2}:\d{2}))?/.exec(s);
  if (m) {
    const months = {
      Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
      Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12'
    };
    const mm = months[m[2]] || '01';
    const dateIso = `${m[3]}-${mm}-${m[1]}`;
    const timePart = m[4] || '00:00:00';
    return { dateIso, timestampIso: `${dateIso}T${timePart}+05:30` };
  }
  return { dateIso: null, timestampIso: null };
}

function isRoutineAnnouncement(category, subject, compiledRules) {
  const catLower = String(category || '').trim().toLowerCase();
  const combined = `${category || ''} ${subject || ''}`;
  if (catLower && compiledRules.dropCategorySet.has(catLower)) {
    return true;
  }
  return compiledRules.dropRegexes.some(rx => rx.test(combined));
}

function classifyAnnouncement(category, subject, compiledRules) {
  const catLower = String(category || '').trim().toLowerCase();
  const combined = `${category || ''} ${subject || ''}`;

  let type = 'Other';
  for (const rule of compiledRules.typeRules) {
    if (catLower && rule.categories.has(catLower)) {
      type = rule.type;
      break;
    }
    if (rule.regexes.some(rx => rx.test(combined))) {
      type = rule.type;
      break;
    }
  }

  let sentiment = 'Neutral';
  for (const rule of compiledRules.sentimentRules) {
    if (rule.regexes.some(rx => rx.test(combined))) {
      sentiment = rule.sentiment;
      break;
    }
  }

  return {
    type: VALID_TYPES.has(type) ? type : 'Other',
    sentiment: VALID_SENTIMENTS.has(sentiment) ? sentiment : 'Neutral'
  };
}

/**
 * Transforms raw NSE announcement records into universe-filtered, deduplicated,
 * rule-classified announcements. Never alters or summarizes exchange subject text.
 */
function processNseAnnouncements(rawItems, universeStocks, { rules = null, now = new Date(), sessionDate = null } = {}) {
  const compiled = rules || loadAnnouncementRules();
  const universeBySymbol = new Map();
  for (const s of (universeStocks || [])) {
    if (s && s.symbol) universeBySymbol.set(String(s.symbol).trim().toUpperCase(), s);
  }

  const todayIST = getISTComponents(now).dateStr;
  const seen = new Set();
  let matchedUniverseCount = 0;
  let droppedRoutineCount = 0;
  const items = [];

  for (const raw of (rawItems || [])) {
    const symbol = String(raw?.symbol || '').trim().toUpperCase();
    if (!symbol || !universeBySymbol.has(symbol)) continue;
    matchedUniverseCount++;

    const category = String(raw.desc || '').trim();
    const subject = String(raw.attchmntText || raw.desc || '').trim();
    if (!subject) continue;

    if (isRoutineAnnouncement(category, subject, compiled)) {
      droppedRoutineCount++;
      continue;
    }

    const dedupeKey = raw.seq_id
      ? String(raw.seq_id)
      : `${symbol}|${raw.an_dt || raw.sort_date || ''}|${subject.slice(0, 80)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const stock = universeBySymbol.get(symbol);
    const { type, sentiment } = classifyAnnouncement(category, subject, compiled);
    const { dateIso, timestampIso } = parseNseAnnouncementDate(raw.an_dt, raw.sort_date);
    const filingUrl = raw.attchmntFile && /^https?:\/\//i.test(String(raw.attchmntFile).trim())
      ? String(raw.attchmntFile).trim()
      : null;

    items.push({
      id: dedupeKey,
      symbol,
      company: String(raw.sm_name || stock.name || symbol).trim(),
      cap: stock.cap || 'Equity',
      sector: stock.sector || 'Unclassified',
      time: String(raw.an_dt || raw.exchdisstime || raw.sort_date || '').trim(),
      dateIso,
      timestampIso,
      exchangeCategory: category || 'Announcement',
      subject,
      filingUrl,
      sentiment,
      type
    });
  }

  // Sort newest first by timestampIso
  items.sort((a, b) => String(b.timestampIso || '').localeCompare(String(a.timestampIso || '')));

  // Symbols with a material announcement on todayIST or latest completed sessionDate
  const activeDates = new Set([todayIST, sessionDate].filter(Boolean));
  const symbolsWithAnnouncementToday = Array.from(new Set(
    items.filter(it => it.dateIso && activeDates.has(it.dateIso)).map(it => it.symbol)
  ));

  const priorityRank = { 'Red flag': 0, Good: 1, Bad: 2, Neutral: 3 };
  const top8 = [...items]
    .sort((a, b) => {
      const pa = priorityRank[a.sentiment] ?? 3;
      const pb = priorityRank[b.sentiment] ?? 3;
      if (pa !== pb) return pa - pb;
      return String(b.timestampIso || '').localeCompare(String(a.timestampIso || ''));
    })
    .slice(0, 8);

  const sentimentCounts = { Good: 0, Bad: 0, 'Red flag': 0, Neutral: 0 };
  for (const it of items) {
    if (sentimentCounts[it.sentiment] != null) sentimentCounts[it.sentiment]++;
  }

  return {
    asOf: now.toISOString(),
    asOfDisplay: formatISTDateTime(now),
    source: 'NSE Official Corporate Announcements API (nseindia.com)',
    note: 'Sentiment and type labels are automatically assigned from exchange subject text using rules in config/announcement-rules.json and should be verified against the original filing.',
    totalRawFetched: Array.isArray(rawItems) ? rawItems.length : 0,
    matchedUniverseCount,
    droppedRoutineCount,
    totalCount: items.length,
    sentimentCounts,
    symbolsWithAnnouncementToday,
    topItems: top8,
    items
  };
}

/**
 * Live fetch from official NSE Corporate Announcements API (last 3 calendar days so
 * both the latest trading session and weekend/today announcements are covered).
 */
async function fetchOfficialNseAnnouncements(universeStocks, { now = new Date(), sessionDate = null, lookbackDays = 3 } = {}) {
  const fromDate = new Date(now.getTime() - lookbackDays * 24 * 60 * 60 * 1000);
  const fromStr = formatNseDate(fromDate);
  const toStr = formatNseDate(now);
  const url = `https://www.nseindia.com/api/corporate-announcements?index=equities&from_date=${fromStr}&to_date=${toStr}`;

  let cookieHeader = '';
  try {
    const homeCtrl = new AbortController();
    const t1 = setTimeout(() => homeCtrl.abort(), 10000);
    const homeResp = await fetch('https://www.nseindia.com/', {
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      signal: homeCtrl.signal
    });
    clearTimeout(t1);
    const setCookies = homeResp.headers.getSetCookie ? homeResp.headers.getSetCookie() : [];
    cookieHeader = setCookies.map(c => c.split(';')[0]).join('; ');
  } catch (err) {
    console.warn(`NSE announcements cookie handshake failed: ${err.message}`);
  }

  try {
    const ctrl = new AbortController();
    const t2 = setTimeout(() => ctrl.abort(), 15000);
    const resp = await fetch(url, {
      headers: {
        'User-Agent': UA,
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://www.nseindia.com/companies-listing/corporate-filings-announcements',
        ...(cookieHeader ? { 'Cookie': cookieHeader } : {})
      },
      signal: ctrl.signal
    });
    clearTimeout(t2);

    if (!resp.ok) {
      throw new Error(`NSE announcements HTTP ${resp.status} ${resp.statusText}`);
    }
    const rawItems = await resp.json();
    if (!Array.isArray(rawItems)) {
      throw new Error('NSE announcements returned non-array payload');
    }

    const processed = processNseAnnouncements(rawItems, universeStocks, { now, sessionDate });
    return {
      ...processed,
      available: true,
      windowFrom: fromStr,
      windowTo: toStr
    };
  } catch (err) {
    console.warn(`Official NSE announcements fetch unavailable (${err.message}).`);
    return {
      available: false,
      error: err.message,
      asOf: now.toISOString(),
      asOfDisplay: formatISTDateTime(now),
      source: 'NSE Official Corporate Announcements API (nseindia.com)',
      note: 'Sentiment and type labels are automatically assigned from exchange subject text using rules in config/announcement-rules.json and should be verified against the original filing.',
      totalRawFetched: 0,
      matchedUniverseCount: 0,
      droppedRoutineCount: 0,
      totalCount: 0,
      sentimentCounts: { Good: 0, Bad: 0, 'Red flag': 0, Neutral: 0 },
      symbolsWithAnnouncementToday: [],
      topItems: [],
      items: []
    };
  }
}

module.exports = {
  RULES_FILE,
  loadAnnouncementRules,
  isRoutineAnnouncement,
  classifyAnnouncement,
  processNseAnnouncements,
  fetchOfficialNseAnnouncements
};
