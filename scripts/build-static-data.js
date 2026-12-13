#!/usr/bin/env node
/**
 * scripts/build-static-data.js
 * Static data generator for GitHub Pages (no server required).
 * Uses lib/staticSync.js -> lib/marketService.js:
 *   - Routes Yahoo Finance calls through Cloudflare Worker when YAHOO_WORKER_URL / WORKER_URL is set.
 *   - Writes web/data/market.json, web/data/pulse.json, web/data/screener.json,
 *     web/data/results.json, web/data/stocks/<SYMBOL>.json, web/data/history/<SYMBOL>.json.
 *
 * Freshness & Cached Fallback Policy:
 *   - Never writes fake or invented numbers.
 *   - If the refresh path throws an unexpected error (e.g. ReferenceError / runtime exception),
 *     ALWAYS fails the build (exit code 1).
 *   - On an NSE trading day, if live refresh fails and cached data is older than the latest
 *     completed trading session, FAILS the build (exit code 1) instead of serving stale cache silently.
 *   - On weekends and official NSE holidays (or when cached data already matches the latest
 *     completed session), serving the verified cache is allowed when ALLOW_CACHED_FALLBACK=true.
 *   - Always emits one clear final summary line:
 *       "REFRESH OK"
 *     or
 *       "REFRESH FAILED, serving cache from <date>"
 */

const fs = require('fs');
const {
  MARKET_OUT_FILE,
  PULSE_OUT_FILE,
  SCREENER_OUT_FILE,
  RESULTS_OUT_FILE,
  ANNOUNCEMENTS_OUT_FILE,
  buildCompactAnnouncementsSummary,
  syncStaticData,
  writeJsonAtomic
} = require('../lib/staticSync');
const {
  getISTComponents,
  isTradingDay,
  getLatestCompletedSessionDate
} = require('../lib/nseCalendar');

function hasValidCachedMarketData(marketFile = MARKET_OUT_FILE) {
  try {
    if (!fs.existsSync(marketFile)) return null;
    const raw = JSON.parse(fs.readFileSync(marketFile, 'utf-8'));
    if (!raw || !Array.isArray(raw.stocks) || raw.stocks.length === 0) return null;
    return raw;
  } catch (e) {
    return null;
  }
}

function ensureSplitFilesFromCached(cached) {
  if (!cached || !cached.meta) return;
  if (!fs.existsSync(PULSE_OUT_FILE)) {
    const { skippedDetails, failedDetails, ...lightMeta } = cached.meta;
    writeJsonAtomic(PULSE_OUT_FILE, {
      meta: {
        ...lightMeta,
        skippedCount: Array.isArray(cached.meta.skippedSymbols) ? cached.meta.skippedSymbols.length : 0,
        failedCount: Array.isArray(cached.meta.failedSymbols) ? cached.meta.failedSymbols.length : 0,
        skippedSymbols: undefined,
        failedSymbols: undefined
      },
      indices: cached.indices || [],
      fiiDii: cached.fiiDii || [],
      breadth: cached.breadth || null,
      highsLows52W: cached.highsLows52W || null,
      volumeMovers: cached.volumeMovers || null,
      announcements: buildCompactAnnouncementsSummary(cached.announcements),
      sectorRotation: cached.sectorRotation || null,
      bullets: cached.bullets || []
    }, false);
  }
  if (!fs.existsSync(SCREENER_OUT_FILE)) {
    writeJsonAtomic(SCREENER_OUT_FILE, {
      meta: {
        sessionDate: cached.meta.sessionDate,
        asOf: cached.meta.asOf,
        asOfDisplay: cached.meta.asOfDisplay,
        generatedAt: cached.meta.generatedAt,
        universeCount: cached.meta.universeCount,
        universeTotal: cached.meta.universeTotal,
        capTiers: cached.meta.capTiers,
        workerUrl: cached.meta.workerUrl,
        livePollIntervalMs: cached.meta.livePollIntervalMs,
        configUsed: cached.meta.configUsed
      },
      stocks: cached.stocks || []
    }, false);
  }
  if (!fs.existsSync(RESULTS_OUT_FILE)) {
    writeJsonAtomic(RESULTS_OUT_FILE, {
      meta: {
        sessionDate: cached.meta.sessionDate,
        asOf: cached.meta.asOf,
        asOfDisplay: cached.meta.asOfDisplay,
        generatedAt: cached.meta.generatedAt
      },
      results: cached.results || [],
      earningsRadar: cached.earningsRadar || []
    }, false);
  }
  if (!fs.existsSync(ANNOUNCEMENTS_OUT_FILE)) {
    writeJsonAtomic(ANNOUNCEMENTS_OUT_FILE, {
      meta: {
        sessionDate: cached.meta.sessionDate,
        asOf: cached.announcements?.asOf || cached.meta.asOf,
        asOfDisplay: cached.announcements?.asOfDisplay || cached.meta.asOfDisplay,
        generatedAt: cached.meta.generatedAt
      },
      announcements: cached.announcements || {
        asOf: cached.meta.asOf,
        asOfDisplay: cached.meta.asOfDisplay,
        source: 'NSE India Official Corporate Announcements API (nseindia.com)',
        note: 'Labels are generated automatically by keyword rules and should be checked against the original exchange filing PDF.',
        status: 'unavailable',
        totalCount: 0,
        sentimentCounts: { 'Red flag': 0, Bad: 0, Good: 0, Neutral: 0 },
        symbolsWithAnnouncementToday: [],
        topItems: [],
        items: []
      }
    }, false);
  }
}

