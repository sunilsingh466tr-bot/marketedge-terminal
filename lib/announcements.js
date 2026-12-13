/**
 * lib/announcements.js
 * Fetches official NSE corporate announcements, maintains a rolling 30-day raw filing store
 * deduplicated by exchange filing ID (never overwriting older items), re-classifies all stored
 * items from raw text on every run using config/announcement-rules.json, and strips exchange
 * boilerplate before word-boundary matching.
 */

const fs = require('fs');
const path = require('path');
const { getISTComponents, formatISTDateTime } = require('./nseCalendar');

const RULES_FILE = path.join(__dirname, '..', 'config', 'announcement-rules.json');
const DEFAULT_STORE_FILE = path.join(__dirname, '..', 'data', 'announcements_store.json');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const VALID_SENTIMENTS = new Set(['Good', 'Bad', 'Red flag', 'Neutral']);
const SENTIMENT_SORT_RANK = { 'Red flag': 0, Bad: 1, Good: 2, Neutral: 3 };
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

function writeJsonAtomic(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(obj), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function loadAnnouncementRules(rulesPath = RULES_FILE) {
  const raw = JSON.parse(fs.readFileSync(rulesPath, 'utf-8'));
  const boilerplateRegexes = (raw.boilerplatePatterns || []).map(p => new RegExp(p, 'gi'));
  const dropCategorySet = new Set((raw.dropCategories || []).map(c => String(c).trim().toLowerCase()));
  const dropRegexes = (raw.dropPatterns || []).map(p => new RegExp(p, 'i'));
  const provisionalRegexes = (raw.provisionalPatterns || []).map(p => new RegExp(p, 'i'));
  const upcomingBoardMeetingRegexes = (raw.upcomingBoardMeetingPatterns || []).map(p => new RegExp(p, 'i'));
  const independentDirectorResignationRegexes = (raw.independentDirectorResignationPatterns || []).map(p => new RegExp(p, 'i'));
  const directorResignationRegexes = (raw.directorResignationPatterns || []).map(p => new RegExp(p, 'i'));

  const typeRules = (raw.typeRules || []).map(r => ({
    type: r.type,
    categories: new Set((r.categories || []).map(c => String(c).trim().toLowerCase())),
    regexes: (r.patterns || []).map(p => new RegExp(p, 'i'))
  }));

  const sentimentRules = [...(raw.sentimentRules || [])]
    .sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))
    .map(r => ({
      sentiment: r.sentiment,
      regexes: (r.patterns || []).map(p => ({ pattern: p, rx: new RegExp(p, 'i') }))
    }));

  return {
    raw,
    boilerplateRegexes,
    dropCategorySet,
    dropRegexes,
    provisionalRegexes,
    upcomingBoardMeetingRegexes,
    independentDirectorResignationRegexes,
    directorResignationRegexes,
    typeRules,
    sentimentRules
  };
}

function formatNseDate(dateObj) {
  const ist = new Date(dateObj.getTime() + IST_OFFSET_MS);
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = ist.getUTCFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function parseNseAnnouncementDate(rawTime, sortDate) {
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

function stripExchangeBoilerplate(text, compiledRules) {
  let out = String(text || '');
  for (const rx of (compiledRules?.boilerplateRegexes || [])) {
    out = out.replace(rx, ' ');
  }
  return out.replace(/\s+/g, ' ').trim();
}

function extractMeetingDate(text) {
  const s = String(text || '');
  // Look near "to be held on" / "scheduled on" / "held on" first, else any explicit date in text
  const scoped = /(?:to\s+be\s+held\s+on|scheduled\s+(?:to\s+be\s+held\s+)?on|meeting\s+on)\s+[^.;]{0,60}/i.exec(s);
  const target = scoped ? scoped[0] : s;

  const patterns = [
    /\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?),?\s+\d{4})\b/i,
    /\b((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})\b/i,
    /\b(\d{1,2}[-/.]\d{1,2}[-/.]\d{4})\b/,
    /\b(\d{1,2}-[A-Za-z]{3}-\d{4})\b/
  ];

  for (const rx of patterns) {
    const m = rx.exec(target);
    if (m) return m[1].replace(/\s+/g, ' ').trim();
  }
  return null;
}

