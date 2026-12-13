const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  evaluateFallbackPolicy,
  runBuildStaticData
} = require('../scripts/build-static-data');

function createCaptureLogger() {
  const lines = [];
  return {
    lines,
    log: (...args) => lines.push(args.join(' ')),
    warn: (...args) => lines.push(args.join(' ')),
    error: (...args) => lines.push(args.join(' '))
  };
}

function makeFakeCached(sessionDate) {
  return {
    meta: { sessionDate, generatedAt: `${sessionDate}T12:00:00.000Z` },
    stocks: [{ symbol: 'RELIANCE' }, { symbol: 'TCS' }]
  };
}

test('fails the build (exitCode=1) when the refresh path throws an error (e.g. ReferenceError)', async () => {
  const logger = createCaptureLogger();
  // Even on a Sunday with ALLOW_CACHED_FALLBACK=true and valid cache, a thrown code error MUST fail the build
  const sundayIST = new Date('2026-12-13T10:00:00+05:30');
  const result = await runBuildStaticData({
    now: sundayIST,
    allowCachedFallback: true,
    syncFn: async () => {
      throw new ReferenceError('indexBarMap is not defined');
    },
    getCachedFn: () => makeFakeCached('2026-12-11'),
    ensureSplitFn: () => {},
    logger
  });

  assert.equal(result.ok, false);
  assert.equal(result.threw, true);
  assert.equal(result.exitCode, 1);
  assert.equal(logger.lines[logger.lines.length - 1], 'REFRESH FAILED, serving cache from 2026-12-11');
});

test('fails the build (exitCode=1) on a trading day when live refresh fails and cache is older than latest completed session', async () => {
  const logger = createCaptureLogger();
  // Monday 14 Dec 2026 16:30 IST -> NSE trading day after market close (latest completed session = 2026-12-14)
  const mondayAfterClose = new Date('2026-12-14T16:30:00+05:30');
  const result = await runBuildStaticData({
    now: mondayAfterClose,
    allowCachedFallback: true,
    syncFn: async () => ({
      ok: false,
      code: 'UNAVAILABLE',
      reason: 'Upstream Yahoo timeout'
    }),
    getCachedFn: () => makeFakeCached('2026-12-11'),
    ensureSplitFn: () => {},
    logger
  });

  assert.equal(result.ok, false);
  assert.equal(result.exitCode, 1);
  assert.equal(result.decision.todayIsTradingDay, true);
  assert.equal(result.decision.expectedSession, '2026-12-14');
  assert.equal(result.decision.cacheIsStale, true);
  assert.equal(logger.lines[logger.lines.length - 1], 'REFRESH FAILED, serving cache from 2026-12-11');
});

test('allows cache fallback (exitCode=0) on a weekend when live refresh fails', async () => {
  const logger = createCaptureLogger();
  const sundayIST = new Date('2026-12-13T12:00:00+05:30');
  let ensured = false;
  const result = await runBuildStaticData({
    now: sundayIST,
    allowCachedFallback: true,
    syncFn: async () => ({
      ok: false,
      code: 'UNAVAILABLE',
      reason: 'Upstream feed unavailable on weekend'
    }),
    getCachedFn: () => makeFakeCached('2026-12-11'),
    ensureSplitFn: () => { ensured = true; },
    logger
  });

  assert.equal(result.ok, true);
  assert.equal(result.usedCache, true);
  assert.equal(result.exitCode, 0);
  assert.equal(ensured, true);
  assert.equal(logger.lines[logger.lines.length - 1], 'REFRESH FAILED, serving cache from 2026-12-11');
});

test('allows cache fallback (exitCode=0) on an official NSE holiday when live refresh fails', async () => {
  const logger = createCaptureLogger();
  // 25 Dec 2026 is an official NSE holiday (Christmas)
  const christmasIST = new Date('2026-12-25T16:30:00+05:30');
  const result = await runBuildStaticData({
    now: christmasIST,
    allowCachedFallback: true,
    syncFn: async () => ({
      ok: false,
      code: 'UNAVAILABLE',
      reason: 'Holiday feed unavailable'
    }),
    getCachedFn: () => makeFakeCached('2026-12-24'),
    ensureSplitFn: () => {},
    logger
  });

  assert.equal(result.ok, true);
  assert.equal(result.usedCache, true);
  assert.equal(result.exitCode, 0);
  assert.equal(result.decision.todayIsTradingDay, false);
  assert.equal(logger.lines[logger.lines.length - 1], 'REFRESH FAILED, serving cache from 2026-12-24');
});

test('allows cache fallback (exitCode=0) on a trading day morning if cache already matches latest completed session', () => {
  // Monday 14 Dec 2026 08:30 IST -> before market close, so latest completed session is still Friday 2026-12-11
  const mondayMorning = new Date('2026-12-14T08:30:00+05:30');
  const decision = evaluateFallbackPolicy({
    now: mondayMorning,
    cached: makeFakeCached('2026-12-11'),
    allowCachedFallback: true
  });

  assert.equal(decision.todayIsTradingDay, true);
  assert.equal(decision.expectedSession, '2026-12-11');
  assert.equal(decision.cacheIsStale, false);
  assert.equal(decision.allowFallback, true);
});

test('succeeds (exitCode=0) and prints REFRESH OK as final summary line when live refresh succeeds', async () => {
  const logger = createCaptureLogger();
  const result = await runBuildStaticData({
    now: new Date('2026-12-14T16:30:00+05:30'),
    allowCachedFallback: true,
    syncFn: async () => ({
      ok: true,
      sessionDate: '2026-12-14',
      stocksCount: 1295,
      writtenDetails: 1295,
      writtenHistories: 1297,
      marketData: {
        meta: {
          universeTotal: 1300,
          skippedSymbols: [],
          failedSymbols: []
        }
      }
    }),
    getCachedFn: () => null,
    logger
  });

  assert.equal(result.ok, true);
  assert.equal(result.usedCache, false);
  assert.equal(result.exitCode, 0);
  assert.equal(logger.lines[logger.lines.length - 1], 'REFRESH OK');
});

test('lib/marketService.js has no undefined indexBarMap references', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'marketService.js'), 'utf-8');
  assert.equal(/\bindexBarMap\b/.test(src), false);
});