/**
 * Evaluates whether a failed live refresh may safely fall back to cached data or must fail CI.
 * - On an NSE trading day: if cached data is older than the latest completed session -> FAIL (exit 1).
 * - On weekends and NSE holidays: serving verified cache is permitted when allowCachedFallback=true.
 * - On trading day when cached data already matches the latest completed session: cache is permitted.
 */
function evaluateFallbackPolicy({ now = new Date(), cached = null, allowCachedFallback = false } = {}) {
  const todayIST = getISTComponents(now).dateStr;
  const todayIsTradingDay = isTradingDay(todayIST);
  const expectedSession = getLatestCompletedSessionDate(now);
  const cachedSession = cached?.meta?.sessionDate || null;
  const cacheIsStale = !cachedSession || cachedSession < expectedSession;

  if (!cached || !allowCachedFallback) {
    return {
      allowFallback: false,
      todayIST,
      todayIsTradingDay,
      expectedSession,
      cachedSession,
      cacheIsStale,
      reason: !cached
        ? 'No valid cached market dataset exists'
        : 'Cached fallback is disabled'
    };
  }

  if (todayIsTradingDay && cacheIsStale) {
    return {
      allowFallback: false,
      todayIST,
      todayIsTradingDay,
      expectedSession,
      cachedSession,
      cacheIsStale,
      reason: `Trading day (${todayIST}) with stale cache (${cachedSession || 'none'} < latest completed session ${expectedSession})`
    };
  }

  return {
    allowFallback: true,
    todayIST,
    todayIsTradingDay,
    expectedSession,
    cachedSession,
    cacheIsStale,
    reason: todayIsTradingDay
      ? `Cached dataset (${cachedSession}) already matches latest completed session (${expectedSession})`
      : `Non-trading day (${todayIST} weekend/holiday); serving verified cache (${cachedSession})`
  };
}

