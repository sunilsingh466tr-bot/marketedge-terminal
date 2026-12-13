/**
 * lib/staticSync.js
 * Shared writer that builds and atomically persists:
 *   - web/data/market.json
 *   - web/data/stocks/<SYMBOL>.json
 *   - web/data/history/<SYMBOL>.json
 * Used by both scripts/build-static-data.js (CI/CLI) and server.js (auto EOD sync).
 */

const fs = require('fs');
const path = require('path');
const { getMarketData } = require('./marketService');
const { getLatestCompletedSessionDate } = require('./nseCalendar');

const WEB_DATA_DIR = path.join(__dirname, '..', 'web', 'data');
const WEB_STOCKS_DIR = path.join(WEB_DATA_DIR, 'stocks');
const WEB_HISTORY_DIR = path.join(WEB_DATA_DIR, 'history');
const MARKET_OUT_FILE = path.join(WEB_DATA_DIR, 'market.json');
const PULSE_OUT_FILE = path.join(WEB_DATA_DIR, 'pulse.json');
const SCREENER_OUT_FILE = path.join(WEB_DATA_DIR, 'screener.json');
const RESULTS_OUT_FILE = path.join(WEB_DATA_DIR, 'results.json');
const ANNOUNCEMENTS_OUT_FILE = path.join(WEB_DATA_DIR, 'announcements.json');

function sanitizeSymbolFilename(symbol) {
  return String(symbol || '').trim().replace(/[^A-Za-z0-9_-]/g, '_');
}

