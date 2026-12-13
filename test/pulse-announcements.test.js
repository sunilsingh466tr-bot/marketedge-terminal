const test = require('node:test');
const assert = require('node:assert/strict');

const {
  compute52WBreakoutFlags,
  detectCircuitLimit,
  buildHighsLows52WSection,
  buildVolumeMoversSection
} = require('../lib/marketService');
const { validatePulseDerivedSections } = require('../lib/staticSync');
const {
  loadAnnouncementRules,
  isRoutineAnnouncement,
  classifyAnnouncement,
  processNseAnnouncements
} = require('../lib/announcements');

function makeSyntheticBars(count, basePrice = 100) {
  const bars = [];
  for (let i = 0; i < count; i++) {
    bars.push({
      date: `2025-01-${String((i % 28) + 1).padStart(2, '0')}`,
      o: basePrice,
      h: basePrice + 5,
      l: basePrice - 5,
      c: basePrice,
      adjC: basePrice,
      v: 100000
    });
  }
  return bars;
}

test('compute52WBreakoutFlags detects adjusted 252-session highs and lows accurately', () => {
  const bars = makeSyntheticBars(253, 100);
  // Simulate a pre-split historical bar (raw h=200, c=190, adjC=95 => adjFactor=0.5 => adjH=100)
  bars[10] = { date: '2025-02-01', o: 190, h: 200, l: 180, c: 190, adjC: 95, v: 100000 };
  // Today's adjusted high is 106 > prev 252 max adjusted high (105)
  bars[252] = { date: '2026-12-11', o: 102, h: 106, l: 101, c: 105.5, adjC: 105.5, v: 250000 };

  const hiRes = compute52WBreakoutFlags(bars, 252);
  assert.equal(hiRes.isNew52WHigh, true);
  assert.equal(hiRes.isNew52WLow, false);
  assert.equal(hiRes.prev252High, 105);

  // Equal to prev252High must NOT count as strictly exceeding
  bars[252] = { date: '2026-12-11', o: 102, h: 105, l: 100, c: 104, adjC: 104, v: 250000 };
  const eqRes = compute52WBreakoutFlags(bars, 252);
  assert.equal(eqRes.isNew52WHigh, false);

  // Strictly below prev252Low (95) triggers new 52W low
  bars[252] = { date: '2026-12-11', o: 96, h: 97, l: 89.5, c: 90, adjC: 90, v: 250000 };
  const loRes = compute52WBreakoutFlags(bars, 252);
  assert.equal(loRes.isNew52WHigh, false);
  assert.equal(loRes.isNew52WLow, true);
});

test('detectCircuitLimit identifies NSE upper and lower circuit locks without false positives', () => {
  assert.equal(
    detectCircuitLimit([{ o: 105, h: 105, l: 100, c: 105 }], 5.0),
    'UPPER'
  );
  assert.equal(
    detectCircuitLimit([{ o: 90, h: 94, l: 90, c: 90 }], -10.0),
    'LOWER'
  );
  // Up 5.0% but closed well below intraday high -> not locked at circuit
  assert.equal(
    detectCircuitLimit([{ o: 100, h: 108, l: 100, c: 105 }], 5.0),
    null
  );
  // +7.4% is not a standard NSE circuit band
  assert.equal(
    detectCircuitLimit([{ o: 100, h: 107.4, l: 100, c: 107.4 }], 7.4),
    null
  );
});

