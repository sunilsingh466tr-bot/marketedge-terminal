#!/usr/bin/env node
/**
 * scripts/update-announcements.js
 * Standalone daily (Mon-Sun) Corporate Announcements updater.
 *
 * - Fetches official NSE announcements since the last successful run (minimum 72h, or LOOKBACK_DAYS).
 * - Merges new filings into data/announcements_store.json (rolling 30-day store) deduplicated by
 *   exchange filing ID, NEVER overwriting older items.
 * - Re-classifies ALL stored raw filings from raw text using config/announcement-rules.json.
 * - Updates ONLY announcements in web/data/announcements.json, web/data/pulse.json, and
 *   web/data/market.json (plus volumeMovers[*].hasAnnouncementToday). Prices, indices, breadth,
 *   52W highs/lows, screener, and results are NEVER altered.
 * - If NSE fails: preserves stored announcements, writes unavailableBanner, appends failure details
 *   to $GITHUB_STEP_SUMMARY, and exits with code 1 so CI clearly flags the failure.
 */

const fs = require('fs');
const {
  syncAnnouncementsStore,
  DEFAULT_STORE_FILE
} = require('../lib/announcements');
const {
  MARKET_OUT_FILE,
  PULSE_OUT_FILE,
  SCREENER_OUT_FILE,
  ANNOUNCEMENTS_OUT_FILE,
  writeJsonAtomic,
  buildCompactAnnouncementsSummary
} = require('../lib/staticSync');

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function appendStepSummary(lines) {
  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryFile) return;
  try {
    fs.appendFileSync(summaryFile, `${lines.join('\n')}\n`, 'utf-8');
  } catch (err) {
    console.warn(`Warning: failed to write GITHUB_STEP_SUMMARY: ${err.message}`);
  }
}

function updateVolumeMoverFilingFlags(volumeMovers, symbolsWithToday) {
  if (!volumeMovers || typeof volumeMovers !== 'object') return volumeMovers;
  const symSet = new Set(symbolsWithToday || []);
  const mapRows = (rows) => Array.isArray(rows)
    ? rows.map(row => ({ ...row, hasAnnouncementToday: symSet.has(String(row.symbol || '').toUpperCase()) }))
    : rows;
  return {
    ...volumeMovers,
    gainers: mapRows(volumeMovers.gainers),
    losers: mapRows(volumeMovers.losers)
  };
}

async function main() {
  const screener = readJsonIfExists(SCREENER_OUT_FILE);
  const market = readJsonIfExists(MARKET_OUT_FILE);
  const pulse = readJsonIfExists(PULSE_OUT_FILE);

  const universeStocks = Array.isArray(screener?.stocks) && screener.stocks.length > 0
    ? screener.stocks
    : (Array.isArray(market?.stocks) ? market.stocks : []);

  if (universeStocks.length === 0) {
    const msg = 'No screened universe found in web/data/screener.json or web/data/market.json. Run scripts/build-static-data.js first.';
    console.error(`ANNOUNCEMENTS FAILED — ${msg}`);
    appendStepSummary(['## Corporate Announcements Refresh — FAILED', '', `- Error: ${msg}`]);
    process.exit(1);
  }

  const sessionDate = pulse?.meta?.sessionDate || screener?.meta?.sessionDate || market?.meta?.sessionDate || null;
  const lookbackDaysEnv = process.env.LOOKBACK_DAYS ? Number(process.env.LOOKBACK_DAYS) : null;
  const forceLookbackDays = Number.isFinite(lookbackDaysEnv) && lookbackDaysEnv > 0 ? lookbackDaysEnv : null;

  const result = await syncAnnouncementsStore(universeStocks, {
    storePath: DEFAULT_STORE_FILE,
    now: new Date(),
    sessionDate,
    forceLookbackDays
  });

  const ann = result.announcements;

  // Validate that every kept announcement symbol belongs to the screened universe
  const universeSet = new Set(universeStocks.map(s => String(s.symbol || '').toUpperCase()));
  const outOfUniverse = (ann.items || []).filter(it => !universeSet.has(String(it.symbol || '').toUpperCase()));
  if (outOfUniverse.length > 0) {
    throw new Error(`Announcements validation failed: ${outOfUniverse.length} items outside screened universe`);
  }

  // 1. Write web/data/announcements.json
  const announcementsPayload = {
    meta: {
      sessionDate,
      asOf: ann.asOf,
      asOfDisplay: ann.asOfDisplay,
      generatedAt: ann.lastCheckedAt
    },
    announcements: ann
  };
  writeJsonAtomic(ANNOUNCEMENTS_OUT_FILE, announcementsPayload, false);

  // 2. Patch ONLY announcements (+ volumeMovers filing badge) in web/data/pulse.json
  if (pulse && typeof pulse === 'object') {
    const updatedPulse = {
      ...pulse,
      volumeMovers: updateVolumeMoverFilingFlags(pulse.volumeMovers, ann.symbolsWithAnnouncementToday),
      announcements: buildCompactAnnouncementsSummary(ann)
    };
    writeJsonAtomic(PULSE_OUT_FILE, updatedPulse, false);
  }

  // 3. Patch ONLY announcements (+ volumeMovers filing badge) in web/data/market.json
  if (market && typeof market === 'object') {
    const updatedMarket = {
      ...market,
      volumeMovers: updateVolumeMoverFilingFlags(market.volumeMovers, ann.symbolsWithAnnouncementToday),
      announcements: ann
    };
    writeJsonAtomic(MARKET_OUT_FILE, updatedMarket, false);
  }

  const sc = ann.sentimentCounts || {};
  const summaryLines = [
    `## Corporate Announcements Refresh — ${result.ok ? 'OK' : 'FAILED'}`,
    '',
    `- Status: **${ann.status}**${result.error ? ` (${result.error})` : ''}`,
    `- Latest filing: ${ann.latestFilingDisplay || 'none'}`,
    `- Last checked: ${ann.lastCheckedDisplay || '—'}`,
    `- Last updated: ${ann.lastUpdatedDisplay || '—'}`,
    `- Rolling 30-day raw store: ${result.storeCount} filings (${result.newAddedCount} added, ${result.prunedCount} pruned >30d)`,
    `- Filtered screened filings: **${ann.totalCount}** (Red flag: ${sc['Red flag'] || 0}, Bad: ${sc.Bad || 0}, Good: ${sc.Good || 0}, Neutral: ${sc.Neutral || 0})`
  ];
  appendStepSummary(summaryLines);

  if (!result.ok) {
    console.error(
      `ANNOUNCEMENTS FAILED (${result.error}) — preserved ${result.storeCount} stored raw filings (${ann.totalCount} filtered), last updated ${ann.lastUpdatedDisplay}`
    );
    process.exit(1);
  }

  console.log(
    `ANNOUNCEMENTS OK — fetched=${result.rawFetchedCount}, added=${result.newAddedCount}, store=${result.storeCount}, filtered=${ann.totalCount} (Red flag=${sc['Red flag'] || 0}, Bad=${sc.Bad || 0}, Good=${sc.Good || 0}, Neutral=${sc.Neutral || 0}), latest=${ann.latestFilingDisplay || 'none'}, checked=${ann.lastCheckedDisplay}`
  );
}

main().catch((err) => {
  console.error(`ANNOUNCEMENTS FAILED — ${err?.stack || err?.message || err}`);
  appendStepSummary(['## Corporate Announcements Refresh — FAILED', '', `- Fatal error: ${err?.message || err}`]);
  process.exit(1);
});
