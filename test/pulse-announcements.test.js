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

  // Direct classifier check for GST tax demand -> Red flag (regulator action) + Regulatory or Legal
  const gstCls = classifyAnnouncement(
    'Action(s) taken or orders passed',
    'Receipt of GST demand order from tax authority imposing penalty of Rs 45 lakh.',
    rules
  );
  assert.equal(gstCls.sentiment, 'Red flag');
  assert.equal(gstCls.type, 'Regulatory or Legal');
});

test('regression: Cupid Limited WBIDC provisional LOI (Bankim) is Good / Expansion with Provisional note', () => {
  const rules = loadAnnouncementRules();
  const cupidSubject =
    'Cupid Limited has informed the Exchange about Disclosure under Regulation 30 of SEBI LODR, 2015 ' +
    'regarding receipt of Provisional Letter of Intent (LOI) from WBIDC, Government of West Bengal ' +
    'for the allotment of plot measuring 9.287 acres (Plot no. 82) in Rishi Bankim Shilpaudyan, ' +
    'Naihati for setting up of an Integrated Healthcare Manufacturing Unit along with Logistics Hub.';

  const res = classifyAnnouncement('General Updates', cupidSubject, rules);
  assert.equal(res.sentiment, 'Good');
  assert.equal(res.type, 'Expansion');
  assert.equal(res.statusNote, 'Provisional');
  assert.ok(res.notes.includes('Provisional'));

  // Verify end-to-end processNseAnnouncements preserves statusNote and verbatim subject
  const processed = processNseAnnouncements(
    [{
      symbol: 'CUPID',
      sm_name: 'Cupid Limited',
      desc: 'General Updates',
      attchmntText: cupidSubject,
      attchmntFile: 'https://nsearchives.nseindia.com/corporate/CUPID_LOI.pdf',
      an_dt: '11-Dec-2026 19:30:52',
      sort_date: '2026-12-11 19:30:52',
      seq_id: 'cupid-regression-1'
    }],
    [{ symbol: 'CUPID', name: 'Cupid Limited', cap: 'Small-Cap', sector: 'Healthcare' }],
    { sessionDate: '2026-12-11', rules }
  );
  assert.equal(processed.totalCount, 1);
  assert.equal(processed.items[0].sentiment, 'Good');
  assert.equal(processed.items[0].type, 'Expansion');
  assert.equal(processed.items[0].statusNote, 'Provisional');
  assert.equal(processed.items[0].subject, cupidSubject);
});