async function runBuildStaticData({
  now = new Date(),
  allowCachedFallback = (
    process.env.ALLOW_CACHED_FALLBACK === 'true' ||
    process.argv.includes('--allow-fallback')
  ),
  syncFn = syncStaticData,
  getCachedFn = hasValidCachedMarketData,
  ensureSplitFn = ensureSplitFilesFromCached,
  logger = console
} = {}) {
  const startedAt = Date.now();
  const expectedSession = getLatestCompletedSessionDate(now);
  const maxStocks = process.env.MAX_STOCKS ? ` (MAX_STOCKS=${process.env.MAX_STOCKS})` : '';
  logger.log(`Building rule-based NSE static market dataset${maxStocks} • Expected EOD session: ${expectedSession}...`);

  let res;
  try {
    res = await syncFn({ force: true, allowStaleWrite: false, acceptNewerThanCached: true });
  } catch (err) {
    const cached = getCachedFn();
    const cachedSession = cached?.meta?.sessionDate || 'none';
    const summaryLine = `REFRESH FAILED, serving cache from ${cachedSession}`;
    logger.error(`::error::Live market refresh threw an error (${err?.message || err}). Failing workflow.`);
    logger.error(err);
    logger.log(summaryLine);
    return {
      ok: false,
      exitCode: 1,
      threw: true,
      error: err,
      cachedSession,
      summaryLine
    };
  }

  if (!res || !res.ok) {
    const cached = getCachedFn();
    const cachedSession = cached?.meta?.sessionDate || 'none';
    const detail = res?.code === 'SESSION_MISMATCH'
      ? `SESSION MISMATCH: ${res.reason} (${res.tradingDaysOld ?? '?'} trading day(s) behind)`
      : `STALE/UNAVAILABLE: ${res?.reason || 'Unknown refresh failure'}`;

    const decision = evaluateFallbackPolicy({ now, cached, allowCachedFallback });
    const summaryLine = `REFRESH FAILED, serving cache from ${cachedSession}`;

    if (decision.allowFallback) {
      ensureSplitFn(cached);
      logger.warn(
        `::warning::Live market refresh skipped (${detail}). ${decision.reason}. ` +
        `Serving last verified cached dataset (session=${cachedSession}, ${cached.stocks.length} stocks).`
      );
      logger.log(summaryLine);
      return {
        ok: true,
        usedCache: true,
        exitCode: 0,
        decision,
        cachedSession,
        summaryLine
      };
    }

    logger.error(
      `::error::Live market refresh failed (${detail}). ${decision.reason}. ` +
      `Preserving previous web/data/ files and failing workflow.`
    );
    logger.log(summaryLine);
    return {
      ok: false,
      usedCache: false,
      exitCode: 1,
      decision,
      cachedSession,
      summaryLine
    };
  }

  const marketData = res.marketData;
  const failedSymbols = Array.isArray(marketData.meta.failedSymbols) ? marketData.meta.failedSymbols : [];
  const skippedSymbols = Array.isArray(marketData.meta.skippedSymbols) ? marketData.meta.skippedSymbols : [];

  if (skippedSymbols.length > 0) {
    logger.log(`Skipped ${skippedSymbols.length} stock(s) on history/volume rules (<252 bars or >10% zero-vol).`);
  }
  if (failedSymbols.length > 0) {
    logger.error(`WARNING: Failed to fetch ${failedSymbols.length} stock(s) after retries: ${failedSymbols.join(', ')}. Recorded in meta.failedSymbols.`);
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  logger.log(
    `Build complete in ${elapsedSec}s: session=${res.sessionDate}, web/data/market.json (${res.stocksCount}/${marketData.meta.universeTotal} stocks, ${skippedSymbols.length} skipped, ${failedSymbols.length} failed), ` +
    `${res.writtenDetails} web/data/stocks/*.json, ${res.writtenHistories} web/data/history/*.json.`
  );
  const summaryLine = 'REFRESH OK';
  logger.log(summaryLine);

  return {
    ok: true,
    usedCache: false,
    exitCode: 0,
    sessionDate: res.sessionDate,
    summaryLine
  };
}

if (require.main === module) {
  runBuildStaticData()
    .then(result => {
      process.exit(result.exitCode || 0);
    })
    .catch(err => {
      const cached = hasValidCachedMarketData();
      const cachedSession = cached?.meta?.sessionDate || 'none';
      console.error('FATAL build-static-data error:', err);
      console.log(`REFRESH FAILED, serving cache from ${cachedSession}`);
      process.exit(1);
    });
}

module.exports = {
  hasValidCachedMarketData,
  ensureSplitFilesFromCached,
  evaluateFallbackPolicy,
  runBuildStaticData
};