function writeJsonAtomic(filePath, obj, pretty = false) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  const text = pretty ? JSON.stringify(obj, null, 2) : JSON.stringify(obj);
  fs.writeFileSync(tmpPath, text, 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * Validation gates for nightly Market Pulse derived sections:
 *  - highsLows52W: non-negative counts, required asOf/source, and every listed stock exists in the universe.
 *  - volumeMovers: non-negative counts, required asOf/source, and every listed stock exists in the universe.
 *  - announcements: when present, every listed stock exists in the universe.
 */
function validatePulseDerivedSections(marketData) {
  const errors = [];
  const stocks = Array.isArray(marketData?.stocks) ? marketData.stocks : [];
  const universeSet = new Set(stocks.map(s => String(s?.symbol || '').trim().toUpperCase()).filter(Boolean));

  const checkSymbolList = (sectionName, listName, arr) => {
    if (!Array.isArray(arr)) {
      errors.push(`${sectionName}.${listName} must be an array`);
      return;
    }
    for (const item of arr) {
      const sym = String(item?.symbol || '').trim().toUpperCase();
      if (!sym || !universeSet.has(sym)) {
        errors.push(`${sectionName}.${listName} contains stock "${sym || '(empty)'}" outside screened universe`);
      }
    }
  };

  const hl = marketData?.highsLows52W;
  if (!hl || typeof hl !== 'object') {
    errors.push('Missing highsLows52W section');
  } else {
    if (!hl.asOf) errors.push('highsLows52W.asOf is required');
    if (!hl.source) errors.push('highsLows52W.source is required');
    if (!Number.isInteger(hl.highsCount) || hl.highsCount < 0) {
      errors.push(`highsLows52W.highsCount must be a non-negative integer (got ${hl.highsCount})`);
    }
    if (!Number.isInteger(hl.lowsCount) || hl.lowsCount < 0) {
      errors.push(`highsLows52W.lowsCount must be a non-negative integer (got ${hl.lowsCount})`);
    }
    if (!Number.isInteger(hl.screenedCount) || hl.screenedCount < 0) {
      errors.push(`highsLows52W.screenedCount must be a non-negative integer (got ${hl.screenedCount})`);
    }
    checkSymbolList('highsLows52W', 'highs', hl.highs);
    checkSymbolList('highsLows52W', 'lows', hl.lows);
  }

  const vm = marketData?.volumeMovers;
  if (!vm || typeof vm !== 'object') {
    errors.push('Missing volumeMovers section');
  } else {
    if (!vm.asOf) errors.push('volumeMovers.asOf is required');
    if (!vm.source) errors.push('volumeMovers.source is required');
    if (!Number.isInteger(vm.gainersCount) || vm.gainersCount < 0) {
      errors.push(`volumeMovers.gainersCount must be a non-negative integer (got ${vm.gainersCount})`);
    }
    if (!Number.isInteger(vm.losersCount) || vm.losersCount < 0) {
      errors.push(`volumeMovers.losersCount must be a non-negative integer (got ${vm.losersCount})`);
    }
    checkSymbolList('volumeMovers', 'gainers', vm.gainers);
    checkSymbolList('volumeMovers', 'losers', vm.losers);
  }

  const ann = marketData?.announcements;
  if (ann && typeof ann === 'object') {
    if (Array.isArray(ann.items)) {
      checkSymbolList('announcements', 'items', ann.items);
    }
    if (Array.isArray(ann.topItems)) {
      checkSymbolList('announcements', 'topItems', ann.topItems);
    }
  }

  return {
    ok: errors.length === 0,
    errors
  };
}

function buildCompactAnnouncementsSummary(announcements) {
  if (!announcements || typeof announcements !== 'object') return null;
  return {
    asOf: announcements.asOf || null,
    asOfDisplay: announcements.asOfDisplay || null,
    latestFilingAt: announcements.latestFilingAt || null,
    latestFilingDisplay: announcements.latestFilingDisplay || null,
    lastCheckedAt: announcements.lastCheckedAt || null,
    lastCheckedDisplay: announcements.lastCheckedDisplay || null,
    lastUpdatedAt: announcements.lastUpdatedAt || null,
    lastUpdatedDisplay: announcements.lastUpdatedDisplay || null,
    source: announcements.source || null,
    note: announcements.note || null,
    status: announcements.status || 'ok',
    error: announcements.error || null,
    unavailableBanner: announcements.unavailableBanner || null,
    storeCount: announcements.storeCount ?? 0,
    totalCount: announcements.totalCount ?? (Array.isArray(announcements.items) ? announcements.items.length : 0),
    totalRawFetched: announcements.totalRawFetched ?? announcements.rawFetchedCount ?? 0,
    matchedUniverseCount: announcements.matchedUniverseCount ?? 0,
    droppedRoutineCount: announcements.droppedRoutineCount ?? 0,
    sentimentCounts: announcements.sentimentCounts || {},
    symbolsWithAnnouncementToday: Array.isArray(announcements.symbolsWithAnnouncementToday)
      ? announcements.symbolsWithAnnouncementToday
      : [],
    topItems: Array.isArray(announcements.topItems) ? announcements.topItems.slice(0, 8) : []
  };
}

function writeStaticArtifacts(marketData) {
  fs.mkdirSync(WEB_STOCKS_DIR, { recursive: true });
  fs.mkdirSync(WEB_HISTORY_DIR, { recursive: true });

  const { cacheHit, cacheAgeSeconds, ...cleanMeta } = marketData.meta;
  // Compact meta for fast initial paint (exclude verbose skippedDetails/failedDetails arrays from pulse.json)
  const { skippedDetails, failedDetails, ...lightMeta } = cleanMeta;
  const pulsePayload = {
    meta: {
      ...lightMeta,
      skippedCount: Array.isArray(cleanMeta.skippedSymbols) ? cleanMeta.skippedSymbols.length : 0,
      failedCount: Array.isArray(cleanMeta.failedSymbols) ? cleanMeta.failedSymbols.length : 0,
      skippedSymbols: undefined,
      failedSymbols: undefined
    },
    indices: marketData.indices,
    fiiDii: marketData.fiiDii,
    breadth: marketData.breadth,
    highsLows52W: marketData.highsLows52W || null,
    volumeMovers: marketData.volumeMovers || null,
    announcements: buildCompactAnnouncementsSummary(marketData.announcements),
    sectorRotation: marketData.sectorRotation || null,
    bullets: marketData.bullets
  };
  writeJsonAtomic(PULSE_OUT_FILE, pulsePayload, false);

  const screenerPayload = {
    meta: {
      sessionDate: cleanMeta.sessionDate,
      asOf: cleanMeta.asOf,
      asOfDisplay: cleanMeta.asOfDisplay,
      generatedAt: cleanMeta.generatedAt,
      universeCount: cleanMeta.universeCount,
      universeTotal: cleanMeta.universeTotal,
      capTiers: cleanMeta.capTiers,
      workerUrl: cleanMeta.workerUrl,
      livePollIntervalMs: cleanMeta.livePollIntervalMs,
      configUsed: cleanMeta.configUsed
    },
    stocks: marketData.stocks
  };
  writeJsonAtomic(SCREENER_OUT_FILE, screenerPayload, false);

  const resultsPayload = {
    meta: {
      sessionDate: cleanMeta.sessionDate,
      asOf: cleanMeta.asOf,
      asOfDisplay: cleanMeta.asOfDisplay,
      generatedAt: cleanMeta.generatedAt
    },
    results: marketData.results,
    earningsRadar: marketData.earningsRadar
  };
  writeJsonAtomic(RESULTS_OUT_FILE, resultsPayload, false);

  const announcementsPayload = {
    meta: {
      sessionDate: cleanMeta.sessionDate,
      asOf: marketData.announcements?.asOf || cleanMeta.asOf,
      asOfDisplay: marketData.announcements?.asOfDisplay || cleanMeta.asOfDisplay,
      generatedAt: cleanMeta.generatedAt
    },
    announcements: marketData.announcements || {
      asOf: cleanMeta.asOf,
      asOfDisplay: cleanMeta.asOfDisplay,
      latestFilingAt: null,
      latestFilingDisplay: null,
      lastCheckedAt: cleanMeta.generatedAt,
      lastCheckedDisplay: cleanMeta.asOfDisplay,
      lastUpdatedAt: cleanMeta.asOf,
      lastUpdatedDisplay: cleanMeta.asOfDisplay,
      source: 'NSE Official Corporate Announcements API (nseindia.com)',
      note: 'Sentiment and type labels are automatically assigned from exchange subject text using rules in config/announcement-rules.json and should be verified against the original filing.',
      status: 'failed',
      error: 'Announcements unavailable',
      unavailableBanner: `Announcements unavailable, last updated ${cleanMeta.asOfDisplay || 'unknown'}`,
      totalCount: 0,
      sentimentCounts: { 'Red flag': 0, Bad: 0, Good: 0, Neutral: 0 },
      symbolsWithAnnouncementToday: [],
      topItems: [],
      items: []
    }
  };
  writeJsonAtomic(ANNOUNCEMENTS_OUT_FILE, announcementsPayload, false);

  // Full combined market.json retained for backward compatibility & debug inspection
  const staticPayload = {
    meta: cleanMeta,
    indices: marketData.indices,
    stocks: marketData.stocks,
    fiiDii: marketData.fiiDii,
    breadth: marketData.breadth,
    highsLows52W: marketData.highsLows52W || null,
    volumeMovers: marketData.volumeMovers || null,
    announcements: marketData.announcements || null,
    sectorRotation: marketData.sectorRotation || null,
    bullets: marketData.bullets,
    results: marketData.results,
    earningsRadar: marketData.earningsRadar
  };
  writeJsonAtomic(MARKET_OUT_FILE, staticPayload, false);

  const detailsMap = marketData._detailsBySymbol || new Map();
  let writtenDetails = 0;
  for (const [sym, detailObj] of detailsMap.entries()) {
    const outFile = path.join(WEB_STOCKS_DIR, `${sanitizeSymbolFilename(sym)}.json`);
    writeJsonAtomic(outFile, detailObj, false);
    writtenDetails++;
  }

  const historyMap = marketData._historyBySymbol || new Map();
  let writtenHistories = 0;
  for (const [sym, histObj] of historyMap.entries()) {
    const outFile = path.join(WEB_HISTORY_DIR, `${sanitizeSymbolFilename(sym)}.json`);
    writeJsonAtomic(outFile, histObj, false);
    writtenHistories++;
  }

  return {
    sessionDate: marketData.meta.sessionDate,
    stocksCount: marketData.stocks.length,
    writtenDetails,
    writtenHistories
  };
}

function readCurrentStaticSessionDate() {
  for (const candidate of [PULSE_OUT_FILE, MARKET_OUT_FILE]) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const raw = JSON.parse(fs.readFileSync(candidate, 'utf-8'));
      if (raw?.meta?.sessionDate) return raw.meta.sessionDate;
    } catch (e) {
      // Try next file
    }
  }
  return null;
}