test('regression: Bank (ICICI/South Indian), Provisional, SRF, SANDHAR, and PATANJALI intimation vs outcome', () => {
  const rules = loadAnnouncementRules();

  // 1. Bank: ICICI Bank Reg 30 disclosure mentioning "SEBI ... of the Bank" must NOT be Red flag
  const icici = classifyAnnouncement(
    'General Updates',
    'ICICI Bank Limited has informed the Exchange about disclosure under Regulation 30 of the SEBI (Listing Obligations and Disclosure Requirements) Regulations, 2015 - priced USD 60 million Senior Unsecured Floating Rate Notes under the Global Medium Term Note Programme of the Bank.',
    rules
  );
  assert.equal(icici.sentiment, 'Neutral');
  assert.equal(icici.type, 'Fund raising');

  // 2. Bank: South Indian Bank Reg 30 SMP change must NOT be Red flag
  const sib = classifyAnnouncement(
    'Outcome of Board Meeting',
    'The South Indian Bank Limited has informed the Exchange- Intimation under Regulation 30 of the SEBI (Listing Obligations and Disclosure Requirements) Regulations, 2015- Change in Senior Management Personnel of the Bank',
    rules
  );
  assert.equal(sib.sentiment, 'Neutral');

  // 3. Provisional: standalone "provisional" must NEVER trigger Red flag
  const prov = classifyAnnouncement('General Updates', 'Provisional quarterly sales update for Q3.', rules);
  assert.notEqual(prov.sentiment, 'Red flag');
  assert.equal(prov.statusNote, 'Provisional');

  // 4. SRF: single Independent Director resignation -> Neutral + "Read the stated reasons"
  const srf = classifyAnnouncement(
    'Change in Director(s)',
    'SRF Limited has informed the Exchange regarding resignation of Mr. Arun Kumar as Independent Director of the Company with effect from December 11, 2026.',
    rules
  );
  assert.equal(srf.sentiment, 'Neutral');
  assert.equal(srf.type, 'Management or Auditor change');
  assert.ok(srf.notes.includes('Read the stated reasons'));

  // 5. SANDHAR: single Independent Director resignation -> Neutral + "Read the stated reasons"
  const sandhar = classifyAnnouncement(
    'Resignation',
    'Sandhar Technologies Limited has informed the Exchange regarding resignation of Ms. Archana Capoor, Non-Executive Independent Director of the Company.',
    rules
  );
  assert.equal(sandhar.sentiment, 'Neutral');
  assert.ok(sandhar.notes.includes('Read the stated reasons'));

  // 6. PATANJALI: Board meeting intimation to consider buyback -> Neutral + Upcoming + date (NOT Good!)
  const patanjaliIntimation = classifyAnnouncement(
    'Board Meeting Intimation',
    'Patanjali Foods Limited has informed the Exchange that a meeting of Board of Directors of the Company is scheduled to be held on December 18, 2026 to consider and approve the proposal for buyback of equity shares and interim dividend.',
    rules
  );
  assert.equal(patanjaliIntimation.sentiment, 'Neutral');
  assert.equal(patanjaliIntimation.type, 'Results or Board meeting');
  assert.equal(patanjaliIntimation.meetingDate, 'December 18, 2026');
  assert.equal(patanjaliIntimation.statusNote, 'Upcoming · December 18, 2026');

  // 7. Contrast: Outcome of Board Meeting approving buyback/dividend/bonus -> Good
  const patanjaliOutcome = classifyAnnouncement(
    'Outcome of Board Meeting',
    'Patanjali Foods Limited has informed the Exchange about Outcome of Board Meeting held on December 18, 2026: the Board of Directors has approved buyback of equity shares worth Rs 500 crore.',
    rules
  );
  assert.equal(patanjaliOutcome.sentiment, 'Good');

  // 8. Settlement of litigation must NOT be tagged Bad or Red flag
  const settle = classifyAnnouncement(
    'Pendency of Litigation(s)/dispute(s) or the outcome impacting the Company',
    'Lupin Limited has informed the Exchange about Settlement of Litigation.',
    rules
  );
  assert.equal(settle.sentiment, 'Neutral');
  assert.equal(settle.type, 'Regulatory or Legal');

  // 9. Strong Red flag phrases must still trigger Red flag
  assert.equal(
    classifyAnnouncement('Updates', 'Intimation of pledge invocation of promoter shares.', rules).sentiment,
    'Red flag'
  );
  assert.equal(
    classifyAnnouncement('Updates', 'Intimation regarding delay in submission of financial results for Q3.', rules).sentiment,
    'Red flag'
  );
  assert.equal(
    classifyAnnouncement('Updates', 'Receipt of show cause notice from regulatory authority.', rules).sentiment,
    'Red flag'
  );
  assert.equal(
    classifyAnnouncement('Updates', 'Resignation of Chief Financial Officer (CFO) of the Company.', rules).sentiment,
    'Red flag'
  );
  assert.equal(
    classifyAnnouncement('Updates', 'Credit rating agency revised rating to CARE D (Issuer Not Cooperating).', rules).sentiment,
    'Red flag'
  );

  // 10. Order value shown ONLY if explicitly present in text
  const orderWithVal = classifyAnnouncement('Awarding of Order', 'Company has won a contract worth Rs 425 crore from NHAI.', rules);
  assert.equal(orderWithVal.sentiment, 'Good');
  assert.equal(orderWithVal.orderValue, 'Rs 425 crore');
  assert.ok(orderWithVal.notes.includes('Value: Rs 425 crore'));

  const orderNoVal = classifyAnnouncement('Awarding of Order', 'Company has won a contract from NHAI for highway maintenance.', rules);
  assert.equal(orderNoVal.sentiment, 'Good');
  assert.equal(orderNoVal.orderValue, null);

  // 11. Audit regressions: CGST/Customs order -> Red flag (NOT Good); Letter of Termination -> Bad (NOT Good); NCD maturity suspension -> Neutral
  const balkris = classifyAnnouncement(
    'Updates',
    "Balkrishna Industries Limited has informed the Exchange regarding 'The Company has received Order from Office of the Commissioner (Appeals), Customs, Central Excise, Service tax and CGST, Jaipur.'.",
    rules
  );
  assert.equal(balkris.sentiment, 'Red flag');
  assert.equal(balkris.type, 'Regulatory or Legal');

  const sepc = classifyAnnouncement(
    'Awarding of order(s)/contract(s)',
    'We hereby inform the Exchange that the Company has received a Letter of Termination from Steel Authority of India Limited (SAIL). Detailed letter is enclosed.',
    rules
  );
  assert.equal(sepc.sentiment, 'Bad');

  const sammaan = classifyAnnouncement(
    'Suspension of Trading',
    'Members of the Exchange are hereby informed that the trading in Non-Convertible Debentures of Sammaan Capital Limited shall be suspended w.e.f. December 11, 2026.',
    rules
  );
  assert.equal(sammaan.sentiment, 'Neutral');
});

