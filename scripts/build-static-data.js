#!/usr/bin/env node
/**
 * scripts/build-static-data.js
 * Static data generator for GitHub Pages (no server required).
 * Uses lib/staticSync.js -> lib/marketService.js:
 *   - Routes Yahoo Finance calls through Cloudflare Worker when YAHOO_WORKER_URL / WORKER_URL is set.
 *   - Writes web/data/market.json, web/data/stocks/<SYMBOL>.json, web/data/history/<SYMBOL>.json.
 *
 * Freshness & Cached Fallback Policy:
 *   - Never writes fake or invented numbers.
 *   - When ALLOW_CACHED_FALLBACK=true (default in GitHub Pages CI), if live upstream fetch fails
 *     or EOD data lags behind expectedSession, preserves the last verified web/data/market.json
 *     and emits a warning instead of breaking the site deployment.
 *   - Fails loudly (exit code 1) if no verified cached dataset exists or strict mode is requested.
 */

const fs = require('fs');
const {
  MARKET_OUT_FILE,
  PULSE_OUT_FILE,
  SCREENER_OUT_FILE,
  RESULTS_OUT_FILE,
  syncStaticData,
  writeJsonAtomic
} = require('../lib/staticSync');
const { getLatestCompletedSessionDate } = require('../lib/nseCalendar');

function hasValidCachedMarketData() {
  try {
    if (!fs.existsSync(MARKET_OUT_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(MARKET_OUT_FILE, 'utf-8'));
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
}

async function main() {
  const startedAt = Date.now();
  const allowCachedFallback =
    process.env.ALLOW_CACHED_FALLBACK === 'true' ||
    process.argv.includes('--allow-fallback');
  const expectedSession = getLatestCompletedSessionDate(new Date());
  const maxStocks = process.env.MAX_STOCKS ? ` (MAX_STOCKS=${process.env.MAX_STOCKS})` : '';
  console.log(`Building rule-based NSE static market dataset${maxStocks} • Expected EOD session: ${expectedSession}...`);

  const res = await syncStaticData({ force: true, allowStaleWrite: false, acceptNewerThanCached: true });

  if (!res.ok) {
    const cached = hasValidCachedMarketData();
    const detail = res.code === 'SESSION_MISMATCH'
      ? `SESSION MISMATCH: ${res.reason} (${res.tradingDaysOld ?? '?'} trading day(s) behind)`
      : `STALE/UNAVAILABLE: ${res.reason}`;

    if (allowCachedFallback && cached) {
      ensureSplitFilesFromCached(cached);
      const cachedSession = cached.meta?.sessionDate || 'unknown';
      console.warn(
        `::warning::Live market refresh skipped (${detail}). ` +
        `Serving last verified cached dataset (session=${cachedSession}, ${cached.stocks.length} stocks).`
      );
      return;
    }

    console.error(`ERROR [${detail}]. Preserving previous web/data/ files and failing workflow.`);
    process.exitCode = 1;
    return;
  }

  const marketData = res.marketData;
  const failedSymbols = Array.isArray(marketData.meta.failedSymbols) ? marketData.meta.failedSymbols : [];
  const skippedSymbols = Array.isArray(marketData.meta.skippedSymbols) ? marketData.meta.skippedSymbols : [];

  if (skippedSymbols.length > 0) {
    console.log(`Skipped ${skippedSymbols.length} stock(s) on history/volume rules (<252 bars or >10% zero-vol).`);
  }
  if (failedSymbols.length > 0) {
    console.error(`WARNING: Failed to fetch ${failedSymbols.length} stock(s) after retries: ${failedSymbols.join(', ')}. Recorded in meta.failedSymbols.`);
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `Build complete in ${elapsedSec}s: session=${res.sessionDate}, web/data/market.json (${res.stocksCount}/${marketData.meta.universeTotal} stocks, ${skippedSymbols.length} skipped, ${failedSymbols.length} failed), ` +
    `${res.writtenDetails} web/data/stocks/*.json, ${res.writtenHistories} web/data/history/*.json.`
  );
}

main()
  .then(() => {
    process.exit(process.exitCode || 0);
  })
  .catch(err => {
    const allowCachedFallback =
      process.env.ALLOW_CACHED_FALLBACK === 'true' ||
      process.argv.includes('--allow-fallback');
    const cached = hasValidCachedMarketData();
    if (allowCachedFallback && cached) {
      ensureSplitFilesFromCached(cached);
      console.warn(
        `::warning::Live market build threw (${err?.message || err}). ` +
        `Continuing with last verified cached web/data/market.json (${cached.stocks.length} stocks).`
      );
      process.exit(0);
    }
    console.error('FATAL build-static-data error:', err);
    process.exit(1);
  });