function extractOrderValue(text) {
  const s = String(text || '');
  const rx = /\b((?:Rs\.?|INR|₹|USD|US\$|\$|EUR|€)\s?\d[\d,]*(?:\.\d+)?\s*(?:crores?|cr\.?|lakhs?|million|mn|billion|bn)?)\b/i;
  const m = rx.exec(s);
  if (!m) return null;
  const val = m[1].replace(/\s+/g, ' ').trim();
  // Avoid matching tiny face-value amounts like "Rs 10" or "Rs. 2" without scale unit unless >= 1,000
  if (!/(crore|cr\b|lakh|million|mn\b|billion|bn\b|\d,\d{3})/i.test(val)) return null;
  return val;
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
  const catRaw = String(category || '').trim();
  const catLower = catRaw.toLowerCase();
  const cleanSubject = stripExchangeBoilerplate(subject, compiledRules);
  const combinedClean = `${catRaw} ${cleanSubject}`.trim();

  // 1. Determine Type
  let type = 'Other';
  for (const rule of compiledRules.typeRules) {
    if (catLower && rule.categories.has(catLower)) {
      type = rule.type;
      break;
    }
    if (rule.regexes.some(rx => rx.test(combinedClean))) {
      type = rule.type;
      break;
    }
  }

  // 2. Check Intimation vs Outcome (board meeting to be held / to consider -> Neutral + Upcoming)
  const isOutcome = /\boutcome\s+of\s+(?:the\s+)?board\s+meeting\b/i.test(combinedClean) ||
    /\bboard\s+(?:of\s+directors\s+)?(?:has\s+)?approved\b/i.test(cleanSubject);
  const isUpcomingBoardMeeting = !isOutcome && (
    catLower === 'board meeting intimation' ||
    (compiledRules.upcomingBoardMeetingRegexes || []).some(rx => rx.test(combinedClean))
  );

  let sentiment = 'Neutral';
  let matchedKeyword = null;
  const notes = [];
  let meetingDate = null;
  let orderValue = null;

  if (isUpcomingBoardMeeting) {
    sentiment = 'Neutral';
    type = 'Results or Board meeting';
    meetingDate = extractMeetingDate(subject);
    notes.push(meetingDate ? `Upcoming · ${meetingDate}` : 'Upcoming');
  } else {
    // 3. Evaluate Sentiment Rules (Red flag -> Bad -> Good -> Neutral) on boilerplate-stripped text
    for (const rule of compiledRules.sentimentRules) {
      let hit = null;
      for (const entry of rule.regexes) {
        const m = entry.rx.exec(combinedClean);
        if (m) {
          hit = m[0];
          break;
        }
      }
      if (hit) {
        sentiment = rule.sentiment;
        matchedKeyword = hit;
        break;
      }
    }

    // 4. Independent director resignation alone -> Neutral with "Read the stated reasons"
    const isIndDirResign = (compiledRules.independentDirectorResignationRegexes || [])
      .some(rx => rx.test(combinedClean));
    if (sentiment === 'Neutral' && isIndDirResign) {
      notes.push('Read the stated reasons');
    }

    // 5. Provisional / LOI note
    const isProvisional = (compiledRules.provisionalRegexes || []).some(rx => rx.test(combinedClean));
    if (isProvisional) {
      notes.push('Provisional');
    }

    // 6. Order value (only if explicitly present in text on Good Order/Contract)
    if (sentiment === 'Good' && type === 'Order or Contract') {
      orderValue = extractOrderValue(subject);
      if (orderValue) {
        notes.push(`Value: ${orderValue}`);
      }
    }
  }

  const isDirectorResignation = (compiledRules.directorResignationRegexes || [])
    .some(rx => rx.test(combinedClean));

  const statusNote = notes.length > 0 ? notes[0] : null;

  return {
    type: VALID_TYPES.has(type) ? type : 'Other',
    sentiment: VALID_SENTIMENTS.has(sentiment) ? sentiment : 'Neutral',
    statusNote,
    notes,
    meetingDate,
    orderValue,
    matchedKeyword,
    isDirectorResignation
  };
}

function getRawFilingId(raw) {
  if (raw && raw.seq_id != null && String(raw.seq_id).trim() !== '') {
    return String(raw.seq_id).trim();
  }
  const sym = String(raw?.symbol || '').trim().toUpperCase();
  const dt = String(raw?.sort_date || raw?.an_dt || '').trim();
  const sub = String(raw?.attchmntText || raw?.desc || '').trim().slice(0, 100);
  return `${sym}|${dt}|${sub}`;
}