async function syncStaticData({ force = true, allowStaleWrite = false, acceptNewerThanCached = true } = {}) {
  const expectedSession = getLatestCompletedSessionDate(new Date());
  const existingSession = readCurrentStaticSessionDate();
  const marketData = await getMarketData(force);

  if (
    !marketData ||
    !marketData.meta ||
    marketData.meta.fromSnapshot ||
    !Array.isArray(marketData.stocks) ||
    marketData.stocks.length === 0 ||
    !Array.isArray(marketData.indices) ||
    marketData.indices.length === 0
  ) {
    const reason = marketData?.meta?.liveError || 'Upstream market feed failed or returned fallback snapshot';
    return {
      ok: false,
      code: 'UNAVAILABLE',
      expectedSession,
      actualSession: marketData?.meta?.sessionDate || null,
      reason,
      marketData
    };
  }

  const CORE_BELLWETHERS = ['RELIANCE', 'TCS', 'HDFCBANK', 'ICICIBANK', 'INFY', 'BHARTIARTL', 'SBIN', 'ITC', 'LT', 'HINDUNILVR'];
  if (!marketData.meta.maxStocksApplied) {
    const presentSyms = new Set(marketData.stocks.map(s => s.symbol));
    const missingBellwethers = CORE_BELLWETHERS.filter(sym => !presentSyms.has(sym));
    if (missingBellwethers.length > 0) {
      return {
        ok: false,
        code: 'MISSING_BELLWETHERS',
        expectedSession,
        actualSession: marketData.meta.sessionDate || null,
        reason: `Core NSE large-cap bellwethers missing from snapshot: ${missingBellwethers.join(', ')}`,
        marketData
      };
    }
  }

  const actualSession = marketData.meta.sessionDate;
  const isStrictlyNewer = Boolean(actualSession && (!existingSession || actualSession > existingSession));
  if (!actualSession || (actualSession !== expectedSession && !allowStaleWrite && !(acceptNewerThanCached && isStrictlyNewer))) {
    return {
      ok: false,
      code: 'SESSION_MISMATCH',
      expectedSession,
      actualSession: actualSession || null,
      tradingDaysOld: marketData.meta.tradingDaysOld ?? null,
      reason: `Fetched EOD sessionDate="${actualSession || 'none'}" does NOT match expected latest NSE trading day "${expectedSession}" (cached="${existingSession || 'none'}")`,
      marketData
    };
  }

  const validation = validatePulseDerivedSections(marketData);
  if (!validation.ok) {
    return {
      ok: false,
      code: 'VALIDATION_FAILED',
      expectedSession,
      actualSession: actualSession || null,
      reason: `Derived Market Pulse validation failed: ${validation.errors.join('; ')}`,
      validationErrors: validation.errors,
      marketData
    };
  }

  const stats = writeStaticArtifacts(marketData);
  return {
    ok: true,
    code: actualSession === expectedSession ? 'OK' : 'UPDATED_NEWER_SESSION',
    expectedSession,
    actualSession,
    ...stats,
    marketData
  };
}

module.exports = {
  WEB_DATA_DIR,
  MARKET_OUT_FILE,
  PULSE_OUT_FILE,
  SCREENER_OUT_FILE,
  RESULTS_OUT_FILE,
  ANNOUNCEMENTS_OUT_FILE,
  sanitizeSymbolFilename,
  writeJsonAtomic,
  validatePulseDerivedSections,
  buildCompactAnnouncementsSummary,
  writeStaticArtifacts,
  readCurrentStaticSessionDate,
  syncStaticData
};