test('two or more distinct directors resigning on the same day escalates to Red flag and sorts Red flag -> Bad -> Good -> Neutral', () => {
  const rules = loadAnnouncementRules();
  const universe = [
    { symbol: 'ACME', name: 'Acme Corp', cap: 'Mid-Cap', sector: 'Industrials' },
    { symbol: 'BETA', name: 'Beta Ltd', cap: 'Large-Cap', sector: 'IT' }
  ];
  const rawItems = [
    {
      symbol: 'BETA',
      sm_name: 'Beta Ltd',
      desc: 'Board Meeting Intimation',
      attchmntText: 'Meeting of Board of Directors to be held on 19 Dec 2026 to consider unaudited financial results.',
      an_dt: '11-Dec-2026 18:00:00',
      sort_date: '2026-12-11 18:00:00',
      seq_id: 's1'
    },
    {
      symbol: 'BETA',
      sm_name: 'Beta Ltd',
      desc: 'Awarding of Order',
      attchmntText: 'Company has won a multi-year order worth Rs 250 crore.',
      an_dt: '11-Dec-2026 17:00:00',
      sort_date: '2026-12-11 17:00:00',
      seq_id: 's2'
    },
    {
      symbol: 'BETA',
      sm_name: 'Beta Ltd',
      desc: 'Updates',
      attchmntText: 'Fire broke out at manufacturing plant leading to temporary plant shutdown.',
      an_dt: '11-Dec-2026 16:00:00',
      sort_date: '2026-12-11 16:00:00',
      seq_id: 's3'
    },
    {
      symbol: 'ACME',
      sm_name: 'Acme Corp',
      desc: 'Resignation',
      attchmntText: 'Intimation of resignation of Mr. Rajesh Sharma as Independent Director.',
      an_dt: '11-Dec-2026 10:00:00',
      sort_date: '2026-12-11 10:00:00',
      seq_id: 's4'
    },
    {
      symbol: 'ACME',
      sm_name: 'Acme Corp',
      desc: 'Resignation',
      attchmntText: 'Intimation of resignation of Ms. Neha Verma as Independent Director.',
      an_dt: '11-Dec-2026 15:00:00',
      sort_date: '2026-12-11 15:00:00',
      seq_id: 's5'
    }
  ];

  const processed = processNseAnnouncements(rawItems, universe, { sessionDate: '2026-12-11', rules });
  const acmeItems = processed.items.filter(i => i.symbol === 'ACME');
  assert.equal(acmeItems.length, 2);
  assert.equal(acmeItems[0].sentiment, 'Red flag');
  assert.equal(acmeItems[1].sentiment, 'Red flag');
  assert.equal(acmeItems[0].matchedKeyword, '2+ directors resigned on same day');

  // Strict sentiment sort order: Red flag -> Bad -> Good -> Neutral, newest first within each tier
  assert.deepEqual(
    processed.items.map(i => `${i.sentiment}:${i.id}`),
    ['Red flag:s5', 'Red flag:s4', 'Bad:s3', 'Good:s2', 'Neutral:s1']
  );
  assert.deepEqual(
    processed.topItems.map(i => `${i.sentiment}:${i.id}`),
    ['Red flag:s5', 'Red flag:s4', 'Bad:s3', 'Good:s2', 'Neutral:s1']
  );
});