function sortAnnouncements(items) {
  return [...items].sort((a, b) => {
    const pa = SENTIMENT_SORT_RANK[a.sentiment] ?? 3;
    const pb = SENTIMENT_SORT_RANK[b.sentiment] ?? 3;
    if (pa !== pb) return pa - pb;
    return String(b.timestampIso || '').localeCompare(String(a.timestampIso || ''));
  });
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

    const dedupeKey = getRawFilingId(raw);
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const stock = universeBySymbol.get(symbol);
    const cls = classifyAnnouncement(category, subject, compiled);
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
      sentiment: cls.sentiment,
      type: cls.type,
      ...(cls.statusNote ? { statusNote: cls.statusNote } : {}),
      ...(cls.notes.length ? { notes: cls.notes } : {}),
      ...(cls.meetingDate ? { meetingDate: cls.meetingDate } : {}),
      ...(cls.orderValue ? { orderValue: cls.orderValue } : {}),
      ...(cls.matchedKeyword ? { matchedKeyword: cls.matchedKeyword } : {}),
      _isDirectorResignation: cls.isDirectorResignation
    });
  }

  // Cross-filing Red flag rule: two or more distinct directors resigning on one day for the same company
  const dirResignBySymDay = new Map();
  for (const item of items) {
    if (!item._isDirectorResignation || !item.dateIso) continue;
    const key = `${item.symbol}|${item.dateIso}`;
    if (!dirResignBySymDay.has(key)) dirResignBySymDay.set(key, []);
    dirResignBySymDay.get(key).push(item);
  }
  for (const group of dirResignBySymDay.values()) {
    // Only count distinct named directors (ignore generic NSE wrapper "Resignation of Director/KMP/SMP" and duplicate filings of the same person)
    const distinctNamedPersons = new Set();
    for (const it of group) {
      const nameMatch = /\bresignation\s+of\s+(?:mr\.?|ms\.?|mrs\.?|dr\.?|shri|smt\.?)\s*([a-z]+(?:\s+[a-z]+){1,3})/i.exec(it.subject);
      if (nameMatch) {
        distinctNamedPersons.add(nameMatch[1].toLowerCase().replace(/\s+/g, ' ').trim());
      }
    }
    if (distinctNamedPersons.size >= 2) {
      for (const item of group) {
        if (item.sentiment !== 'Red flag') {
          item.sentiment = 'Red flag';
          item.matchedKeyword = '2+ directors resigned on same day';
          item.notes = (item.notes || []).filter(n => n !== 'Read the stated reasons');
          item.statusNote = item.notes[0] || undefined;
          if (!item.notes.length) delete item.notes;
          if (!item.statusNote) delete item.statusNote;
        }
      }
    }
  }

  for (const item of items) {
    delete item._isDirectorResignation;
  }

  // Sort strictly: Red flag -> Bad -> Good -> Neutral, then newest first
  const sortedItems = sortAnnouncements(items);
  const top8 = sortedItems.slice(0, 8);

  // Latest filing timestamp across all kept items
  const newestByTime = [...sortedItems]
    .filter(it => it.timestampIso)
    .sort((a, b) => String(b.timestampIso).localeCompare(String(a.timestampIso)))[0] || null;
  const latestFilingAt = newestByTime?.timestampIso || null;
  const latestFilingDisplay = latestFilingAt ? formatISTDateTime(latestFilingAt) : (newestByTime?.time || null);

  // Symbols with a material announcement on todayIST or latest completed sessionDate
  const activeDates = new Set([todayIST, sessionDate].filter(Boolean));
  const symbolsWithAnnouncementToday = Array.from(new Set(
    sortedItems.filter(it => it.dateIso && activeDates.has(it.dateIso)).map(it => it.symbol)
  ));

  const sentimentCounts = { Good: 0, Bad: 0, 'Red flag': 0, Neutral: 0 };
  for (const it of sortedItems) {
    if (sentimentCounts[it.sentiment] != null) sentimentCounts[it.sentiment]++;
  }

  return {
    asOf: now.toISOString(),
    asOfDisplay: formatISTDateTime(now),
    lastCheckedAt: now.toISOString(),
    lastCheckedDisplay: formatISTDateTime(now),
    lastUpdatedAt: now.toISOString(),
    lastUpdatedDisplay: formatISTDateTime(now),
    latestFilingAt,
    latestFilingDisplay,
    status: 'ok',
    unavailableBanner: null,
    source: 'NSE Official Corporate Announcements API (nseindia.com)',
    note: 'Sentiment and type labels are automatically assigned from exchange subject text using rules in config/announcement-rules.json and should be verified against the original filing.',
    totalRawFetched: Array.isArray(rawItems) ? rawItems.length : 0,
    matchedUniverseCount,
    droppedRoutineCount,
    totalCount: sortedItems.length,
    sentimentCounts,
    symbolsWithAnnouncementToday,
    topItems: top8,
    items: sortedItems
  };
}