test('buildHighsLows52WSection and buildVolumeMoversSection sort by volRatio and respect config thresholds', () => {
  const stocks = [
    { symbol: 'ALPHA', name: 'Alpha Ltd', cap: 'Large-Cap', price: 500, chgPct: 6.2, volRatio: 3.4, tradedValCr: 120, dist52Pct: 0, isNew52WHigh: true, isNew52WLow: false, circuitLimit: null },
    { symbol: 'BETA', name: 'Beta Ltd', cap: 'Mid-Cap', price: 200, chgPct: 5.0, volRatio: 5.1, tradedValCr: 45, dist52Pct: 0, isNew52WHigh: true, isNew52WLow: false, circuitLimit: 'UPPER' },
    { symbol: 'GAMMA', name: 'Gamma Ltd', cap: 'Small-Cap', price: 80, chgPct: -7.5, volRatio: 2.8, tradedValCr: 18, dist52Pct: 42, isNew52WHigh: false, isNew52WLow: true, circuitLimit: null },
    { symbol: 'DELTA', name: 'Delta Ltd', cap: 'Large-Cap', price: 1000, chgPct: 4.5, volRatio: 4.0, tradedValCr: 300, dist52Pct: 3, isNew52WHigh: false, isNew52WLow: false, circuitLimit: null }
  ];

  const hl = buildHighsLows52WSection(stocks, '2026-12-11');
  assert.equal(hl.screenedCount, 4);
  assert.equal(hl.highsCount, 2);
  assert.equal(hl.lowsCount, 1);
  assert.equal(hl.highs[0].symbol, 'BETA'); // higher volRatio first
  assert.equal(hl.highs[1].symbol, 'ALPHA');
  assert.equal(hl.lows[0].symbol, 'GAMMA');
  assert.ok(hl.asOf && hl.source);

  const vm = buildVolumeMoversSection(
    stocks,
    { VOLUME_MOVER_MIN_CHG_PCT: 5, VOLUME_MOVER_MIN_VOL_RATIO: 2 },
    '2026-12-11',
    { symbolsWithAnnouncementToday: ['BETA'] }
  );
  assert.equal(vm.gainersCount, 2); // DELTA (4.5%) excluded
  assert.equal(vm.losersCount, 1);
  assert.equal(vm.gainers[0].symbol, 'BETA');
  assert.equal(vm.gainers[0].hasAnnouncementToday, true);
  assert.equal(vm.gainers[0].circuitLimit, 'UPPER');
  assert.equal(vm.gainers[1].hasAnnouncementToday, false);
  assert.equal(vm.losers[0].symbol, 'GAMMA');
  assert.equal(vm.losers[0].status52W, 'New 52W Low');
});

test('validatePulseDerivedSections enforces non-negative counts and universe membership', () => {
  const validData = {
    stocks: [{ symbol: 'RELIANCE' }, { symbol: 'TCS' }],
    highsLows52W: {
      asOf: '2026-12-11T10:00:00.000Z',
      source: 'Yahoo Finance',
      screenedCount: 2,
      highsCount: 1,
      lowsCount: 0,
      highs: [{ symbol: 'RELIANCE' }],
      lows: []
    },
    volumeMovers: {
      asOf: '2026-12-11T10:00:00.000Z',
      source: 'Yahoo Finance',
      gainersCount: 1,
      losersCount: 0,
      gainers: [{ symbol: 'TCS' }],
      losers: []
    },
    announcements: {
      topItems: [{ symbol: 'RELIANCE' }],
      items: [{ symbol: 'RELIANCE' }]
    }
  };
  assert.equal(validatePulseDerivedSections(validData).ok, true);

  // Reject negative count
  const negData = structuredClone(validData);
  negData.highsLows52W.highsCount = -1;
  const negRes = validatePulseDerivedSections(negData);
  assert.equal(negRes.ok, false);
  assert.match(negRes.errors.join(' '), /non-negative integer/i);

  // Reject stock outside universe
  const rogueData = structuredClone(validData);
  rogueData.volumeMovers.gainers.push({ symbol: 'UNKNOWN_CO' });
  const rogueRes = validatePulseDerivedSections(rogueData);
  assert.equal(rogueRes.ok, false);
  assert.match(rogueRes.errors.join(' '), /UNKNOWN_CO/);
});