test('syncAnnouncementsStore merges without overwriting older items, prunes >30d, re-classifies from raw text, and preserves store on failure', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { syncAnnouncementsStore } = require('../lib/announcements');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'me-ann-store-'));
  const storePath = path.join(tmpDir, 'store.json');
  const universe = [{ symbol: 'LT', name: 'Larsen & Toubro', cap: 'Large-Cap', sector: 'Capital Goods' }];

  try {
    // Run 1: initial fetch adds 2 items (one recent, one >30d old)
    const run1 = await syncAnnouncementsStore(universe, {
      storePath,
      now: new Date('2026-12-12T13:30:00.000Z'),
      sessionDate: '2026-12-11',
      fetchRawFn: async () => [
        {
          seq_id: 'id-recent',
          symbol: 'LT',
          sm_name: 'Larsen & Toubro',
          desc: 'Awarding of Order',
          attchmntText: 'Original verbatim text: won order worth Rs 1200 crore.',
          an_dt: '11-Dec-2026 14:00:00',
          sort_date: '2026-12-11 14:00:00'
        },
        {
          seq_id: 'id-stale',
          symbol: 'LT',
          sm_name: 'Larsen & Toubro',
          desc: 'General Updates',
          attchmntText: 'Old announcement from 45 days ago.',
          an_dt: '25-Oct-2026 10:00:00',
          sort_date: '2026-10-25 10:00:00'
        }
      ]
    });
    assert.equal(run1.ok, true);
    assert.equal(run1.prunedCount, 1); // >30d old pruned
    assert.equal(run1.storeCount, 1);
    assert.equal(run1.announcements.items[0].sentiment, 'Good');

    // Run 2: same seq_id with altered text must NOT overwrite older stored item; new seq_id is appended
    const run2 = await syncAnnouncementsStore(universe, {
      storePath,
      now: new Date('2026-12-13T01:00:00.000Z'),
      sessionDate: '2026-12-11',
      fetchRawFn: async () => [
        {
          seq_id: 'id-recent',
          symbol: 'LT',
          sm_name: 'Larsen & Toubro',
          desc: 'Awarding of Order',
          attchmntText: 'MUTATED TEXT THAT MUST NOT OVERWRITE',
          an_dt: '11-Dec-2026 14:00:00',
          sort_date: '2026-12-11 14:00:00'
        },
        {
          seq_id: 'id-new',
          symbol: 'LT',
          sm_name: 'Larsen & Toubro',
          desc: 'Board Meeting Intimation',
          attchmntText: 'Meeting of Board of Directors to be held on 20 Dec 2026 to consider interim dividend.',
          an_dt: '12-Dec-2026 18:00:00',
          sort_date: '2026-12-12 18:00:00'
        }
      ]
    });
    assert.equal(run2.ok, true);
    assert.equal(run2.newAddedCount, 1);
    assert.equal(run2.storeCount, 2);
    const preserved = run2.announcements.items.find(i => i.id === 'id-recent');
    assert.equal(preserved.subject, 'Original verbatim text: won order worth Rs 1200 crore.');

    // Run 3: NSE fetch failure preserves stored announcements and sets unavailableBanner
    const run3 = await syncAnnouncementsStore(universe, {
      storePath,
      now: new Date('2026-12-13T13:30:00.000Z'),
      sessionDate: '2026-12-11',
      fetchRawFn: async () => {
        throw new Error('NSE timeout 503');
      }
    });
    assert.equal(run3.ok, false);
    assert.equal(run3.announcements.status, 'failed');
    assert.equal(run3.announcements.totalCount, 2);
    assert.match(run3.announcements.unavailableBanner, /^Announcements unavailable, last updated /);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});