/**
 * Low-level fetcher for official NSE Corporate Announcements API for a date range.
 */
async function fetchRawNseAnnouncementsRange(fromDate, toDate) {
  const fromStr = formatNseDate(fromDate);
  const toStr = formatNseDate(toDate);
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
    const cookies = typeof homeResp.headers.getSetCookie === 'function'
      ? homeResp.headers.getSetCookie()
      : [];
    cookieHeader = cookies.map(c => c.split(';')[0]).filter(Boolean).join('; ');
  } catch (err) {
    // Proceed even if homepage cookie warm-up fails
  }

  const apiCtrl = new AbortController();
  const t2 = setTimeout(() => apiCtrl.abort(), 18000);
  const resp = await fetch(url, {
    headers: {
      'User-Agent': UA,
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'en-US,en;q=0.9',
      'Referer': 'https://www.nseindia.com/companies-listing/corporate-filings-announcements',
      ...(cookieHeader ? { Cookie: cookieHeader } : {})
    },
    signal: apiCtrl.signal
  });
  clearTimeout(t2);

  if (!resp.ok) {
    throw new Error(`NSE announcements API returned HTTP ${resp.status}`);
  }

  const rawItems = await resp.json();
  if (!Array.isArray(rawItems)) {
    throw new Error('NSE announcements API returned non-array payload');
  }
  return rawItems;
}

function loadAnnouncementsStore(storePath = DEFAULT_STORE_FILE) {
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf-8'));
      if (parsed && typeof parsed === 'object' && parsed.rawById && typeof parsed.rawById === 'object') {
        return parsed;
      }
    }
  } catch (err) {
    console.warn(`Warning reading ${storePath}, initializing fresh announcements store: ${err.message}`);
  }
  return {
    version: 1,
    lastSuccessfulFetchAt: null,
    lastCheckedAt: null,
    lastFetchStatus: 'never',
    lastFetchError: null,
    rawById: {}
  };
}

function saveAnnouncementsStore(store, storePath = DEFAULT_STORE_FILE) {
  writeJsonAtomic(storePath, store);
}

/**
 * Rolling 30-day store sync:
 *  - Fetches since lastSuccessfulFetchAt (always at least 72h, or forceLookbackDays).
 *  - Merges new raw filings by exchange filing ID without overwriting older items.
 *  - Prunes entries older than retentionDays (default 30 days).
 *  - Re-classifies ALL stored raw filings from raw text on every run.
 *  - On NSE fetch failure, preserves stored announcements and sets unavailableBanner.
 */