test('announcements processor keeps screened stocks, drops routine filings, classifies sentiment/type, and preserves verbatim subject', () => {
  const rules = loadAnnouncementRules();
  assert.equal(isRoutineAnnouncement('Trading Window', 'Closure of Trading Window', rules), true);
  assert.equal(isRoutineAnnouncement('Loss of Share Certificates', 'Duplicate share certificate', rules), true);

  const universe = [
    { symbol: 'LT', name: 'Larsen & Toubro Ltd', cap: 'Large-Cap', sector: 'Capital Goods' },
    { symbol: 'XYZ', name: 'XYZ Industries Ltd', cap: 'Small-Cap', sector: 'Chemicals' }
  ];

  const rawItems = [
    {
      symbol: 'LT',
      sm_name: 'Larsen & Toubro Limited',
      desc: 'Awarding of Order / Contract',
      attchmntText: 'Company has bagged a large EPC order from Power Grid Corporation.',
      attchmntFile: 'https://nsearchives.nseindia.com/corporate/LT_order.pdf',
      an_dt: '11-Dec-2026 14:30:00',
      sort_date: '2026-12-11 14:30:00',
      seq_id: '101'
    },
    {
      symbol: 'LT',
      sm_name: 'Larsen & Toubro Limited',
      desc: 'Trading Window',
      attchmntText: 'Intimation of Closure of Trading Window for Q3.',
      attchmntFile: 'https://nsearchives.nseindia.com/corporate/LT_tw.pdf',
      an_dt: '11-Dec-2026 11:00:00',
      sort_date: '2026-12-11 11:00:00',
      seq_id: '102'
    },
    {
      symbol: 'XYZ',
      sm_name: 'XYZ Industries Limited',
      desc: 'Resignation of Auditor',
      attchmntText: 'Intimation regarding resignation of statutory auditor with immediate effect.',
      attchmntFile: 'https://nsearchives.nseindia.com/corporate/XYZ_aud.pdf',
      an_dt: '11-Dec-2026 16:05:00',
      sort_date: '2026-12-11 16:05:00',
      seq_id: '103'
    },
    {
      symbol: 'NOT_IN_UNIVERSE',
      sm_name: 'Micro SME Co',
      desc: 'Awarding of Order',
      attchmntText: 'Won contract worth Rs 5 crore.',
      attchmntFile: 'https://nsearchives.nseindia.com/corporate/SME.pdf',
      an_dt: '11-Dec-2026 15:00:00',
      sort_date: '2026-12-11 15:00:00',
      seq_id: '104'
    }
  ];

  const processed = processNseAnnouncements(rawItems, universe, { sessionDate: '2026-12-11', rules });
  assert.equal(processed.totalCount, 2); // Trading window dropped, NOT_IN_UNIVERSE dropped
  assert.equal(processed.matchedUniverseCount, 3);
  assert.equal(processed.droppedRoutineCount, 1);

  const audItem = processed.items.find(i => i.symbol === 'XYZ');
  assert.equal(audItem.sentiment, 'Red flag');
  assert.equal(audItem.type, 'Management or Auditor change');
  assert.equal(audItem.subject, 'Intimation regarding resignation of statutory auditor with immediate effect.');

  const orderItem = processed.items.find(i => i.symbol === 'LT');
  assert.equal(orderItem.sentiment, 'Good');
  assert.equal(orderItem.type, 'Order or Contract');
  assert.equal(orderItem.subject, 'Company has bagged a large EPC order from Power Grid Corporation.');
  assert.deepEqual(processed.symbolsWithAnnouncementToday.sort(), ['LT', 'XYZ']);

  // Direct classifier check for SEBI penalty -> Red flag + Regulatory or Legal
  const sebiCls = classifyAnnouncement(
    'Action(s) taken or orders passed',
    'SEBI adjudication order imposing penalty of Rs 10 lakh.',
    rules
  );
  assert.equal(sebiCls.sentiment, 'Red flag');
  assert.equal(sebiCls.type, 'Regulatory or Legal');

  // Direct classifier check for GST tax demand -> Bad + Regulatory or Legal
  const gstCls = classifyAnnouncement(
    'Action(s) taken or orders passed',
    'Receipt of GST demand notice from tax authority.',
    rules
  );
  assert.equal(gstCls.sentiment, 'Bad');
  assert.equal(gstCls.type, 'Regulatory or Legal');
});