async function syncAnnouncementsStore(universeStocks, {
  storePath = DEFAULT_STORE_FILE,
  rulesPath = RULES_FILE,
  now = new Date(),
  sessionDate = null,
  minLookbackHours = 72,
  maxLookbackDays = 10,
  forceLookbackDays = null,
  retentionDays = 30,
  fetchRawFn = fetchRawNseAnnouncementsRange
} = {}) {
  const store = loadAnnouncementsStore(storePath);
  const rules = loadAnnouncementRules(rulesPath);
  const nowMs = now.getTime();

  // Compute fetch window: since last successful run (minus 6h overlap), at least 72h
  let lookbackMs = minLookbackHours * 60 * 60 * 1000;
  if (forceLookbackDays != null && Number.isFinite(Number(forceLookbackDays))) {
    lookbackMs = Math.max(lookbackMs, Number(forceLookbackDays) * DAY_MS);
  } else if (store.lastSuccessfulFetchAt) {
    const lastMs = Date.parse(store.lastSuccessfulFetchAt);
    if (Number.isFinite(lastMs) && lastMs < nowMs) {
      const sinceLast = (nowMs - lastMs) + 6 * 60 * 60 * 1000;
      lookbackMs = Math.max(lookbackMs, Math.min(sinceLast, maxLookbackDays * DAY_MS));
    }
  }
  const fromDate = new Date(nowMs - lookbackMs);

  let fetchOk = false;
  let fetchError = null;
  let newAddedCount = 0;
  let rawFetchedCount = 0;

  try {
    const rawItems = await fetchRawFn(fromDate, now);
    rawFetchedCount = rawItems.length;
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue;
      const id = getRawFilingId(raw);
      // Never overwrite older stored items
      if (!Object.prototype.hasOwnProperty.call(store.rawById, id)) {
        store.rawById[id] = {
          seq_id: raw.seq_id ?? null,
          symbol: raw.symbol ?? '',
          sm_name: raw.sm_name ?? '',
          desc: raw.desc ?? '',
          attchmntText: raw.attchmntText ?? '',
          attchmntFile: raw.attchmntFile ?? '',
          an_dt: raw.an_dt ?? '',
          exchdisstime: raw.exchdisstime ?? '',
          sort_date: raw.sort_date ?? ''
        };
        newAddedCount++;
      }
    }
    fetchOk = true;
    store.lastSuccessfulFetchAt = now.toISOString();
    store.lastFetchStatus = 'ok';
    store.lastFetchError = null;
  } catch (err) {
    fetchOk = false;
    fetchError = err?.message || String(err);
    store.lastFetchStatus = 'failed';
    store.lastFetchError = fetchError;
  }

  store.lastCheckedAt = now.toISOString();

  // Prune raw entries older than retentionDays (30 days)
  const cutoffIso = new Date(nowMs - retentionDays * DAY_MS).toISOString().slice(0, 10);
  let prunedCount = 0;
  for (const [id, raw] of Object.entries(store.rawById)) {
    const { dateIso } = parseNseAnnouncementDate(raw.an_dt, raw.sort_date);
    if (dateIso && dateIso < cutoffIso) {
      delete store.rawById[id];
      prunedCount++;
    }
  }

  saveAnnouncementsStore(store, storePath);

  // Re-classify ALL stored raw filings from raw text so rule updates apply retroactively
  const allRaw = Object.values(store.rawById);
  const processed = processNseAnnouncements(allRaw, universeStocks, { rules, now, sessionDate });

  const lastUpdatedAt = store.lastSuccessfulFetchAt || now.toISOString();
  const lastUpdatedDisplay = store.lastSuccessfulFetchAt
    ? formatISTDateTime(store.lastSuccessfulFetchAt)
    : 'never';

  const resultPayload = {
    ...processed,
    asOf: lastUpdatedAt,
    asOfDisplay: lastUpdatedDisplay,
    lastCheckedAt: store.lastCheckedAt,
    lastCheckedDisplay: formatISTDateTime(store.lastCheckedAt),
    lastUpdatedAt,
    lastUpdatedDisplay,
    status: fetchOk ? 'ok' : 'failed',
    error: fetchError,
    unavailableBanner: fetchOk
      ? null
      : `Announcements unavailable, last updated ${lastUpdatedDisplay}`,
    storeCount: allRaw.length,
    rawFetchedThisRun: rawFetchedCount,
    newAddedThisRun: newAddedCount,
    prunedOlderThan30d: prunedCount
  };

  return {
    ok: fetchOk,
    error: fetchError,
    newAddedCount,
    rawFetchedCount,
    prunedCount,
    storeCount: allRaw.length,
    announcements: resultPayload
  };
}

/**
 * Convenience wrapper used by lib/marketService.js during full EOD builds.
 * Uses the rolling 30-day store and never throws on transient NSE network failures.
 */
async function fetchOfficialNseAnnouncements(universeStocks, { now = new Date(), sessionDate = null, lookbackDays = null } = {}) {
  const res = await syncAnnouncementsStore(universeStocks, {
    now,
    sessionDate,
    forceLookbackDays: lookbackDays
  });
  if (!res.ok) {
    console.warn(`Official NSE announcements fetch failed (${res.error}); preserving ${res.storeCount} stored filings.`);
  }
  return res.announcements;
}

module.exports = {
  RULES_FILE,
  DEFAULT_STORE_FILE,
  VALID_SENTIMENTS,
  VALID_TYPES,
  SENTIMENT_SORT_RANK,
  loadAnnouncementRules,
  formatNseDate,
  parseNseAnnouncementDate,
  stripExchangeBoilerplate,
  extractMeetingDate,
  extractOrderValue,
  isRoutineAnnouncement,
  classifyAnnouncement,
  getRawFilingId,
  sortAnnouncements,
  processNseAnnouncements,
  fetchRawNseAnnouncementsRange,
  loadAnnouncementsStore,
  saveAnnouncementsStore,
  syncAnnouncementsStore,
  fetchOfficialNseAnnouncements
};
