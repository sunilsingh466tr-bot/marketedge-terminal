/**
 * MarketEdge Frontend Application
 * Kite-inspired two-pane workspace + Tickertape-inspired screener + wide slide-over Stock panel
 * Zero external JS runtime dependencies — works seamlessly on GitHub Pages and local Express.
 */
(function () {
  'use strict';

  /* ==========================================================================
     1. LUCIDE INLINE SVG ICON REGISTRY
     ========================================================================== */
  const ICONS = {
    'activity': '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    'alert-triangle': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    'bar-chart-2': '<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
    'bookmark': '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    'briefcase': '<rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    'calendar': '<rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
    'check': '<polyline points="20 6 9 17 4 12"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'download': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    'edit-3': '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    'external-link': '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/>',
    'file-text': '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="10" x2="8" y1="9" y2="9"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    'panel-left': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
    'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'settings': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    'sliders': '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
    'star': '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    'table': '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
    'trash-2': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    'arrow-down': '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    'keyboard': '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.001"/><path d="M10 8h.001"/><path d="M14 8h.001"/><path d="M18 8h.001"/><path d="M8 12h.001"/><path d="M12 12h.001"/><path d="M16 12h.001"/><path d="M7 16h10"/>',
    'layout': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
    'shield-alert': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    'sparkles': '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
    'trending-down': '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
    'trending-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    'upload': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'
  };

  function iconSvg(name, extraClass = '') {
    const path = ICONS[name] || ICONS.info;
    return `<span class="ic ${extraClass}"><svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg></span>`;
  }

  function hydrateIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach((el) => {
      const name = el.getAttribute('data-icon');
      const path = ICONS[name];
      if (path) {
        el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
      }
    });
  }

  /* ==========================================================================
     2. APPLICATION STATE & STORAGE
     ========================================================================== */
  const DEFAULT_WATCHLIST = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'BHARTIARTL', 'DIXON', 'BAJFINANCE'];
  const KEY_TOPBAR_INDICES = ['NIFTY_50', 'BANK_NIFTY', 'NIFTY_500', 'NIFTY_IT'];
  const ALL_CAPS = ['Large-Cap', 'Mid-Cap', 'Small-Cap', 'Micro-Cap'];

  const PRESETS = {
    leaders: {
      label: 'Leaders near highs',
      rsMin: 85,
      dist52Max: 15,
      volMin: 0,
      aboveSma: true,
      mcapMin: null,
      mcapMax: null,
      caps: [...ALL_CAPS],
      sectors: []
    },
    breakouts: {
      label: 'Volume breakouts',
      rsMin: 70,
      dist52Max: 20,
      volMin: 1.5,
      aboveSma: true,
      mcapMin: null,
      mcapMax: null,
      caps: [...ALL_CAPS],
      sectors: []
    },
    pullbacks: {
      label: 'Pullbacks in leaders',
      rsMin: 85,
      dist52Max: 25,
      volMin: 0,
      aboveSma: false,
      above200Only: true,
      mcapMin: null,
      mcapMax: null,
      caps: [...ALL_CAPS],
      sectors: []
    },
    all: {
      label: 'All stocks',
      rsMin: 1,
      dist52Max: 100,
      volMin: 0,
      aboveSma: false,
      mcapMin: null,
      mcapMax: null,
      caps: [...ALL_CAPS],
      sectors: []
    }
  };

  const state = {
    debug: new URLSearchParams(window.location.search).get('debug') === '1',
    view: 'pulse',
    pulse: null,
    stocks: [],
    stocksLoaded: false,
    stockBySymbol: new Map(),
    results: null,
    resultBySymbol: new Map(),
    earnings: [],
    earningsBySymbol: new Map(),
    announcements: null,
    announcementsLoaded: false,
    volumeMoversMode: 'gainers',
    announcementsFilter: {
      search: '',
      sentiment: 'material', // Hide Neutral by default (shows Red flag, Bad, Good)
      type: 'all',
      cap: 'all',
      watchlistOnly: false,
      rangeDays: 7
    },
    detailCache: new Map(),
    historyCache: new Map(),
    niftyBars: null,
    liveQuotes: new Map(),
    prevQuotes: new Map(),
    liveAsOfIST: null,
    liveTimer: null,
    watchlist: loadWatchlist(),
    notes: loadNotes(),
    portfolio: loadPortfolio(),
    customPresets: loadCustomPresets(),
    compareList: loadCompareList(),
    portfolioUi: {
      sortBy: 'pnl',
      sortDir: 'desc',
      editingSymbol: null
    },
    sidebarQuery: '',
    activeStockSymbol: null,
    chartState: {
      bars: [],
      tf: '6M',
      showEma21: true,
      showSma50: true,
      showSma200: true,
      showVolMa: true,
      showLevels: true,
      showRsLine: true,
      showRsiPane: true,
      hoverIdx: null,
      dragStartIdx: null,
      dragEndIdx: null,
      isDragging: false,
      rsNewHigh: false
    },
    screener: {
      preset: 'leaders',
      specialFilter: null,
      search: '',
      rsMin: 85,
      dist52Max: 15,
      volMin: 0,
      aboveSma: true,
      above200Only: false,
      mcapMin: null,
      mcapMax: null,
      caps: new Set(ALL_CAPS),
      sectors: new Set(),
      sortBy: 'rs',
      sortDir: 'desc',
      page: 1,
      pageSize: 50,
      viewMode: window.innerWidth <= 768 ? 'cards' : 'table',
      userSetViewMode: false,
      showExtraCols: false
    }
  };

  function loadCustomPresets() {
    try {
      const raw = JSON.parse(localStorage.getItem('marketedge_custom_presets') || '[]');
      return Array.isArray(raw) ? raw.filter((p) => p && p.id && p.label) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCustomPresets() {
    try {
      localStorage.setItem('marketedge_custom_presets', JSON.stringify(state.customPresets));
    } catch (e) {}
  }

  function loadCompareList() {
    try {
      const raw = JSON.parse(localStorage.getItem('marketedge_compare_list') || '[]');
      return Array.isArray(raw) ? raw.slice(0, 4).map((s) => String(s).toUpperCase()) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCompareList() {
    try {
      localStorage.setItem('marketedge_compare_list', JSON.stringify(state.compareList));
    } catch (e) {}
  }

  function loadWatchlist() {
    try {
      const raw = JSON.parse(localStorage.getItem('marketedge_watchlist') || 'null');
      if (Array.isArray(raw) && raw.length > 0) {
        return raw.map((s) => String(s).toUpperCase());
      }
    } catch (e) {}
    return [...DEFAULT_WATCHLIST];
  }

  function saveWatchlist() {
    try {
      localStorage.setItem('marketedge_watchlist', JSON.stringify(state.watchlist));
    } catch (e) {}
  }

  function loadNotes() {
    try {
      const raw = JSON.parse(localStorage.getItem('marketedge_theses') || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }

  function saveNotesToStorage() {
    try {
      localStorage.setItem('marketedge_theses', JSON.stringify(state.notes));
    } catch (e) {}
  }

  function loadPortfolio() {
    try {
      const raw = JSON.parse(localStorage.getItem('marketedge_portfolio') || '[]');
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((h) => h && h.symbol && Number(h.qty) > 0 && Number(h.avgPrice) > 0)
        .map((h) => ({
          symbol: String(h.symbol).trim().toUpperCase(),
          qty: Number(h.qty),
          avgPrice: Number(h.avgPrice),
          updatedAt: h.updatedAt || new Date().toISOString()
        }));
    } catch (e) {
      return [];
    }
  }

  function savePortfolioToStorage() {
    try {
      localStorage.setItem('marketedge_portfolio', JSON.stringify(state.portfolio));
    } catch (e) {}
  }

  const STORAGE_KEY_PORTFOLIO_LAST_EXPORT = 'marketedge_portfolio_last_export';
  const STORAGE_KEY_NOTES_LAST_EXPORT = 'marketedge_notes_last_export';

  function getLastBackupIso(storageKey) {
    try {
      return localStorage.getItem(storageKey) || '';
    } catch (e) {
      return '';
    }
  }

  function recordLastBackup(storageKeys, iso = new Date().toISOString()) {
    try {
      storageKeys.forEach((k) => localStorage.setItem(k, iso));
    } catch (e) {}
    updateBackupStatusIndicators();
  }

  function formatBackupStatus(iso) {
    if (!iso) return 'Not backed up yet';
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Not backed up yet';
    const datePart = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const timePart = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
    return `Last backup: ${datePart}, ${timePart}`;
  }

  function updateBackupStatusIndicators() {
    const notesEl = document.getElementById('notes-backup-status');
    if (notesEl) {
      const iso = getLastBackupIso(STORAGE_KEY_NOTES_LAST_EXPORT);
      notesEl.textContent = formatBackupStatus(iso);
    }
    const pfEl = document.getElementById('portfolio-backup-status');
    if (pfEl) {
      const iso = getLastBackupIso(STORAGE_KEY_PORTFOLIO_LAST_EXPORT);
      pfEl.textContent = formatBackupStatus(iso);
    }
  }

  function getHolding(symbol) {
    const sym = String(symbol || '').trim().toUpperCase();
    return state.portfolio.find((h) => h.symbol === sym) || null;
  }

  /* ==========================================================================
     3. FORMATTERS, HELPERS & IST CALENDAR
     ========================================================================== */
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeSym(symbol) {
    return String(symbol || '').trim().replace(/[^A-Za-z0-9_-]/g, '_');
  }

  function fmtNum(val, dec = 2) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    return Number(val).toLocaleString('en-IN', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec
    });
  }

  function fmtPrice(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    return '₹' + fmtNum(val, 2);
  }

  function fmtSigned(val, dec = 2, suffix = '') {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    const n = Number(val);
    const sign = n > 0 ? '+' : '';
    return `${sign}${n.toFixed(dec)}${suffix}`;
  }

  function fmtCr(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    const n = Number(val);
    const abs = Math.abs(n);
    const sign = n < 0 ? '-' : '';
    if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)}L Cr`;
    return `${sign}₹${Math.round(abs).toLocaleString('en-IN')} Cr`;
  }

  function fmtSignedCr(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    const n = Number(val);
    const sign = n > 0 ? '+' : n < 0 ? '-' : '';
    return `${sign}₹${Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr`;
  }

  function fmtDateShort(iso) {
    if (!iso) return '—';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
    if (!m) return String(iso);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${m[3]} ${months[Number(m[2]) - 1]} ${m[1]}`;
  }

  function toSentenceCaseName(name) {
    if (!name) return '';
    // Keep known index acronyms crisp while converting shouty ALL-CAPS index labels to clean sentence case
    const map = {
      'NIFTY 50': 'Nifty 50',
      'NIFTY 500': 'Nifty 500',
      'BANK NIFTY': 'Bank Nifty',
      'NIFTY IT': 'Nifty IT',
      'NIFTY AUTO': 'Nifty Auto',
      'NIFTY PSU BANK': 'Nifty PSU Bank',
      'NIFTY REALTY': 'Nifty Realty',
      'NIFTY MIDCAP 150': 'Nifty Midcap 150',
      'NIFTY SMALLCAP 250': 'Nifty Smallcap 250',
      'NIFTY MICROCAP 250': 'Nifty Microcap 250'
    };
    const key = String(name).trim().toUpperCase();
    return map[key] || name;
  }

  function getISTParts(date = new Date()) {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false
    });
    const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
    return {
      isoDate: `${parts.year}-${parts.month}-${parts.day}`,
      hour: Number(parts.hour),
      minute: Number(parts.minute),
      mins: Number(parts.hour) * 60 + Number(parts.minute),
      weekday: parts.weekday,
      hhmm: `${parts.hour}:${parts.minute}`
    };
  }

  function isMarketOpenIST(date = new Date()) {
    const p = getISTParts(date);
    if (p.weekday === 'Sat' || p.weekday === 'Sun') return false;
    return p.mins >= 9 * 60 + 15 && p.mins <= 15 * 60 + 30;
  }

  const NSE_HOLIDAYS_SET = new Set([
    '2025-02-26', '2025-03-14', '2025-03-31', '2025-04-10', '2025-04-14',
    '2025-04-18', '2025-05-01', '2025-08-15', '2025-08-27', '2025-10-02',
    '2025-10-21', '2025-10-22', '2025-11-05', '2025-12-25',
    '2026-01-26', '2026-03-03', '2026-03-26', '2026-03-31', '2026-04-03',
    '2026-04-14', '2026-05-01', '2026-05-28', '2026-06-26', '2026-09-14',
    '2026-10-02', '2026-10-20', '2026-11-10', '2026-11-24', '2026-12-25'
  ]);

  function getExpectedLatestSessionIST(date = new Date()) {
    const p = getISTParts(date);
    const d = new Date(`${p.isoDate}T12:00:00Z`);
    const isHoliday = NSE_HOLIDAYS_SET.has(p.isoDate);
    // If trading day and before 15:45 IST, latest completed EOD is previous trading day
    if (p.weekday !== 'Sat' && p.weekday !== 'Sun' && !isHoliday && p.mins < 15 * 60 + 45) {
      d.setUTCDate(d.getUTCDate() - 1);
    }
    let guard = 0;
    while (guard < 30 && (d.getUTCDay() === 0 || d.getUTCDay() === 6 || NSE_HOLIDAYS_SET.has(d.toISOString().slice(0, 10)))) {
      d.setUTCDate(d.getUTCDate() - 1);
      guard++;
    }
    return d.toISOString().slice(0, 10);
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function triggerFlash(key, direction) {
    if (!direction) return;
    const cls = direction === 'up' ? 'flash-up' : 'flash-down';
    document.querySelectorAll(`[data-flash-key="${CSS.escape(key)}"]`).forEach((el) => {
      el.classList.remove('flash-up', 'flash-down');
      void el.offsetWidth;
      el.classList.add(cls);
    });
  }

  function getDisplayQuote(yahooSym, fallbackPrice, fallbackChgPct) {
    const q = state.liveQuotes.get(yahooSym);
    if (q && typeof q.price === 'number') {
      return {
        price: q.price,
        chgPct: typeof q.chgPct === 'number' ? q.chgPct : fallbackChgPct,
        isLive: true
      };
    }
    return { price: fallbackPrice, chgPct: fallbackChgPct, isLive: false };
  }

  /* ==========================================================================
     4. ACCESSIBLE FLOATING TOOLTIP CONTROLLER
     ========================================================================== */
  function initTooltips() {
    const popover = document.getElementById('tip-popover');
    if (!popover) return;
    let activeTarget = null;

    function showTip(target) {
      const text = target.getAttribute('data-tip');
      if (!text) return;
      activeTarget = target;
      popover.textContent = text;
      popover.classList.add('visible');
      const rect = target.getBoundingClientRect();
      const pw = popover.offsetWidth || 260;
      const ph = popover.offsetHeight || 60;
      let left = rect.left + rect.width / 2 - pw / 2;
      left = Math.max(12, Math.min(window.innerWidth - pw - 12, left));
      let top = rect.bottom + 8;
      if (top + ph > window.innerHeight - 12) {
        top = Math.max(12, rect.top - ph - 8);
      }
      popover.style.left = `${left}px`;
      popover.style.top = `${top}px`;
    }

    function hideTip() {
      activeTarget = null;
      popover.classList.remove('visible');
    }

    document.addEventListener('mouseover', (e) => {
      const btn = e.target.closest('[data-tip]');
      if (btn) showTip(btn);
      else if (activeTarget && !e.target.closest('#tip-popover')) hideTip();
    });
    document.addEventListener('focusin', (e) => {
      const btn = e.target.closest('[data-tip]');
      if (btn) showTip(btn);
    });
    document.addEventListener('focusout', (e) => {
      if (e.target.closest('[data-tip]')) hideTip();
    });
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tip][role="button"]');
      if (btn) {
        e.stopPropagation();
        if (activeTarget === btn && popover.classList.contains('visible')) {
          hideTip();
        } else {
          showTip(btn);
        }
        return;
      }
      if (activeTarget && !e.target.closest('[data-tip]') && !e.target.closest('#tip-popover')) {
        hideTip();
      }
    });
    window.addEventListener('scroll', hideTip, true);
  }

  /* ==========================================================================
     5. PROGRESSIVE STATIC DATA LOADER & LIVE QUOTE POLLER
     ========================================================================== */
  const inflightJsonFetches = new Map();
  let inflightLoadAllPromise = null;

  async function fetchJson(relativePath, bypassCache = false) {
    const cacheKey = `${relativePath}|${bypassCache ? 'fresh' : 'default'}`;
    if (inflightJsonFetches.has(cacheKey)) {
      return inflightJsonFetches.get(cacheKey);
    }
    const url = bypassCache ? `${relativePath}?t=${Date.now()}` : relativePath;
    const req = fetch(url, { cache: bypassCache ? 'no-store' : 'default' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${relativePath}`);
        return res.json();
      })
      .finally(() => {
        inflightJsonFetches.delete(cacheKey);
      });
    inflightJsonFetches.set(cacheKey, req);
    return req;
  }

  async function loadAllData(forceReload = false) {
    if (inflightLoadAllPromise) {
      return inflightLoadAllPromise;
    }

    inflightLoadAllPromise = (async () => {
      let pulseData = null;
      let fallbackMarket = null;

      // Kick off pulse, screener, and results once in parallel (single fetch each, zero waterfall)
      const pulsePromise = fetchJson('data/pulse.json', forceReload);
      const screenerPromise = fetchJson('data/screener.json', forceReload);
      const resultsPromise = fetchJson('data/results.json', forceReload);
      // Prevent unhandled rejection if pulse fails and falls back to monolithic market.json
      screenerPromise.catch(() => {});
      resultsPromise.catch(() => {});

      try {
        pulseData = await pulsePromise;
      } catch (e) {
        // Fallback to monolithic market.json if split pulse.json is unavailable
        try {
          fallbackMarket = await fetchJson('data/market.json', forceReload);
          pulseData = {
            meta: fallbackMarket.meta,
            indices: fallbackMarket.indices,
            fiiDii: fallbackMarket.fiiDii,
            breadth: fallbackMarket.breadth,
            highsLows52W: fallbackMarket.highsLows52W || null,
            volumeMovers: fallbackMarket.volumeMovers || null,
            announcements: fallbackMarket.announcements || null,
            sectorRotation: fallbackMarket.sectorRotation || null,
            bullets: fallbackMarket.bullets
          };
          if (fallbackMarket.announcements) {
            state.announcements = fallbackMarket.announcements;
            state.announcementsLoaded = true;
          }
        } catch (err2) {
          renderUnavailableBanner(err2.message);
          return;
        }
      }

      if (forceReload) {
        state.announcementsLoaded = false;
      }

      state.pulse = pulseData;
      renderFreshnessBar();
      renderTopbarTickers();
      renderHomepagePulse();
      if (state.view === 'announcements') {
        ensureAnnouncementsLoaded(forceReload);
      }

      const [screenerRes, resultsRes] = await Promise.allSettled([
        fallbackMarket ? Promise.resolve({ stocks: fallbackMarket.stocks, meta: fallbackMarket.meta }) : screenerPromise,
        fallbackMarket ? Promise.resolve({ results: fallbackMarket.results, earningsRadar: fallbackMarket.earningsRadar }) : resultsPromise
      ]);

      if (screenerRes.status === 'fulfilled' && Array.isArray(screenerRes.value?.stocks)) {
        state.stocks = screenerRes.value.stocks;
        state.stocksLoaded = true;
        state.stockBySymbol.clear();
        for (const s of state.stocks) {
          state.stockBySymbol.set(s.symbol, s);
        }
        populateSectorFilterList();
        renderFreshnessBar();
        renderWatchlist();
        renderBreadthDmaStats();
        renderSectorChips();
        renderRsLeaders();
        renderMorningBriefing();
        renderScreener();
        renderPortfolioView();
        renderNotesView();
      } else {
        state.stocksLoaded = true;
        renderWatchlist();
      }

      if (resultsRes.status === 'fulfilled' && resultsRes.value) {
        const rawResults = resultsRes.value.results || { items: [] };
        const dedupedItems = [];
        state.resultBySymbol.clear();
        for (const r of (rawResults.items || [])) {
          if (!r || !r.symbol || state.resultBySymbol.has(r.symbol)) continue;
          state.resultBySymbol.set(r.symbol, r);
          dedupedItems.push(r);
        }
        state.results = { ...rawResults, items: dedupedItems };
        state.earnings = resultsRes.value.earningsRadar?.items || [];
        state.earningsBySymbol.clear();
        for (const e of state.earnings) {
          if (!state.earningsBySymbol.has(e.symbol)) {
            state.earningsBySymbol.set(e.symbol, e);
          }
        }
        renderMorningBriefing();
        renderResultsView();
        renderEarningsView();
      }

      // Handle deep link hash (#/stock/SYMBOL) if present
      handleHashRoute();

      // Start intraday delayed live quote polling if market is open or worker configured
      startLivePolling();
    })().finally(() => {
      inflightLoadAllPromise = null;
    });

    return inflightLoadAllPromise;
  }

  function renderUnavailableBanner(errMsg) {
    const banner = document.getElementById('stale-banner');
    const txt = document.getElementById('stale-banner-text');
    if (banner && txt) {
      txt.textContent = `Unable to load market snapshot (${errMsg}).`;
      banner.classList.add('visible');
    }
  }

  function resolveWorkerBaseUrl() {
    try {
      const saved = (localStorage.getItem('marketedge_worker_url') || '').trim().replace(/\/+$/, '');
      if (saved) return saved;
    } catch (e) {}
    const metaWorker = (state.pulse?.meta?.workerUrl || '').trim().replace(/\/+$/, '');
    if (metaWorker) return metaWorker;
    // Use local Express proxy when running on localhost or Cloud Run preview
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname.endsWith('.run.app')) {
      return '/api/worker';
    }
    return '';
  }

  function startLivePolling() {
    clearInterval(state.liveTimer);
    const workerBase = resolveWorkerBaseUrl();
    if (!workerBase) return;
    if (isMarketOpenIST()) {
      pollLiveQuotes();
    }
    const intervalMs = Math.max(20000, Number(state.pulse?.meta?.livePollIntervalMs || 25000));
    state.liveTimer = setInterval(() => {
      if (isMarketOpenIST()) {
        pollLiveQuotes();
      } else if (state.liveAsOfIST) {
        state.liveAsOfIST = null;
        renderFreshnessBar();
      }
    }, intervalMs);
  }

  async function pollLiveQuotes() {
    const workerBase = resolveWorkerBaseUrl();
    if (!workerBase) return;
    const symbols = new Set();
    (state.pulse?.indices || []).forEach((idx) => {
      if (idx.yahooSymbol) symbols.add(idx.yahooSymbol);
    });
    state.portfolio.forEach((h) => {
      const s = state.stockBySymbol.get(h.symbol);
      symbols.add(s?.yahooSymbol || `${h.symbol}.NS`);
    });
    state.watchlist.forEach((sym) => {
      const s = state.stockBySymbol.get(sym);
      if (s?.yahooSymbol) symbols.add(s.yahooSymbol);
    });
    if (state.activeStockSymbol) {
      const s = state.stockBySymbol.get(state.activeStockSymbol);
      if (s?.yahooSymbol) symbols.add(s.yahooSymbol);
    }
    const symList = Array.from(symbols).slice(0, 80);
    if (symList.length === 0) return;

    try {
      const res = await fetch(`${workerBase}/quotes?symbols=${encodeURIComponent(symList.join(','))}`);
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.quotes) return;

      const changed = [];
      for (const [ySym, q] of Object.entries(data.quotes)) {
        if (typeof q?.price !== 'number') continue;
        const prev = state.liveQuotes.get(ySym)?.price ?? state.prevQuotes.get(ySym);
        if (typeof prev === 'number' && prev !== q.price) {
          changed.push({ ySym, dir: q.price > prev ? 'up' : 'down' });
        }
        state.prevQuotes.set(ySym, q.price);
        state.liveQuotes.set(ySym, {
          price: q.price,
          chgPct: typeof q.chgPct === 'number' ? q.chgPct : q.regularMarketChangePercent
        });
      }

      state.liveAsOfIST = data.asOfIST || getISTParts().hhmm + ' IST';
      renderFreshnessBar();
      renderTopbarTickers();
      renderWatchlist();
      renderIndexCards();
      if (state.view === 'screener') renderScreener();
      if (state.view === 'portfolio') renderPortfolioView();
      if (state.activeStockSymbol) updateStockPanelHeaderPrice();

      // Trigger crisp green/red flash on every updated price element
      changed.forEach(({ ySym, dir }) => triggerFlash(ySym, dir));
    } catch (e) {
      // Quietly fall back to EOD snapshot
    }
  }

  /* ==========================================================================
     6. GLOBAL FRESHNESS BAR & TOP BAR TICKERS
     ========================================================================== */
  function renderFreshnessBar() {
    const meta = state.pulse?.meta || {};
    const dot = document.getElementById('freshness-dot');
    const statusEl = document.getElementById('freshness-status');
    const uniEl = document.getElementById('freshness-universe');
    const diagEl = document.getElementById('freshness-diagnostics');
    const footerMeta = document.getElementById('footer-session-meta');
    const staleBanner = document.getElementById('stale-banner');
    const staleText = document.getElementById('stale-banner-text');

    const sessionDate = meta.sessionDate;
    const expected = getExpectedLatestSessionIST();
    const isStale = Boolean(sessionDate && sessionDate < expected);

    if (staleBanner && staleText) {
      if (isStale) {
        staleText.textContent = `Stale data — snapshot session is ${fmtDateShort(sessionDate)}, behind latest NSE session ${fmtDateShort(expected)}.`;
        staleBanner.classList.add('visible');
      } else {
        staleBanner.classList.remove('visible');
      }
    }

    if (dot) {
      dot.className = 'live-dot ' + (state.liveAsOfIST ? 'is-live' : 'is-eod');
    }

    if (statusEl) {
      if (state.liveAsOfIST) {
        statusEl.innerHTML = `<strong style="color:var(--text);">Live (delayed) · ${esc(state.liveAsOfIST)}</strong> · EOD base ${esc(fmtDateShort(sessionDate))}`;
      } else {
        statusEl.innerHTML = `<strong style="color:var(--text);">End of day · ${esc(fmtDateShort(sessionDate))}</strong>`;
      }
    }

    const totalLoaded = state.stocks.length || meta.universeCount || 0;
    if (uniEl && totalLoaded) {
      uniEl.textContent = `· ${totalLoaded.toLocaleString('en-IN')} liquid NSE stocks (MCap ≥ ₹1,000 Cr)`;
    }
    const sideNote = document.getElementById('sidebar-universe-note');
    if (sideNote && totalLoaded) {
      sideNote.textContent = `${totalLoaded.toLocaleString('en-IN')} NSE stocks`;
    }

    if (diagEl) {
      const skipped = meta.skippedCount ?? (meta.skippedSymbols?.length || 0);
      const failed = meta.failedCount ?? (meta.failedSymbols?.length || 0);
      diagEl.textContent = `· ${skipped} skipped, ${failed} failed`;
    }

    if (footerMeta && sessionDate) {
      footerMeta.textContent = `Session ${fmtDateShort(sessionDate)}`;
    }
  }

  function renderTopbarTickers() {
    const container = document.getElementById('topbar-tickers');
    const indices = state.pulse?.indices || [];
    if (!container || indices.length === 0) return;

    const picked = KEY_TOPBAR_INDICES
      .map((k) => indices.find((i) => i.key === k))
      .filter(Boolean);

    container.innerHTML = picked.map((idx) => {
      const q = getDisplayQuote(idx.yahooSymbol, idx.price, idx.chgPct);
      const cls = q.chgPct > 0 ? 'up' : q.chgPct < 0 ? 'down' : 'muted';
      return `
        <span class="ticker-pill" data-flash-key="${esc(idx.yahooSymbol)}">
          <span class="ticker-name">${esc(toSentenceCaseName(idx.name))}</span>
          <span class="ticker-val num">${fmtNum(q.price, 2)}</span>
          <span class="ticker-chg num ${cls}">${fmtSigned(q.chgPct, 2, '%')}</span>
        </span>
      `;
    }).join('');
  }

  /* ==========================================================================
     7. LEFT PANE: INSTANT SEARCH & KITE-STYLE WATCHLIST
     ========================================================================== */
  function toggleWatchlist(symbol, evt) {
    if (evt) evt.stopPropagation();
    const sym = String(symbol || '').toUpperCase();
    if (!sym) return;
    const idx = state.watchlist.indexOf(sym);
    if (idx >= 0) {
      state.watchlist.splice(idx, 1);
      showToast(`Removed ${sym} from watchlist`);
    } else {
      state.watchlist.unshift(sym);
      showToast(`Added ${sym} to watchlist`);
    }
    saveWatchlist();
    renderWatchlist();
    if (state.view === 'screener') renderScreener();
    if (state.activeStockSymbol === sym) updateStockPanelHeaderPrice();
  }

  function renderWatchlist() {
    const container = document.getElementById('watchlist-container');
    const labelEl = document.getElementById('sidebar-list-label');
    const countEl = document.getElementById('sidebar-list-count');
    if (!container) return;

    const q = state.sidebarQuery.trim().toLowerCase();

    if (!state.stocksLoaded && !q) {
      const skelCount = Math.min(Math.max(state.watchlist.length || 6, 4), 10);
      if (labelEl) labelEl.textContent = 'Watchlist';
      if (countEl) countEl.textContent = 'Loading…';
      container.innerHTML = `<div class="watch-skel-list">${'<div class="skel skel-line"></div>'.repeat(skelCount)}</div>`;
      return;
    }

    let rows = [];

    if (q) {
      rows = state.stocks.filter((s) =>
        s.symbol.toLowerCase().includes(q) ||
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.sector && s.sector.toLowerCase().includes(q))
      ).slice(0, 40);
      if (labelEl) labelEl.textContent = 'Search results';
      if (countEl) countEl.textContent = `${rows.length} shown`;
    } else {
      rows = state.watchlist
        .map((sym) => state.stockBySymbol.get(sym))
        .filter(Boolean);
      if (labelEl) labelEl.textContent = 'Watchlist';
      if (countEl) countEl.textContent = `${rows.length} ${rows.length === 1 ? 'stock' : 'stocks'}`;
    }

    if (rows.length === 0) {
      container.innerHTML = `
        <div style="padding:24px 16px;text-align:center;color:var(--text-muted);font-size:12px;">
          ${q ? 'No matching NSE stocks found.' : 'Your watchlist is empty. Search above to pin stocks.'}
        </div>
      `;
      return;
    }

    const pinnedSet = new Set(state.watchlist);
    const heldSet = new Set(state.portfolio.map((h) => h.symbol));
    container.innerHTML = rows.map((s) => {
      const live = getDisplayQuote(s.yahooSymbol, s.price, s.chgPct);
      const cls = live.chgPct > 0 ? 'up' : live.chgPct < 0 ? 'down' : 'muted';
      const isPinned = pinnedSet.has(s.symbol);
      const isHeld = heldSet.has(s.symbol);
      const isActive = state.activeStockSymbol === s.symbol;
      return `
        <div class="watch-row ${isActive ? 'active-stock' : ''}" data-open-stock="${esc(s.symbol)}">
          <div class="watch-info">
            <div class="watch-sym">
              <span>${esc(s.symbol)}</span>
              <span class="pill num" style="padding:0 6px;font-size:12px;">RS ${s.rs ?? '—'}</span>
              ${isHeld ? `<span class="pill" style="padding:0 6px;font-size:12px;">Held</span>` : ''}
            </div>
            <div class="watch-name">${esc(s.name)}</div>
          </div>
          <div class="watch-price-col num" data-flash-key="${esc(s.yahooSymbol)}">
            <div class="watch-price">${fmtNum(live.price, 2)}</div>
            <div class="watch-chg ${cls}">${fmtSigned(live.chgPct, 2, '%')}</div>
          </div>
          <button type="button" class="watch-action-btn ${isPinned ? 'pinned' : ''}" data-toggle-watch="${esc(s.symbol)}" title="${isPinned ? 'Remove from watchlist' : 'Add to watchlist'}" aria-label="${isPinned ? 'Remove' : 'Add'} ${esc(s.symbol)}">
            ${iconSvg(isPinned ? (q ? 'check' : 'x') : 'plus', 'ic-sm')}
          </button>
        </div>
      `;
    }).join('');
  }

  /* ==========================================================================
     8. HOMEPAGE (MARKET PULSE)
     ========================================================================== */
  function renderHomepagePulse() {
    renderMarketHeadline();
    renderMorningBriefing();
    renderIndexCards();
    renderHighsLows52W();
    renderVolumeMovers();
    renderPulseAnnouncements();
    renderBreadthPanel();
    renderFiiDiiChart();
  }

  function renderHighsLows52W() {
    const panel = document.getElementById('highs-lows-52w-panel');
    const metaEl = document.getElementById('hl52w-meta-line');
    const badgeEl = document.getElementById('hl52w-screened-badge');
    if (!panel) return;

    const hl = state.pulse?.highsLows52W;
    if (!hl) {
      if (metaEl) metaEl.textContent = '52-week breakout summary unavailable in current snapshot.';
      panel.innerHTML = `<div class="card" style="grid-column:1/-1;"><span class="muted">No 52-week high/low summary in this snapshot.</span></div>`;
      return;
    }

    const screened = Number(hl.screenedCount ?? state.stocks.length ?? 0);
    if (metaEl) {
      metaEl.textContent = `As of ${hl.asOfDisplay || hl.sessionDate || '—'} · Source: ${hl.source || 'Yahoo Finance Adjusted OHLCV'}`;
    }
    if (badgeEl) {
      badgeEl.textContent = `among ${screened.toLocaleString('en-IN')} screened stocks`;
    }

    const renderListCard = (title, count, items, specialKey, emptyLabel) => {
      const rowsHtml = (items || []).length === 0
        ? `<div class="muted" style="padding:12px 0;font-size:13px;">${esc(emptyLabel)}</div>`
        : `
          <div style="overflow-x:auto;">
            <table class="compact-data-table">
              <thead>
                <tr>
                  <th>Stock</th>
                  <th class="num-col">Price</th>
                  <th class="num-col">Change %</th>
                  <th class="num-col">Vol ratio</th>
                </tr>
              </thead>
              <tbody>
                ${items.map((s) => {
                  const chgCls = (s.chgPct ?? 0) > 0 ? 'up' : (s.chgPct ?? 0) < 0 ? 'down' : 'muted';
                  const arrow = (s.chgPct ?? 0) > 0 ? '▲ ' : (s.chgPct ?? 0) < 0 ? '▼ ' : '';
                  const circTag = s.circuitLimit === 'UPPER'
                    ? '<span class="pill pill-compact">UC</span>'
                    : s.circuitLimit === 'LOWER'
                      ? '<span class="pill pill-compact">LC</span>'
                      : '';
                  return `
                    <tr data-open-stock="${esc(s.symbol)}" style="cursor:pointer;">
                      <td>
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                          <strong>${esc(s.symbol)}</strong>
                          <span class="pill pill-compact">${esc(s.cap || '—')}</span>
                          ${circTag}
                        </div>
                      </td>
                      <td class="num-col num">${fmtPrice(s.price)}</td>
                      <td class="num-col num ${chgCls}">${arrow}${fmtSigned(s.chgPct, 2, '%')}</td>
                      <td class="num-col num">${s.volRatio != null ? `${Number(s.volRatio).toFixed(2)}x` : '—'}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;

      return `
        <div class="card">
          <div class="hl52-card-head">
            <div class="hl52-title-row">
              <span>${esc(title)}</span>
              <span class="pill num">${Number(count || 0).toLocaleString('en-IN')}</span>
            </div>
            <button type="button" class="btn btn-sm" data-screener-special="${esc(specialKey)}">
              <span>View all in screener</span>
              ${iconSvg('chevron-right', 'ic-sm')}
            </button>
          </div>
          ${rowsHtml}
        </div>
      `;
    };

    panel.innerHTML =
      renderListCard(
        'New 52W highs',
        hl.highsCount,
        hl.highs || [],
        'new52wHigh',
        'No screened stocks set a new 252-session adjusted high today.'
      ) +
      renderListCard(
        'New 52W lows',
        hl.lowsCount,
        hl.lows || [],
        'new52wLow',
        'No screened stocks set a new 252-session adjusted low today.'
      );
  }

  function renderVolumeMovers() {
    const wrap = document.getElementById('volume-movers-wrap');
    const metaEl = document.getElementById('vol-movers-meta-line');
    const gCountEl = document.getElementById('vm-gainers-count');
    const lCountEl = document.getElementById('vm-losers-count');
    const btnGain = document.getElementById('btn-vm-gainers');
    const btnLose = document.getElementById('btn-vm-losers');
    const btnAll = document.getElementById('btn-vm-view-all');
    if (!wrap) return;

    const vm = state.pulse?.volumeMovers;
    if (!vm) {
      if (metaEl) metaEl.textContent = 'Volume movers summary unavailable in current snapshot.';
      wrap.innerHTML = `<div style="padding:16px;" class="muted">No volume movers data in this snapshot.</div>`;
      return;
    }

    const mode = state.volumeMoversMode === 'losers' ? 'losers' : 'gainers';
    const minChg = vm.thresholds?.minChgPct ?? 5;
    const minVol = vm.thresholds?.minVolRatio ?? 2;

    if (metaEl) {
      const ruleTxt = mode === 'gainers'
        ? `Day move ≥ +${minChg}% & vol ≥ ${minVol}x 20D avg`
        : `Day move ≤ -${minChg}% & vol ≥ ${minVol}x 20D avg`;
      metaEl.textContent = `${ruleTxt} · As of ${vm.asOfDisplay || vm.sessionDate || '—'} · Source: ${vm.source || 'Yahoo Finance OHLCV'}`;
    }
    if (gCountEl) gCountEl.textContent = String(vm.gainersCount ?? 0);
    if (lCountEl) lCountEl.textContent = String(vm.losersCount ?? 0);
    if (btnGain) btnGain.classList.toggle('active', mode === 'gainers');
    if (btnLose) btnLose.classList.toggle('active', mode === 'losers');
    if (btnAll) {
      btnAll.dataset.screenerSpecial = mode === 'gainers' ? 'volMoversGainers' : 'volMoversLosers';
    }

    const todayAnnSet = new Set(state.pulse?.announcements?.symbolsWithAnnouncementToday || []);
    const rows = mode === 'gainers' ? (vm.gainers || []) : (vm.losers || []);
    if (rows.length === 0) {
      wrap.innerHTML = `<div style="padding:18px;" class="muted">No screened stocks met the ${mode === 'gainers' ? `≥ +${minChg}%` : `≤ -${minChg}%`} and ≥ ${minVol}x volume threshold in this session.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Stock</th>
            <th class="num-col">Price</th>
            <th class="num-col">Change %</th>
            <th class="num-col">Vol ratio</th>
            <th class="num-col">Traded value</th>
            <th>52W status</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((s) => {
            const chgCls = (s.chgPct ?? 0) > 0 ? 'up' : (s.chgPct ?? 0) < 0 ? 'down' : 'muted';
            const arrow = (s.chgPct ?? 0) > 0 ? '▲ ' : (s.chgPct ?? 0) < 0 ? '▼ ' : '';
            const circTag = s.circuitLimit === 'UPPER'
              ? '<span class="pill pill-compact">Upper circuit</span>'
              : s.circuitLimit === 'LOWER'
                ? '<span class="pill pill-compact">Lower circuit</span>'
                : '';
            const hasAnn = Boolean(s.hasAnnouncementToday || todayAnnSet.has(s.symbol));
            const annBtn = hasAnn
              ? `<button type="button" class="ann-badge-btn" data-ann-symbol="${esc(s.symbol)}" title="Has official NSE corporate announcement today — view filing" aria-label="${esc(s.symbol)} has corporate announcement today">${iconSvg('file-text', 'ic-sm')}<span>Filing</span></button>`
              : '';
            return `
              <tr data-open-stock="${esc(s.symbol)}">
                <td>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <strong>${esc(s.symbol)}</strong>
                    <span class="pill pill-compact">${esc(s.cap || '—')}</span>
                    ${circTag}
                    ${annBtn}
                  </div>
                  <div class="muted" style="font-size:12px;">${esc(s.name || '')}</div>
                </td>
                <td class="num-col num">${fmtPrice(s.price)}</td>
                <td class="num-col num ${chgCls}">${arrow}${fmtSigned(s.chgPct, 2, '%')}</td>
                <td class="num-col num">${s.volRatio != null ? `${Number(s.volRatio).toFixed(2)}x` : '—'}</td>
                <td class="num-col num">₹${fmtNum(s.tradedValCr ?? 0, 1)} Cr</td>
                <td><span class="pill pill-compact num">${esc(s.status52W || '—')}</span></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  const ANN_SENTIMENT_RANK = { 'Red flag': 0, Bad: 1, Good: 2, Neutral: 3 };

  function sortAnnouncementItems(items) {
    return [...items].sort((a, b) => {
      const ra = ANN_SENTIMENT_RANK[a.sentiment] ?? 3;
      const rb = ANN_SENTIMENT_RANK[b.sentiment] ?? 3;
      if (ra !== rb) return ra - rb;
      return String(b.timestampIso || '').localeCompare(String(a.timestampIso || ''));
    });
  }

  function getIstDateIsoOffset(daysAgo = 0) {
    const istMs = Date.now() + 5.5 * 60 * 60 * 1000 - (daysAgo * 24 * 60 * 60 * 1000);
    const d = new Date(istMs);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function formatIstLabel(val) {
    if (!val) return '—';
    const s = String(val).trim();
    return /\bIST$/i.test(s) ? s : `${s} IST`;
  }

  function renderAnnouncementCard(item) {
    const sentiment = item.sentiment || 'Neutral';
    const sentCls = sentiment === 'Red flag' ? 'pill pill-compact pill-warn' : 'pill pill-compact';
    const notesList = Array.isArray(item.notes) && item.notes.length
      ? item.notes
      : (item.statusNote ? [item.statusNote] : []);
    const notePills = notesList.map((n) => {
      const isWarnNote = String(n).toLowerCase() === 'provisional';
      return `<span class="pill pill-compact${isWarnNote ? ' pill-warn' : ''}">${esc(n)}</span>`;
    }).join('');
    const filingLink = item.filingUrl
      ? `<a class="ann-filing-link" href="${esc(item.filingUrl)}" target="_blank" rel="noopener noreferrer"><span>Original filing PDF</span>${iconSvg('external-link', 'ic-sm')}</a>`
      : '<span class="muted">No PDF attachment</span>';

    return `
      <article class="ann-card">
        <div class="ann-card-head">
          <div class="ann-card-company">
            <button type="button" class="ann-symbol-btn" data-open-stock="${esc(item.symbol)}">${esc(item.symbol)}</button>
            <span class="muted" style="font-size:13px;">${esc(item.company || '')}</span>
            <span class="pill pill-compact">${esc(item.cap || '—')}</span>
          </div>
          <div class="ann-card-tags">
            <span class="${sentCls}">${esc(sentiment)}</span>
            <span class="pill pill-compact">${esc(item.type || 'Other')}</span>
            ${notePills}
          </div>
        </div>
        <div class="ann-subject">${esc(item.subject || item.exchangeCategory || 'Exchange filing')}</div>
        <div class="ann-card-foot">
          <span class="num">${esc(item.time || item.dateIso || '—')}${item.exchangeCategory ? ` · ${esc(item.exchangeCategory)}` : ''}</span>
          ${filingLink}
        </div>
      </article>
    `;
  }

  function renderPulseAnnouncements() {
    const listEl = document.getElementById('pulse-announcements-list');
    const metaEl = document.getElementById('pulse-ann-meta-line');
    if (!listEl) return;

    const ann = state.pulse?.announcements;
    if (!ann) {
      if (metaEl) metaEl.textContent = 'No corporate announcements in current snapshot.';
      listEl.innerHTML = `<div class="card muted">Corporate announcements feed unavailable in this snapshot.</div>`;
      return;
    }

    const latestStr = formatIstLabel(ann.latestFilingDisplay || ann.asOfDisplay);
    const checkedStr = formatIstLabel(ann.lastCheckedDisplay || ann.asOfDisplay);
    if (metaEl) {
      metaEl.textContent = `Top ${Math.min(8, (ann.topItems || []).length)} of ${Number(ann.totalCount || 0).toLocaleString('en-IN')} filtered filings · Latest filing: ${latestStr} · Last checked: ${checkedStr}`;
    }

    const bannerHtml = ann.status === 'failed'
      ? `<div class="ann-unavailable-banner" role="alert">${iconSvg('alert-triangle', 'ic-sm')}<span>${esc(ann.unavailableBanner || `Announcements unavailable, last updated ${formatIstLabel(ann.lastUpdatedDisplay || ann.asOfDisplay)}`)}</span></div>`
      : '';

    const items = sortAnnouncementItems(Array.isArray(ann.topItems) ? ann.topItems : []).slice(0, 8);
    if (items.length === 0) {
      listEl.innerHTML = `${bannerHtml}<div class="card muted">No non-routine corporate announcements found for screened stocks in the latest exchange window.</div>`;
      return;
    }

    listEl.innerHTML = `${bannerHtml}${items.map(renderAnnouncementCard).join('')}`;
  }

  async function ensureAnnouncementsLoaded(forceReload = false) {
    if (state.announcementsLoaded && state.announcements && !forceReload) {
      renderAnnouncementsView();
      return;
    }
    try {
      const payload = await fetchJson('data/announcements.json', forceReload);
      state.announcements = payload?.announcements || payload || null;
      state.announcementsLoaded = true;
    } catch (e) {
      // Fall back to pulse topItems summary if announcements.json is unavailable
      if (state.pulse?.announcements) {
        state.announcements = {
          ...state.pulse.announcements,
          items: state.pulse.announcements.topItems || []
        };
      }
      state.announcementsLoaded = true;
    }
    renderAnnouncementsView();
  }

  function renderAnnouncementsView() {
    const listEl = document.getElementById('announcements-full-list');
    const subEl = document.getElementById('announcements-subtitle');
    const tsEl = document.getElementById('ann-timestamps-line');
    const bannerEl = document.getElementById('ann-unavailable-banner');
    const bannerTextEl = document.getElementById('ann-unavailable-text');
    const discEl = document.getElementById('ann-disclaimer-text');
    const wlChk = document.getElementById('ann-watchlist-only');
    if (!listEl) return;

    const af = state.announcementsFilter;
    if (wlChk) wlChk.checked = Boolean(af.watchlistOnly);

    // Sync date range toggle active state
    document.querySelectorAll('#ann-date-toggle [data-ann-range]').forEach((btn) => {
      const isAct = Number(btn.dataset.annRange) === Number(af.rangeDays);
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });

    const ann = state.announcements || state.pulse?.announcements;
    if (!ann) {
      listEl.innerHTML = `<div class="card muted">Loading official NSE corporate announcements...</div>`;
      return;
    }

    if (tsEl) {
      const latestStr = formatIstLabel(ann.latestFilingDisplay || ann.asOfDisplay);
      const checkedStr = formatIstLabel(ann.lastCheckedDisplay || ann.asOfDisplay);
      tsEl.textContent = `Latest filing: ${latestStr}. Last checked: ${checkedStr}`;
    }

    if (bannerEl) {
      if (ann.status === 'failed') {
        bannerEl.style.display = 'flex';
        if (bannerTextEl) {
          bannerTextEl.textContent = ann.unavailableBanner ||
            `Announcements unavailable, last updated ${formatIstLabel(ann.lastUpdatedDisplay || ann.asOfDisplay)}`;
        }
      } else {
        bannerEl.style.display = 'none';
      }
    }

    if (discEl && ann.note) {
      discEl.textContent = `${ann.note} Subject text is shown verbatim from the exchange.`;
    }

    const allItems = Array.isArray(ann.items) ? ann.items : (Array.isArray(ann.topItems) ? ann.topItems : []);
    const wlSet = new Set(state.watchlist);
    const q = (af.search || '').trim().toLowerCase();
    const rangeDays = Number(af.rangeDays) || 7;
    const minDateIso = getIstDateIsoOffset(Math.max(0, rangeDays - 1));

    // Base filter (all criteria except sentiment) so sentiment chips display live counts
    const baseFiltered = allItems.filter((item) => {
      if (item.dateIso && item.dateIso < minDateIso) return false;
      if (af.type !== 'all' && item.type !== af.type) return false;
      if (af.cap !== 'all' && item.cap !== af.cap) return false;
      if (af.watchlistOnly && !wlSet.has(item.symbol)) return false;
      if (q) {
        const hay = `${item.symbol || ''} ${item.company || ''} ${item.subject || ''} ${item.exchangeCategory || ''} ${item.type || ''} ${(item.notes || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const counts = { all: baseFiltered.length, Good: 0, Bad: 0, 'Red flag': 0, Neutral: 0 };
    for (const it of baseFiltered) {
      if (counts[it.sentiment] != null) counts[it.sentiment]++;
    }

    const setCount = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setCount('ann-cnt-all', counts.all);
    setCount('ann-cnt-good', counts.Good);
    setCount('ann-cnt-bad', counts.Bad);
    setCount('ann-cnt-redflag', counts['Red flag']);
    setCount('ann-cnt-neutral', counts.Neutral);

    // Update active state on sentiment chips
    document.querySelectorAll('#ann-sentiment-chips [data-ann-sentiment]').forEach((chip) => {
      const s = chip.dataset.annSentiment;
      const isAct = af.sentiment === 'material'
        ? (s === 'Good' || s === 'Bad' || s === 'Red flag')
        : (af.sentiment === s);
      chip.classList.toggle('active', isAct);
      chip.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });

    // Apply sentiment filter (default 'material' hides Neutral)
    const filtered = sortAnnouncementItems(baseFiltered.filter((item) => {
      if (af.sentiment === 'all') return true;
      if (af.sentiment === 'material') return item.sentiment !== 'Neutral';
      return item.sentiment === af.sentiment;
    }));

    if (subEl) {
      const modeHint = af.sentiment === 'material'
        ? ' (Neutral hidden by default — click All or Neutral to include)'
        : '';
      subEl.textContent = `Showing ${filtered.length.toLocaleString('en-IN')} of ${baseFiltered.length.toLocaleString('en-IN')} filings in range${modeHint} · Source: ${ann.source || 'NSE India'}`;
    }

    if (filtered.length === 0) {
      const hint = af.rangeDays === 1
        ? ' Try switching to 3 days or 7 days, or click All to include Neutral filings.'
        : (af.sentiment === 'material' ? ' Click All or Neutral to view routine Neutral filings.' : '');
      listEl.innerHTML = `<div class="card muted">No announcements match the selected filters.${hint}</div>`;
      return;
    }

    listEl.innerHTML = filtered.map(renderAnnouncementCard).join('');
  }

  function applyScreenerSpecialFilter(specialKey) {
    applyPreset('all');
    const sc = state.screener;
    sc.specialFilter = specialKey;
    sc.preset = 'custom';
    sc.sortBy = 'volRatio';
    sc.sortDir = 'desc';
    sc.page = 1;
    document.querySelectorAll('#preset-tabs .preset-tab').forEach((t) => t.classList.remove('active'));
    switchView('screener');
  }

  /* Bloomberg-Style Morning Briefing Desk (all 7 sections synced with Android app) */
  function renderMorningBriefing() {
    const panel = document.getElementById('morning-briefing-panel');
    if (!panel || !state.pulse) return;

    const meta = state.pulse.meta || {};
    const indices = state.pulse.indices || [];
    const nifty = indices.find((i) => i.key === 'NIFTY_50');
    const breadth = state.pulse.breadth || {};
    const fd = state.pulse.fiiDii || {};
    const fiiSum = fd.summary || {};

    // 1. Regime & Today's Market Outlook
    const advPct = Number(breadth.advancesPct ?? 50);
    const niftyChg = Number(nifty?.chgPct ?? 0);
    let regimeLabel = 'Selective';
    let regimeClass = 'selective';
    if (advPct >= 56 && niftyChg >= 0) {
      regimeLabel = 'Risk-On';
      regimeClass = 'risk-on';
    } else if (advPct < 44 || niftyChg <= -0.75) {
      regimeLabel = 'Defensive';
      regimeClass = 'defensive';
    }

    const outlookHeadline = nifty
      ? `Nifty 50 ${niftyChg >= 0 ? 'advanced' : 'eased'} ${fmtSigned(niftyChg, 2, '%')} to ${fmtNum(nifty.price, 2)} with ${advPct.toFixed(0)}% NSE breadth`
      : 'Daily NSE institutional & relative-strength briefing';

    const above50Pct = state.stocks.length
      ? ((state.stocks.filter((s) => s.above50Sma).length / state.stocks.length) * 100).toFixed(0)
      : null;
    const outlookSummary = [
      breadth.total ? `${breadth.advances} advancing vs ${breadth.declines} declining stocks` : null,
      above50Pct != null ? `${above50Pct}% of liquid stocks above 50-day SMA` : null,
      nifty?.rsi14 != null ? `Nifty 50 RSI(14) at ${nifty.rsi14.toFixed(1)}` : null
    ].filter(Boolean).join(' · ') + '.';

    // 2 & 3. Top Sectors & Weak Sectors (computed from real universe RS & day move)
    const sectorMap = new Map();
    for (const s of state.stocks) {
      const sec = s.sector || 'Unclassified';
      if (sec === 'Unclassified') continue;
      if (!sectorMap.has(sec)) sectorMap.set(sec, { rs: [], chg: [] });
      sectorMap.get(sec).rs.push(s.rs || 0);
      if (typeof s.chgPct === 'number') sectorMap.get(sec).chg.push(s.chgPct);
    }
    const sectorStats = Array.from(sectorMap.entries())
      .map(([sector, vals]) => {
        const rsSorted = [...vals.rs].sort((a, b) => a - b);
        const medianRs = rsSorted[Math.floor(rsSorted.length / 2)] || 0;
        const avgChg = vals.chg.length ? vals.chg.reduce((a, b) => a + b, 0) / vals.chg.length : 0;
        return { sector, count: vals.rs.length, medianRs, avgChg };
      })
      .filter((x) => x.count >= 5);

    const topSectors = [...sectorStats].sort((a, b) => (b.medianRs - a.medianRs) || (b.avgChg - a.avgChg)).slice(0, 3);
    const weakSectors = [...sectorStats].sort((a, b) => (a.medianRs - b.medianRs) || (a.avgChg - b.avgChg)).slice(0, 3);

    // 4. FII / DII Interpretation
    const fiiNet = typeof fiiSum.fiiNet === 'number' ? fiiSum.fiiNet : null;
    const diiNet = typeof fiiSum.diiNet === 'number' ? fiiSum.diiNet : null;
    const combNet = typeof fiiSum.combinedNet === 'number' ? fiiSum.combinedNet : null;
    let fiiNarrative = 'Institutional cash-market flow tally pending post-close NSE settlement.';
    if (fiiNet != null && diiNet != null) {
      if (fiiNet >= 0 && diiNet >= 0) {
        fiiNarrative = 'Synchronized foreign and domestic institutional buying underpins broad liquidity.';
      } else if (fiiNet < 0 && diiNet > Math.abs(fiiNet)) {
        fiiNarrative = 'Domestic institutions fully absorbed FII selling, keeping net institutional flows positive.';
      } else if (fiiNet < 0 && diiNet > 0) {
        fiiNarrative = 'DII buying partially cushioned FII outflows; watch large-cap financials for foreign supply.';
      } else if (fiiNet > 0 && diiNet < 0) {
        fiiNarrative = 'FII inflows drove demand while domestic desks booked selective profits.';
      } else {
        fiiNarrative = 'Both FII and DII desks were net sellers, warranting tighter position sizing.';
      }
    }

    // 5. Top Opportunities (RS leaders near 52W highs with strong momentum)
    const topOpps = state.stocks
      .filter((s) => s.above50Sma && s.above200Sma && (s.dist52Pct ?? 99) <= 15 && (s.rs ?? 0) >= 85)
      .sort((a, b) => (b.rs - a.rs) || ((b.volRatio ?? 0) - (a.volRatio ?? 0)))
      .slice(0, 3);

    // 6. Key Risks (auto-synthesized from live data)
    const risks = [];
    if (fiiNet != null && fiiNet < -1000) {
      risks.push(`Foreign institutional outflows of ${fmtSignedCr(fiiNet)} increase volatility in heavyweights.`);
    }
    if (advPct < 48) {
      risks.push(`Narrow market breadth (${advPct.toFixed(0)}% advancing) raises breakout failure risk.`);
    }
    const overboughtCount = state.stocks.filter((s) => (s.rsi14 ?? 0) >= 75).length;
    if (overboughtCount >= 15) {
      risks.push(`${overboughtCount} liquid stocks show stretched RSI(14) ≥ 75; avoid chasing extended gaps.`);
    }
    if (weakSectors.length > 0) {
      risks.push(`Persistent relative weakness in ${weakSectors[0].sector} (median RS ${weakSectors[0].medianRs}).`);
    }
    if (risks.length < 2) {
      risks.push('Track intraday volume confirmation on breakouts and respect 21-EMA trailing stops.');
    }

    // 7. Earnings Highlights
    const resItems = state.results?.items || [];
    const beats = resItems.filter((r) => /beat/i.test(r.verdict || '')).slice(0, 2);
    const misses = resItems.filter((r) => /miss/i.test(r.verdict || '')).slice(0, 1);
    const upcoming = (state.earnings || []).slice(0, 2);

    panel.innerHTML = `
      <div class="briefing-masthead">
        <span class="briefing-kicker">
          ${iconSvg('sparkles', 'ic-sm')}
          <span>Morning briefing · MarketEdge desk</span>
        </span>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="muted num" style="font-size:12px;">${esc(fmtDateShort(meta.sessionDate))}</span>
          <span class="briefing-regime ${regimeClass}">${esc(regimeLabel)}</span>
        </div>
      </div>

      <div class="briefing-outlook">
        <div class="briefing-headline">${esc(outlookHeadline)}</div>
        <div class="briefing-summary">${esc(outlookSummary)}</div>
      </div>

      <div class="briefing-grid-2">
        <div class="briefing-subcard">
          <div class="briefing-subhead">
            <span style="display:inline-flex;align-items:center;gap:6px;">${iconSvg('trending-up', 'ic-sm')} Top sectors</span>
            <span class="muted" style="font-weight:400;">By median RS</span>
          </div>
          ${topSectors.length ? topSectors.map((sec) => `
            <button type="button" class="briefing-item-row" data-sector-jump="${esc(sec.sector)}">
              <span style="font-weight:500;">${esc(sec.sector)}</span>
              <span class="num" style="display:flex;align-items:center;gap:8px;font-size:12px;">
                <span class="${sec.avgChg >= 0 ? 'up' : 'down'}">${fmtSigned(sec.avgChg, 2, '%')}</span>
                <span class="pill">RS ${sec.medianRs}</span>
              </span>
            </button>
          `).join('') : '<div class="muted" style="font-size:12px;">Loading sector leadership...</div>'}
        </div>

        <div class="briefing-subcard">
          <div class="briefing-subhead">
            <span style="display:inline-flex;align-items:center;gap:6px;">${iconSvg('trending-down', 'ic-sm')} Weak sectors</span>
            <span class="muted" style="font-weight:400;">Relative laggards</span>
          </div>
          ${weakSectors.length ? weakSectors.map((sec) => `
            <button type="button" class="briefing-item-row" data-sector-jump="${esc(sec.sector)}">
              <span style="font-weight:500;">${esc(sec.sector)}</span>
              <span class="num" style="display:flex;align-items:center;gap:8px;font-size:12px;">
                <span class="${sec.avgChg >= 0 ? 'up' : 'down'}">${fmtSigned(sec.avgChg, 2, '%')}</span>
                <span class="pill">RS ${sec.medianRs}</span>
              </span>
            </button>
          `).join('') : '<div class="muted" style="font-size:12px;">Loading lagging sectors...</div>'}
        </div>
      </div>

      <div class="briefing-subcard">
        <div class="briefing-subhead">
          <span>FII / DII institutional interpretation</span>
          <span class="muted" style="font-weight:400;">Cash market</span>
        </div>
        <div class="briefing-fii-chips num">
          <div class="briefing-fii-chip">
            <span class="muted" style="font-size:12px;">FII net</span>
            <strong class="${fiiNet == null ? 'muted' : fiiNet >= 0 ? 'up' : 'down'}">${fiiNet != null ? fmtSignedCr(fiiNet) : '—'}</strong>
          </div>
          <div class="briefing-fii-chip">
            <span class="muted" style="font-size:12px;">DII net</span>
            <strong class="${diiNet == null ? 'muted' : diiNet >= 0 ? 'up' : 'down'}">${diiNet != null ? fmtSignedCr(diiNet) : '—'}</strong>
          </div>
          <div class="briefing-fii-chip">
            <span class="muted" style="font-size:12px;">Net cushion</span>
            <strong class="${combNet == null ? 'muted' : combNet >= 0 ? 'up' : 'down'}">${combNet != null ? fmtSignedCr(combNet) : '—'}</strong>
          </div>
        </div>
        <div class="muted" style="font-size:12px;">${esc(fiiNarrative)}</div>
      </div>

      <div class="briefing-grid-3">
        <div class="briefing-subcard">
          <div class="briefing-subhead">
            <span>Top opportunities</span>
            <span class="muted" style="font-weight:400;">RS leaders</span>
          </div>
          ${topOpps.length ? topOpps.map((s) => `
            <button type="button" class="briefing-item-row" data-open-stock="${esc(s.symbol)}">
              <div>
                <div style="font-weight:600;font-size:14px;">${esc(s.symbol)}</div>
                <div class="muted" style="font-size:12px;">${esc(s.sector || s.cap)}</div>
              </div>
              <div class="num" style="text-align:right;font-size:12px;">
                <div style="font-weight:600;">${fmtPrice(s.price)}</div>
                <div class="pill" style="margin-top:2px;">RS ${s.rs}</div>
              </div>
            </button>
          `).join('') : '<div class="muted" style="font-size:12px;">Scanning RS breakouts...</div>'}
        </div>

        <div class="briefing-subcard">
          <div class="briefing-subhead">
            <span style="display:inline-flex;align-items:center;gap:6px;">${iconSvg('shield-alert', 'ic-sm')} Key risks</span>
          </div>
          <ul class="briefing-risk-list">
            ${risks.slice(0, 3).map((r) => `<li class="briefing-risk-item"><span>${esc(r)}</span></li>`).join('')}
          </ul>
        </div>

        <div class="briefing-subcard">
          <div class="briefing-subhead">
            <span>Earnings highlights</span>
            <button type="button" class="btn-ghost" data-jump-view="earnings" style="font-size:12px;color:var(--accent);">Calendar →</button>
          </div>
          ${[...beats, ...misses].map((r) => `
            <button type="button" class="briefing-item-row" data-open-stock="${esc(r.symbol)}">
              <div>
                <div style="font-weight:600;font-size:14px;">${esc(r.symbol)}</div>
                <div class="muted" style="font-size:12px;">${esc(r.quarter || 'Latest quarter')}</div>
              </div>
              <span class="pill" style="font-size:12px;">${esc(r.verdict || 'Reported')}</span>
            </button>
          `).join('')}
          ${upcoming.map((u) => `
            <button type="button" class="briefing-item-row" data-open-stock="${esc(u.symbol)}">
              <div>
                <div style="font-weight:600;font-size:14px;">${esc(u.symbol)}</div>
                <div class="muted" style="font-size:12px;">Upcoming results</div>
              </div>
              <span class="muted num" style="font-size:12px;">${esc(fmtDateShort(u.date || u.expectedDate))}</span>
            </button>
          `).join('')}
          ${(!beats.length && !misses.length && !upcoming.length) ? '<div class="muted" style="font-size:12px;">Loading earnings catalysts...</div>' : ''}
        </div>
      </div>
    `;
  }

  function renderMarketHeadline() {
    const el = document.getElementById('market-headline-text');
    if (!el || !state.pulse) return;
    const nifty = (state.pulse.indices || []).find((i) => i.key === 'NIFTY_50');
    const breadth = state.pulse.breadth;
    const fiiSum = state.pulse.fiiDii?.summary;

    const parts = [];
    if (nifty) {
      const dir = nifty.chgPct > 0 ? 'gained' : nifty.chgPct < 0 ? 'eased' : 'closed flat';
      parts.push(`Nifty 50 ${dir} ${fmtSigned(nifty.chgPct, 2, '%')} to ${fmtNum(nifty.price, 2)}`);
    }
    if (breadth && breadth.total) {
      parts.push(`breadth at ${breadth.advancesPct.toFixed(0)}% advancing (${breadth.advances} up, ${breadth.declines} down)`);
    }
    if (fiiSum && typeof fiiSum.combinedNet === 'number') {
      const flowWord = fiiSum.combinedNet >= 0 ? 'net institutional inflows' : 'net institutional outflows';
      parts.push(`${flowWord} of ${fmtSignedCr(fiiSum.combinedNet)}`);
    }
    el.textContent = parts.length ? parts.join(' · ') + '.' : 'NSE end-of-day snapshot loaded.';
  }

  function renderIndexCards() {
    const grid = document.getElementById('index-cards-grid');
    const indices = state.pulse?.indices || [];
    if (!grid || indices.length === 0) return;

    grid.innerHTML = indices.map((idx) => {
      const q = getDisplayQuote(idx.yahooSymbol, idx.price, idx.chgPct);
      const cls = q.chgPct > 0 ? 'up' : q.chgPct < 0 ? 'down' : 'muted';
      const rangeSpan = (idx.high52 ?? 0) - (idx.low52 ?? 0);
      const pctPos = rangeSpan > 0 ? Math.max(0, Math.min(100, ((q.price - idx.low52) / rangeSpan) * 100)) : 50;
      return `
        <article class="index-card">
          <div class="index-card-top">
            <span class="index-card-name">${esc(toSentenceCaseName(idx.name))}</span>
            <span class="pill num" title="14-day RSI">RSI ${idx.rsi14 != null ? idx.rsi14.toFixed(0) : '—'}</span>
          </div>
          <div class="index-card-price-row num" data-flash-key="${esc(idx.yahooSymbol)}">
            <span class="index-card-price">${fmtNum(q.price, 2)}</span>
            <span class="index-card-chg ${cls}">${fmtSigned(q.chgPct, 2, '%')}</span>
          </div>
          <div class="range-bar-track" title="52-week range: ${fmtNum(idx.low52, 0)} to ${fmtNum(idx.high52, 0)}">
            <span class="range-bar-dot" style="left:${pctPos.toFixed(1)}%;"></span>
          </div>
          <div class="index-card-meta num">
            <span>L ${fmtNum(idx.low52, 0)}</span>
            <span>H ${fmtNum(idx.high52, 0)}</span>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderBreadthPanel() {
    const panel = document.getElementById('breadth-panel');
    const totalLabel = document.getElementById('breadth-total-label');
    const b = state.pulse?.breadth;
    if (!panel || !b || !b.total) return;

    if (totalLabel) totalLabel.textContent = `${b.total.toLocaleString('en-IN')} stocks`;
    panel.innerHTML = `
      <div class="breadth-bar" role="img" aria-label="${b.advances} advancing, ${b.declines} declining">
        <div class="breadth-adv" style="width:${b.advancesPct}%"></div>
        <div class="breadth-unch" style="width:${b.unchangedPct || 0}%"></div>
        <div class="breadth-dec" style="width:${b.declinesPct}%"></div>
      </div>
      <div class="breadth-stats num">
        <span class="up">▲ <strong>${b.advances}</strong> advancing (${b.advancesPct.toFixed(1)}%)</span>
        <span class="down">▼ <strong>${b.declines}</strong> declining (${b.declinesPct.toFixed(1)}%)</span>
      </div>
      <div class="dma-grid" id="breadth-dma-grid">
        <div class="dma-stat"><div class="dma-label">Above 50-day SMA</div><div class="dma-val num"><span class="skel skel-sm"></span></div></div>
        <div class="dma-stat"><div class="dma-label">Above 200-day SMA</div><div class="dma-val num"><span class="skel skel-sm"></span></div></div>
      </div>
    `;
    renderBreadthDmaStats();
  }

  function renderBreadthDmaStats() {
    const dmaGrid = document.getElementById('breadth-dma-grid');
    if (!dmaGrid) return;
    const b = state.pulse?.breadth || {};
    const n = state.stocks.length || b.universeCount || 0;
    if (!n) return;
    const above50 = state.stocks.length ? state.stocks.filter((s) => s.above50Sma).length : (b.above50Count || 0);
    const above200 = state.stocks.length ? state.stocks.filter((s) => s.above200Sma).length : (b.above200Count || 0);
    const highs52 = b.highs52 != null ? b.highs52 : state.stocks.filter((s) => (s.dist52Pct ?? 99) <= 5).length;
    const lows52 = b.lows52 != null ? b.lows52 : null;
    dmaGrid.innerHTML = `
      <div class="dma-stat">
        <div class="dma-label">Above 50-DMA</div>
        <div class="dma-val num">${((above50 / n) * 100).toFixed(1)}% <span class="muted" style="font-size:12px;font-weight:400;">(${above50})</span></div>
      </div>
      <div class="dma-stat">
        <div class="dma-label">Above 200-DMA</div>
        <div class="dma-val num">${((above200 / n) * 100).toFixed(1)}% <span class="muted" style="font-size:12px;font-weight:400;">(${above200})</span></div>
      </div>
      <div class="dma-stat" data-tip="Liquid NSE stocks trading within 5% of their 52-week high vs within 5% of their 52-week low.">
        <div class="dma-label">Near 52W High / Low</div>
        <div class="dma-val num"><span class="up">▲ ${highs52}</span> <span class="muted">/</span> <span class="down">▼ ${lows52 != null ? lows52 : '—'}</span></div>
      </div>
    `;
  }

  function renderFiiDiiChart() {
    const panel = document.getElementById('fii-dii-panel');
    const noteEl = document.getElementById('fii-date-note');
    const fd = state.pulse?.fiiDii;
    if (!panel) return;
    if (!fd || !Array.isArray(fd.sessions) || fd.sessions.length === 0) {
      panel.innerHTML = `<div class="muted" style="font-size:12px;">FII and DII flow data unavailable for this session.</div>`;
      return;
    }

    // Only display card-level date if FII/DII settlement date differs from global EOD session
    if (noteEl) {
      if (fd.latestDateISO && fd.latestDateISO !== state.pulse?.meta?.sessionDate) {
        noteEl.textContent = `Flows as of ${fmtDateShort(fd.latestDateISO)}`;
      } else {
        noteEl.textContent = 'Cash market (₹ Cr)';
      }
    }

    const sum = fd.summary || {};
    const rows = fd.sessions.slice(0, 6);
    const maxAbs = Math.max(500, ...rows.flatMap((r) => [Math.abs(r.fii || 0), Math.abs(r.dii || 0)]));

    panel.innerHTML = `
      <div class="fii-summary-row num">
        <div class="fii-kpi">
          <div class="fii-kpi-label">FII net</div>
          <div class="fii-kpi-val ${(sum.fiiNet ?? 0) >= 0 ? 'up' : 'down'}">${fmtSignedCr(sum.fiiNet)}</div>
        </div>
        <div class="fii-kpi">
          <div class="fii-kpi-label">DII net</div>
          <div class="fii-kpi-val ${(sum.diiNet ?? 0) >= 0 ? 'up' : 'down'}">${fmtSignedCr(sum.diiNet)}</div>
        </div>
        <div class="fii-kpi">
          <div class="fii-kpi-label">Combined</div>
          <div class="fii-kpi-val ${(sum.combinedNet ?? 0) >= 0 ? 'up' : 'down'}">${fmtSignedCr(sum.combinedNet)}</div>
        </div>
      </div>
      <div class="diverging-list">
        ${rows.map((r) => {
          const fiiW = Math.min(50, (Math.abs(r.fii || 0) / maxAbs) * 50);
          const diiW = Math.min(50, (Math.abs(r.dii || 0) / maxAbs) * 50);
          const fiiOp = (0.30 + 0.70 * Math.min(1, Math.abs(r.fii || 0) / maxAbs)).toFixed(2);
          const diiOp = (0.30 + 0.70 * Math.min(1, Math.abs(r.dii || 0) / maxAbs)).toFixed(2);
          const tip = `${r.label || fmtDateShort(r.date)} · FII: ${fmtSignedCr(r.fii)} · DII: ${fmtSignedCr(r.dii)} · Net: ${fmtSignedCr(r.net)}`;
          return `
            <div class="div-row num" data-tip="${esc(tip)}">
              <span class="muted">${esc(fmtDateShort(r.date).slice(0, 6))}</span>
              <div class="div-bars">
                <div class="div-track">
                  <span class="div-center"></span>
                  <span class="div-fill ${(r.fii || 0) >= 0 ? 'pos' : 'neg'}" style="width:${fiiW.toFixed(1)}%;opacity:${fiiOp};"></span>
                </div>
                <div class="div-track">
                  <span class="div-center"></span>
                  <span class="div-fill ${(r.dii || 0) >= 0 ? 'pos' : 'neg'}" style="width:${diiW.toFixed(1)}%;opacity:${diiOp};"></span>
                </div>
              </div>
              <span style="text-align:right;font-weight:500;" class="${(r.net || 0) >= 0 ? 'up' : 'down'}">${fmtSignedCr(r.net)}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderSectorChips() {
    const container = document.getElementById('sector-chips-container');
    if (!container || state.stocks.length === 0) return;

    const map = new Map();
    for (const s of state.stocks) {
      const sec = s.sector || 'Unclassified';
      if (sec === 'Unclassified') continue;
      if (!map.has(sec)) map.set(sec, []);
      map.get(sec).push(s.rs || 0);
    }

    const sectors = Array.from(map.entries())
      .map(([sector, rsArr]) => {
        rsArr.sort((a, b) => a - b);
        const median = rsArr[Math.floor(rsArr.length / 2)] || 0;
        return { sector, count: rsArr.length, median };
      })
      .filter((x) => x.count >= 5)
      .sort((a, b) => b.median - a.median)
      .slice(0, 14);

    container.innerHTML = sectors.map((sec) => `
      <button type="button" class="sector-chip" data-sector-jump="${esc(sec.sector)}">
        <span>${esc(sec.sector)}</span>
        <span class="sector-chip-rs num">RS ${sec.median}</span>
        <span class="muted num">(${sec.count})</span>
      </button>
    `).join('');

    // Render NSE Sectoral Index RS Rotation table (1W & 1M rank shifts)
    const rotWrap = document.getElementById('sector-rotation-wrap');
    const rotIndices = state.pulse?.sectorRotation?.indices || [];
    if (rotWrap) {
      if (!rotIndices.length) {
        rotWrap.style.display = 'none';
      } else {
        rotWrap.style.display = 'block';
        const fmtRankDelta = (d) => {
          if (d == null) return '<span class="muted">—</span>';
          if (d > 0) return `<span class="up">▲ +${d}</span>`;
          if (d < 0) return `<span class="down">▼ ${d}</span>`;
          return '<span class="muted">0</span>';
        };
        rotWrap.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>Sectoral index</th>
                <th class="num-col">RS rank</th>
                <th class="num-col">1W rank Δ</th>
                <th class="num-col">1M rank Δ</th>
                <th class="num-col">1W alpha</th>
                <th class="num-col">1M alpha</th>
                <th>Rotation</th>
              </tr>
            </thead>
            <tbody>
              ${rotIndices.map((idx) => `
                <tr data-sector-jump="${esc(idx.mappedSector || '')}">
                  <td style="font-weight:500;">${esc(idx.name)}</td>
                  <td class="num-col num">#${idx.rank}</td>
                  <td class="num-col num">${fmtRankDelta(idx.rank1WDelta)}</td>
                  <td class="num-col num">${fmtRankDelta(idx.rank1MDelta)}</td>
                  <td class="num-col num ${idx.alpha1W == null ? 'muted' : idx.alpha1W >= 0 ? 'up' : 'down'}">${fmtSigned(idx.alpha1W, 1, '%')}</td>
                  <td class="num-col num ${idx.alpha1M == null ? 'muted' : idx.alpha1M >= 0 ? 'up' : 'down'}">${fmtSigned(idx.alpha1M, 1, '%')}</td>
                  <td><span class="pill">${esc(idx.quadrant)}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      }
    }
  }

  function renderRsLeaders() {
    const wrap = document.getElementById('rs-leaders-wrap');
    if (!wrap || state.stocks.length === 0) return;

    const leaders = state.stocks
      .filter((s) => s.above50Sma && s.above200Sma && (s.dist52Pct ?? 99) <= 15 && (s.rs ?? 0) >= 85)
      .sort((a, b) => (b.rs - a.rs) || ((b.alpha3M ?? -999) - (a.alpha3M ?? -999)))
      .slice(0, 10);

    if (leaders.length === 0) {
      wrap.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-muted);">No qualifying RS leaders for this session.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Stock</th>
            <th class="num-col">Price</th>
            <th class="num-col">Day move</th>
            <th>RS rank</th>
            <th class="num-col">RSI 14</th>
            <th class="num-col">From 52W high</th>
            <th class="num-col">3M alpha</th>
          </tr>
        </thead>
        <tbody>
          ${leaders.map((s) => {
            const q = getDisplayQuote(s.yahooSymbol, s.price, s.chgPct);
            const cls = q.chgPct > 0 ? 'up' : q.chgPct < 0 ? 'down' : 'muted';
            return `
              <tr data-open-stock="${esc(s.symbol)}">
                <td>
                  <div class="stock-link">${esc(s.symbol)}</div>
                  <div class="muted" style="font-size:12px;">${esc(s.name)} · ${esc(s.cap)}</div>
                </td>
                <td class="num-col num" data-flash-key="${esc(s.yahooSymbol)}">${fmtPrice(q.price)}</td>
                <td class="num-col num ${cls}" data-flash-key="${esc(s.yahooSymbol)}">${fmtSigned(q.chgPct, 2, '%')}</td>
                <td>
                  <div class="rs-cell">
                    <div class="rs-bar-bg"><div class="rs-bar-fill" style="width:${s.rs}%"></div></div>
                    <span class="rs-val num">${s.rs}</span>
                  </div>
                </td>
                <td class="num-col num">${s.rsi14 != null ? s.rsi14.toFixed(1) : '—'}</td>
                <td class="num-col num">${s.dist52Pct != null ? '-' + s.dist52Pct.toFixed(1) + '%' : '—'}</td>
                <td class="num-col num ${s.alpha3M == null ? 'muted' : s.alpha3M >= 0 ? 'up' : 'down'}">${fmtSigned(s.alpha3M, 1, '%')}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  /* ==========================================================================
     9. TICKERTAPE-INSPIRED SCREENER, CHIPS & FILTER DRAWER
     ========================================================================== */
  function populateSectorFilterList() {
    const list = document.getElementById('flt-sector-list');
    if (!list) return;
    const sectors = Array.from(new Set(state.stocks.map((s) => s.sector || 'Unclassified'))).sort();
    list.innerHTML = sectors.map((sec) => `
      <label class="check-row">
        <input type="checkbox" value="${esc(sec)}" ${state.screener.sectors.has(sec) ? 'checked' : ''}>
        <span>${esc(sec)}</span>
      </label>
    `).join('');
  }

  function syncFilterDrawerInputs() {
    const sc = state.screener;
    const rsEl = document.getElementById('flt-rs');
    const distEl = document.getElementById('flt-dist52');
    const volEl = document.getElementById('flt-vol');
    const smaEl = document.getElementById('flt-above-sma');
    const mMin = document.getElementById('flt-mcap-min');
    const mMax = document.getElementById('flt-mcap-max');

    if (rsEl) rsEl.value = sc.rsMin;
    if (distEl) distEl.value = sc.dist52Max;
    if (volEl) volEl.value = sc.volMin;
    if (smaEl) smaEl.checked = sc.aboveSma;
    if (mMin) mMin.value = sc.mcapMin ?? '';
    if (mMax) mMax.value = sc.mcapMax ?? '';

    document.getElementById('flt-rs-val').textContent = String(sc.rsMin);
    document.getElementById('flt-dist52-val').textContent = `${sc.dist52Max}%`;
    document.getElementById('flt-vol-val').textContent = `${Number(sc.volMin).toFixed(1)}x`;

    document.querySelectorAll('#flt-cap-pills .toggle-pill').forEach((btn) => {
      btn.classList.toggle('active', sc.caps.has(btn.dataset.cap));
    });
    document.querySelectorAll('#flt-sector-list input[type="checkbox"]').forEach((cb) => {
      cb.checked = sc.sectors.has(cb.value);
    });
  }

  function renderPresetTabs() {
    const wrap = document.getElementById('preset-tabs');
    if (!wrap) return;
    const builtIns = Object.entries(PRESETS).map(([key, p]) => {
      const isAct = state.screener.preset === key;
      return `<button type="button" class="preset-tab ${isAct ? 'active' : ''}" data-preset="${esc(key)}" role="tab" aria-selected="${isAct ? 'true' : 'false'}">${esc(p.label)}</button>`;
    });
    const customTabs = state.customPresets.map((cp) => {
      const isAct = state.screener.preset === cp.id;
      return `
        <button type="button" class="preset-tab preset-tab-custom ${isAct ? 'active' : ''}" data-preset="${esc(cp.id)}" role="tab" aria-selected="${isAct ? 'true' : 'false'}">
          <span>${esc(cp.label)}</span>
          <span class="preset-del-btn" data-delete-preset="${esc(cp.id)}" title="Delete preset" aria-label="Delete ${esc(cp.label)}">×</span>
        </button>
      `;
    });
    wrap.innerHTML = builtIns.concat(customTabs).join('');
  }

  function saveCurrentAsCustomPreset() {
    const name = window.prompt('Name this screener preset (e.g. "Mid-Cap VCP Leaders"):');
    const trimmed = String(name || '').trim().slice(0, 32);
    if (!trimmed) return;
    const sc = state.screener;
    const id = `custom_${Date.now()}`;
    state.customPresets.push({
      id,
      label: trimmed,
      rsMin: sc.rsMin,
      dist52Max: sc.dist52Max,
      volMin: sc.volMin,
      aboveSma: sc.aboveSma,
      above200Only: sc.above200Only,
      mcapMin: sc.mcapMin,
      mcapMax: sc.mcapMax,
      caps: Array.from(sc.caps),
      sectors: Array.from(sc.sectors)
    });
    saveCustomPresets();
    sc.preset = id;
    renderPresetTabs();
    showToast(`Saved custom preset "${trimmed}"`);
  }

  function deleteCustomPreset(id) {
    state.customPresets = state.customPresets.filter((p) => p.id !== id);
    saveCustomPresets();
    if (state.screener.preset === id) {
      applyPreset('leaders');
    } else {
      renderPresetTabs();
    }
    showToast('Deleted custom preset');
  }

  function applyPreset(presetKey) {
    const p = PRESETS[presetKey] || state.customPresets.find((cp) => cp.id === presetKey);
    if (!p) return;
    const sc = state.screener;
    sc.preset = presetKey;
    sc.specialFilter = null;
    sc.rsMin = p.rsMin;
    sc.dist52Max = p.dist52Max;
    sc.volMin = p.volMin;
    sc.aboveSma = Boolean(p.aboveSma);
    sc.above200Only = Boolean(p.above200Only);
    sc.mcapMin = p.mcapMin ?? null;
    sc.mcapMax = p.mcapMax ?? null;
    sc.caps = new Set(Array.isArray(p.caps) && p.caps.length ? p.caps : ALL_CAPS);
    sc.sectors = new Set(Array.isArray(p.sectors) ? p.sectors : []);
    sc.page = 1;

    renderPresetTabs();
    syncFilterDrawerInputs();
    renderScreener();
  }

  function getFilteredStocks() {
    const sc = state.screener;
    const q = sc.search.trim().toLowerCase();
    const vmThresholds = state.pulse?.volumeMovers?.thresholds || {};
    const minChg = Number.isFinite(Number(vmThresholds.minChgPct)) ? Number(vmThresholds.minChgPct) : 5;
    const minVol = Number.isFinite(Number(vmThresholds.minVolRatio)) ? Number(vmThresholds.minVolRatio) : 2;

    return state.stocks.filter((s) => {
      if (sc.specialFilter === 'new52wHigh' && !s.isNew52WHigh) return false;
      if (sc.specialFilter === 'new52wLow' && !s.isNew52WLow) return false;
      if (sc.specialFilter === 'volMoversGainers' && !((s.chgPct ?? -Infinity) >= minChg && (s.volRatio ?? 0) >= minVol)) return false;
      if (sc.specialFilter === 'volMoversLosers' && !((s.chgPct ?? Infinity) <= -minChg && (s.volRatio ?? 0) >= minVol)) return false;
      if ((s.rs ?? 0) < sc.rsMin) return false;
      if ((s.dist52Pct ?? 100) > sc.dist52Max) return false;
      if ((s.volRatio ?? 0) < sc.volMin) return false;
      if (sc.aboveSma && (!s.above50Sma || !s.above200Sma)) return false;
      if (sc.above200Only && !s.above200Sma) return false;
      if (sc.mcapMin != null && (s.marketCapCr ?? 0) < sc.mcapMin) return false;
      if (sc.mcapMax != null && (s.marketCapCr ?? 0) > sc.mcapMax) return false;
      if (sc.caps.size < ALL_CAPS.length && !sc.caps.has(s.cap)) return false;
      if (sc.sectors.size > 0 && !sc.sectors.has(s.sector || 'Unclassified')) return false;
      if (q) {
        const hay = `${s.symbol} ${s.name || ''} ${s.sector || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const key = sc.sortBy;
      const dir = sc.sortDir === 'asc' ? 1 : -1;
      if (key === 'symbol') return a.symbol.localeCompare(b.symbol) * dir;
      const av = a[key] ?? -Infinity;
      const bv = b[key] ?? -Infinity;
      return (av - bv) * dir;
    });
  }

  function renderActiveFilterChips() {
    const row = document.getElementById('active-chips-row');
    const countBadge = document.getElementById('active-filter-count');
    if (!row) return;
    const sc = state.screener;
    const chips = [];

    if (sc.specialFilter === 'new52wHigh') chips.push({ key: 'specialFilter', label: 'New 52W High today' });
    else if (sc.specialFilter === 'new52wLow') chips.push({ key: 'specialFilter', label: 'New 52W Low today' });
    else if (sc.specialFilter === 'volMoversGainers') {
      const t = state.pulse?.volumeMovers?.thresholds || {};
      chips.push({ key: 'specialFilter', label: `Volume movers gainers (≥ +${t.minChgPct ?? 5}%, ≥ ${t.minVolRatio ?? 2}x vol)` });
    } else if (sc.specialFilter === 'volMoversLosers') {
      const t = state.pulse?.volumeMovers?.thresholds || {};
      chips.push({ key: 'specialFilter', label: `Volume movers losers (≤ -${t.minChgPct ?? 5}%, ≥ ${t.minVolRatio ?? 2}x vol)` });
    }

    if (sc.rsMin > 1) chips.push({ key: 'rsMin', label: `RS ≥ ${sc.rsMin}` });
    if (sc.dist52Max < 100) chips.push({ key: 'dist52Max', label: `Within ${sc.dist52Max}% of 52W high` });
    if (sc.volMin > 0) chips.push({ key: 'volMin', label: `Volume ≥ ${sc.volMin.toFixed(1)}x` });
    if (sc.aboveSma) chips.push({ key: 'aboveSma', label: 'Above 50 & 200 SMA' });
    if (sc.above200Only) chips.push({ key: 'above200Only', label: 'Above 200 SMA' });
    if (sc.mcapMin != null) chips.push({ key: 'mcapMin', label: `MCap ≥ ₹${Number(sc.mcapMin).toLocaleString('en-IN')} Cr` });
    if (sc.mcapMax != null) chips.push({ key: 'mcapMax', label: `MCap ≤ ₹${Number(sc.mcapMax).toLocaleString('en-IN')} Cr` });
    if (sc.caps.size > 0 && sc.caps.size < ALL_CAPS.length) {
      chips.push({ key: 'caps', label: Array.from(sc.caps).join(', ') });
    }
    sc.sectors.forEach((sec) => {
      chips.push({ key: `sector:${sec}`, label: sec });
    });

    if (countBadge) countBadge.textContent = String(chips.length);

    if (chips.length === 0) {
      row.innerHTML = `<span class="muted" style="font-size:12px;">Showing all liquid NSE stocks with no active filter constraints.</span>`;
      return;
    }

    row.innerHTML = chips.map((c) => `
      <span class="filter-chip">
        <span>${esc(c.label)}</span>
        <button type="button" data-remove-chip="${esc(c.key)}" aria-label="Remove ${esc(c.label)}">${iconSvg('x', 'ic-sm')}</button>
      </span>
    `).join('') + `<button type="button" class="btn-ghost" id="btn-inline-reset-chips" style="font-size:12px;padding:4px 8px;">Reset all</button>`;
  }

  function removeFilterChip(key) {
    const sc = state.screener;
    if (key === 'specialFilter') sc.specialFilter = null;
    else if (key === 'rsMin') sc.rsMin = 1;
    else if (key === 'dist52Max') sc.dist52Max = 100;
    else if (key === 'volMin') sc.volMin = 0;
    else if (key === 'aboveSma') sc.aboveSma = false;
    else if (key === 'above200Only') sc.above200Only = false;
    else if (key === 'mcapMin') sc.mcapMin = null;
    else if (key === 'mcapMax') sc.mcapMax = null;
    else if (key === 'caps') sc.caps = new Set(ALL_CAPS);
    else if (key.startsWith('sector:')) sc.sectors.delete(key.slice(7));

    sc.preset = 'custom';
    sc.page = 1;
    document.querySelectorAll('#preset-tabs .preset-tab').forEach((t) => t.classList.remove('active'));
    syncFilterDrawerInputs();
    renderScreener();
  }

  function renderScreener() {
    const tbody = document.getElementById('screener-tbody');
    const cardsEl = document.getElementById('screener-cards');
    const tableWrap = document.getElementById('screener-table-wrap');
    const summaryEl = document.getElementById('screener-match-summary');
    const pagEl = document.getElementById('screener-pagination');
    if (!tbody || !cardsEl || !tableWrap) return;

    renderActiveFilterChips();

    const filtered = getFilteredStocks();
    const total = filtered.length;
    const sc = state.screener;
    const totalPages = Math.max(1, Math.ceil(total / sc.pageSize));
    if (sc.page > totalPages) sc.page = totalPages;
    const start = (sc.page - 1) * sc.pageSize;
    const slice = filtered.slice(start, start + sc.pageSize);

    if (summaryEl) {
      summaryEl.textContent = `${total.toLocaleString('en-IN')} of ${state.stocks.length.toLocaleString('en-IN')} liquid NSE stocks match your criteria`;
    }

    // View mode toggle (Table vs Cards)
    const isCards = sc.viewMode === 'cards';
    tableWrap.classList.toggle('hidden', isCards);
    cardsEl.classList.toggle('active', isCards);
    tableWrap.classList.toggle('show-extra-cols', sc.showExtraCols);

    const btnTbl = document.getElementById('btn-view-table');
    const btnCrd = document.getElementById('btn-view-cards');
    if (btnTbl) btnTbl.classList.toggle('btn-primary', !isCards);
    if (btnCrd) btnCrd.classList.toggle('btn-primary', isCards);

    // Sort header active state
    document.querySelectorAll('#screener-table th.sortable').forEach((th) => {
      th.classList.toggle('sorted', th.dataset.sort === sc.sortBy);
    });

    const pinnedSet = new Set(state.watchlist);
    const compareSet = new Set(state.compareList);
    updateCompareBadge();

    if (slice.length === 0) {
      const emptyHtml = `
        <div style="padding:32px;text-align:center;">
          <div style="margin-bottom:8px;color:var(--text);">No stocks match the current filter combination.</div>
          <button type="button" class="btn btn-sm btn-primary" data-action="reset-all-filters">Reset filters</button>
        </div>
      `;
      tbody.innerHTML = `<tr><td colspan="11">${emptyHtml}</td></tr>`;
      cardsEl.innerHTML = `<div class="card" style="grid-column:1/-1;">${emptyHtml}</div>`;
      pagEl.innerHTML = '';
      return;
    }

    tbody.innerHTML = slice.map((s) => {
      const q = getDisplayQuote(s.yahooSymbol, s.price, s.chgPct);
      const cls = q.chgPct > 0 ? 'up' : q.chgPct < 0 ? 'down' : 'muted';
      const hasFlag = Array.isArray(s.dataFlags) && s.dataFlags.length > 0;
      const isPinned = pinnedSet.has(s.symbol);
      const isCompared = compareSet.has(s.symbol);
      return `
        <tr data-open-stock="${esc(s.symbol)}">
          <td>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="watch-action-btn ${isPinned ? 'pinned' : ''}" data-toggle-watch="${esc(s.symbol)}" title="${isPinned ? 'Pinned in watchlist' : 'Add to watchlist'}" aria-label="Toggle watchlist for ${esc(s.symbol)}">
                ${iconSvg('star', 'ic-sm')}
              </button>
              <button type="button" class="watch-action-btn ${isCompared ? 'pinned' : ''}" data-toggle-compare="${esc(s.symbol)}" title="${isCompared ? 'Selected for comparison' : 'Add to Compare (2–4 stocks)'}" aria-label="Compare ${esc(s.symbol)}">
                ${iconSvg('bar-chart-2', 'ic-sm')}
              </button>
              <div style="min-width:0;">
                <div class="stock-link">
                  <span>${esc(s.symbol)}</span>
                  ${hasFlag ? `<span class="warn" data-tip="${esc(s.dataFlags.join(' '))}">${iconSvg('alert-triangle', 'ic-sm')}</span>` : ''}
                </div>
                <div class="muted screener-stock-sub">${esc(s.name)} · ${esc(s.cap)}</div>
              </div>
            </div>
          </td>
          <td class="num-col num" data-flash-key="${esc(s.yahooSymbol)}">${fmtPrice(q.price)}</td>
          <td class="num-col num ${cls}" data-flash-key="${esc(s.yahooSymbol)}">${fmtSigned(q.chgPct, 2, '%')}</td>
          <td>
            <div class="rs-cell">
              <div class="rs-bar-bg"><div class="rs-bar-fill" style="width:${s.rs}%"></div></div>
              <span class="rs-val num">${s.rs}</span>
            </div>
          </td>
          <td class="num-col num">${s.rsi14 != null ? s.rsi14.toFixed(1) : '—'}</td>
          <td class="num-col num">${s.dist52Pct != null ? '-' + s.dist52Pct.toFixed(1) + '%' : '—'}</td>
          <td class="num-col num ${s.alpha3M == null ? 'muted' : s.alpha3M >= 0 ? 'up' : 'down'}">${fmtSigned(s.alpha3M, 1, '%')}</td>
          <td class="num-col num">${s.volRatio != null ? s.volRatio.toFixed(2) + 'x' : '—'}</td>
          <td class="num-col num extra-col">${s.sd1Y != null ? s.sd1Y.toFixed(1) + '%' : '—'}</td>
          <td class="num-col num extra-col">${s.beta1Y != null ? s.beta1Y.toFixed(2) : '—'}</td>
          <td class="extra-col muted" style="font-size:12px;">${esc(toSentenceCaseName(s.benchmarkName || ''))}</td>
        </tr>
      `;
    }).join('');

    cardsEl.innerHTML = slice.map((s) => {
      const q = getDisplayQuote(s.yahooSymbol, s.price, s.chgPct);
      const cls = q.chgPct > 0 ? 'up' : q.chgPct < 0 ? 'down' : 'muted';
      const isPinned = pinnedSet.has(s.symbol);
      return `
        <article class="stock-card" data-open-stock="${esc(s.symbol)}">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
            <div style="min-width:0;">
              <div class="stock-link">${esc(s.symbol)} <span class="pill">${esc(s.cap)}</span></div>
              <div class="muted" style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(s.name)}</div>
            </div>
            <div style="text-align:right;" class="num" data-flash-key="${esc(s.yahooSymbol)}">
              <div style="font-weight:600;">${fmtPrice(q.price)}</div>
              <div class="${cls}" style="font-size:12px;">${fmtSigned(q.chgPct, 2, '%')}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div class="rs-cell" style="flex:1;">
              <span class="muted" style="font-size:12px;">RS</span>
              <div class="rs-bar-bg"><div class="rs-bar-fill" style="width:${s.rs}%"></div></div>
              <span class="rs-val num">${s.rs}</span>
            </div>
            <button type="button" class="watch-action-btn ${isPinned ? 'pinned' : ''}" data-toggle-watch="${esc(s.symbol)}" aria-label="Pin ${esc(s.symbol)}">
              ${iconSvg('star', 'ic-sm')}
            </button>
          </div>
          <div class="stock-card-metrics num">
            <div><div class="muted">RSI 14</div><div>${s.rsi14 != null ? s.rsi14.toFixed(1) : '—'}</div></div>
            <div><div class="muted">From 52W</div><div>${s.dist52Pct != null ? '-' + s.dist52Pct.toFixed(1) + '%' : '—'}</div></div>
            <div><div class="muted">Vol ratio</div><div>${s.volRatio != null ? s.volRatio.toFixed(2) + 'x' : '—'}</div></div>
          </div>
        </article>
      `;
    }).join('');

    pagEl.innerHTML = `
      <span class="num">Showing ${start + 1}–${Math.min(start + sc.pageSize, total)} of ${total.toLocaleString('en-IN')}</span>
      <div style="display:flex;align-items:center;gap:8px;">
        <select class="input-ctrl" id="screener-pagesize" style="width:auto;height:32px;padding:0 8px;font-size:12px;">
          <option value="50" ${sc.pageSize === 50 ? 'selected' : ''}>50 / page</option>
          <option value="100" ${sc.pageSize === 100 ? 'selected' : ''}>100 / page</option>
        </select>
        <button type="button" class="btn btn-sm" id="btn-prev-page" ${sc.page <= 1 ? 'disabled' : ''}>${iconSvg('chevron-left', 'ic-sm')}</button>
        <span class="num">Page ${sc.page} of ${totalPages}</span>
        <button type="button" class="btn btn-sm" id="btn-next-page" ${sc.page >= totalPages ? 'disabled' : ''}>${iconSvg('chevron-right', 'ic-sm')}</button>
      </div>
    `;
  }

  function exportScreenerCsv() {
    const rows = getFilteredStocks();
    if (!rows.length) return showToast('No matching stocks to export');
    const headers = ['Symbol', 'Name', 'Sector', 'Cap', 'Price', 'DayMovePct', 'RSRank', 'RSI14', 'Dist52WPct', 'Alpha3M', 'VolRatio', 'Volatility1Y', 'Beta1Y', 'Benchmark'];
    const lines = [headers.join(',')].concat(rows.map((s) => [
      s.symbol,
      `"${String(s.name || '').replace(/"/g, '""')}"`,
      `"${String(s.sector || '').replace(/"/g, '""')}"`,
      s.cap,
      s.price,
      s.chgPct,
      s.rs,
      s.rsi14 ?? '',
      s.dist52Pct ?? '',
      s.alpha3M ?? '',
      s.volRatio ?? '',
      s.sd1Y ?? '',
      s.beta1Y ?? '',
      `"${s.benchmarkName || ''}"`
    ].join(',')));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `marketedge-screener-${state.pulse?.meta?.sessionDate || 'eod'}.csv`;
    a.click();
    showToast(`Exported ${rows.length} rows to CSV`);
  }

  /* ==========================================================================
     10. QUARTERLY RESULTS, EARNINGS CALENDAR & MY NOTES
     ========================================================================== */
  const GROWTH_VERIFY_MAX_PCT = 100;
  const GROWTH_VERIFY_MIN_PCT = -60;

  function evaluateQuarterlyGrowthCell({
    metricLabel,
    periodTag,
    pct,
    rawPct,
    currentVal,
    prevVal,
    prevDate,
    currentBasis,
    prevBasis,
    explicitVerify,
    explicitReason,
    formatPrior
  }) {
    const label = `${metricLabel} ${periodTag}`;
    const isKnownBasis = currentBasis === 'Consolidated' || currentBasis === 'Standalone';
    let suppressed = Boolean(explicitVerify);
    let reason = explicitReason || '';

    if (!suppressed && (currentVal == null || !Number.isFinite(Number(currentVal)))) {
      suppressed = true;
      reason = `${label}: current-period figure missing`;
    } else if (!suppressed && !isKnownBasis) {
      suppressed = true;
      reason = `${label}: Standalone/Consolidated basis unverified`;
    } else if (!suppressed && (!prevBasis || prevBasis !== currentBasis)) {
      suppressed = true;
      reason = `${label}: basis mismatch (current ${currentBasis} vs prior ${prevBasis || 'missing'})`;
    } else if (!suppressed && (prevVal == null || !Number.isFinite(Number(prevVal)) || !prevDate)) {
      suppressed = true;
      reason = `${label}: matched prior-period value missing`;
    } else if (!suppressed && Number(prevVal) <= 0) {
      suppressed = true;
      reason = `${label}: prior-period base on ${fmtDateShort(prevDate)} is zero or negative`;
    } else if (!suppressed && (pct == null || !Number.isFinite(Number(pct)))) {
      suppressed = true;
      reason = `${label}: growth unavailable`;
    } else if (!suppressed && Number(pct) > GROWTH_VERIFY_MAX_PCT) {
      suppressed = true;
      reason = `${label} (+${Number(pct).toFixed(1)}%) exceeds +${GROWTH_VERIFY_MAX_PCT}% threshold`;
    } else if (!suppressed && Number(pct) < GROWTH_VERIFY_MIN_PCT) {
      suppressed = true;
      reason = `${label} (${Number(pct).toFixed(1)}%) is below ${GROWTH_VERIFY_MIN_PCT}% threshold`;
    }

    const priorLine = (prevVal != null && prevDate)
      ? `Prior: ${formatPrior(prevVal)} (${fmtDateShort(prevDate)}${prevBasis && prevBasis !== currentBasis ? ` · ${prevBasis}` : ''})`
      : 'Prior period: missing';

    if (suppressed) {
      let baseReason = reason;
      if (!baseReason) {
        baseReason = rawPct != null && Number.isFinite(Number(rawPct))
          ? `${label} calculated at ${Number(rawPct) > 0 ? '+' : ''}${Number(rawPct).toFixed(1)}% (outside -60% to +100% display band)`
          : `${label} could not be verified from matched prior-period filings`;
      } else if (rawPct != null && Number.isFinite(Number(rawPct)) && !baseReason.includes('%')) {
        baseReason = `${baseReason} (calculated ${Number(rawPct) > 0 ? '+' : ''}${Number(rawPct).toFixed(1)}%)`;
      }
      const tipText = /exchange filing|double-check/i.test(baseReason)
        ? baseReason
        : `${baseReason} — double-check against exchange filing.`;
      return `
        <div class="result-growth-block">
          <div class="result-growth-row">
            <span class="result-growth-label">${esc(periodTag)}</span>
            <span class="verify-inline">
              <span class="muted">n/a, verify</span>
              <span class="pill pill-warn pill-compact" tabindex="0" role="button" data-tip="${esc(tipText)}" aria-label="${esc(tipText)}">${iconSvg('alert-triangle', 'ic-sm')}<span>Verify figure</span></span>
            </span>
          </div>
          <div class="result-prior-line">${esc(priorLine)}</div>
        </div>
      `;
    }

    const numPct = Number(pct);
    const dirCls = numPct >= 0 ? 'up' : 'down';
    const arrow = numPct >= 0 ? '▲ +' : '▼ ';
    return `
      <div class="result-growth-block">
        <div class="result-growth-row">
          <span class="result-growth-label">${esc(periodTag)}</span>
          <span class="${dirCls}" style="font-weight:500;">${arrow}${numPct.toFixed(1)}%</span>
        </div>
        <div class="result-prior-line">${esc(priorLine)}</div>
      </div>
    `;
  }

  function renderResultBasisPill(r) {
    const basis = r?.basis;
    if (basis === 'Consolidated' || basis === 'Standalone') {
      return `<span class="pill">${esc(basis)}</span>`;
    }
    return `<span class="pill pill-warn" data-tip="Standalone/Consolidated filing basis could not be confirmed">${iconSvg('alert-triangle', 'ic-sm')}<span>Verify basis</span></span>`;
  }

  function renderQuarterlyKpiBlock(r) {
    const fmtPriorCr = (v) => `₹${Math.round(Number(v)).toLocaleString('en-IN')} Cr`;
    const fmtPriorEps = (v) => `₹${Number(v).toFixed(2)}`;

    const revYoyHtml = evaluateQuarterlyGrowthCell({
      metricLabel: 'Revenue',
      periodTag: 'YoY',
      pct: r.revYoyPct,
      rawPct: r.revYoyRawPct,
      currentVal: r.revCr,
      prevVal: r.revYoyPrevCr,
      prevDate: r.revYoyPrevDate,
      currentBasis: r.basis,
      prevBasis: r.revYoyPrevBasis,
      explicitVerify: r.revYoyVerify,
      explicitReason: r.revYoyVerifyReason,
      formatPrior: fmtPriorCr
    });
    const revQoqHtml = evaluateQuarterlyGrowthCell({
      metricLabel: 'Revenue',
      periodTag: 'QoQ',
      pct: r.revQoqPct,
      rawPct: r.revQoqRawPct,
      currentVal: r.revCr,
      prevVal: r.revQoqPrevCr,
      prevDate: r.revQoqPrevDate,
      currentBasis: r.basis,
      prevBasis: r.revQoqPrevBasis,
      explicitVerify: r.revQoqVerify,
      explicitReason: r.revQoqVerifyReason,
      formatPrior: fmtPriorCr
    });

    const patYoyHtml = evaluateQuarterlyGrowthCell({
      metricLabel: 'Net profit',
      periodTag: 'YoY',
      pct: r.patYoyPct,
      rawPct: r.patYoyRawPct,
      currentVal: r.patCr,
      prevVal: r.patYoyPrevCr,
      prevDate: r.patYoyPrevDate,
      currentBasis: r.basis,
      prevBasis: r.patYoyPrevBasis,
      explicitVerify: r.patYoyVerify,
      explicitReason: r.patYoyVerifyReason,
      formatPrior: fmtPriorCr
    });
    const patQoqHtml = evaluateQuarterlyGrowthCell({
      metricLabel: 'Net profit',
      periodTag: 'QoQ',
      pct: r.patQoqPct,
      rawPct: r.patQoqRawPct,
      currentVal: r.patCr,
      prevVal: r.patQoqPrevCr,
      prevDate: r.patQoqPrevDate,
      currentBasis: r.basis,
      prevBasis: r.patQoqPrevBasis,
      explicitVerify: r.patQoqVerify,
      explicitReason: r.patQoqVerifyReason,
      formatPrior: fmtPriorCr
    });

    const epsYoyHtml = evaluateQuarterlyGrowthCell({
      metricLabel: 'EPS',
      periodTag: 'YoY',
      pct: r.epsYoyPct,
      rawPct: r.epsYoyRawPct,
      currentVal: r.epsActual,
      prevVal: r.epsYoyPrev,
      prevDate: r.epsYoyPrevDate,
      currentBasis: r.basis,
      prevBasis: r.epsYoyPrevBasis,
      explicitVerify: r.epsYoyVerify,
      explicitReason: r.epsYoyVerifyReason,
      formatPrior: fmtPriorEps
    });
    const epsQoqHtml = evaluateQuarterlyGrowthCell({
      metricLabel: 'EPS',
      periodTag: 'QoQ',
      pct: r.epsQoqPct,
      rawPct: r.epsQoqRawPct,
      currentVal: r.epsActual,
      prevVal: r.epsQoqPrev,
      prevDate: r.epsQoqPrevDate,
      currentBasis: r.basis,
      prevBasis: r.epsQoqPrevBasis,
      explicitVerify: r.epsQoqVerify,
      explicitReason: r.epsQoqVerifyReason,
      formatPrior: fmtPriorEps
    });

    return `
      <div class="result-kpi-row num">
        <div class="result-kpi-col">
          <div class="muted" style="font-size:12px;">Revenue</div>
          <div class="result-kpi-val">${esc(r.revDisplay || fmtCr(r.revCr))}</div>
          ${revYoyHtml}
          ${revQoqHtml}
        </div>
        <div class="result-kpi-col">
          <div class="muted" style="font-size:12px;">Net profit</div>
          <div class="result-kpi-val">${esc(r.patDisplay || fmtCr(r.patCr))}</div>
          ${patYoyHtml}
          ${patQoqHtml}
        </div>
        <div class="result-kpi-col">
          <div class="muted" style="font-size:12px;">EPS${r.epsEstimate != null ? ` · Est ₹${fmtNum(r.epsEstimate, 2)}` : ''}</div>
          <div class="result-kpi-val">${r.epsActual != null ? '₹' + fmtNum(r.epsActual, 2) : '—'}</div>
          ${epsYoyHtml}
          ${epsQoqHtml}
        </div>
      </div>
    `;
  }

  function renderResultsView() {
    const grid = document.getElementById('results-grid');
    const sub = document.getElementById('results-subtitle');
    if (!grid) return;
    const all = state.results?.items || [];
    const q = (document.getElementById('results-search')?.value || '').trim().toLowerCase();
    const cap = document.getElementById('results-cap-filter')?.value || 'all';
    const verd = document.getElementById('results-verdict-filter')?.value || 'all';

    const filtered = all.filter((r) => {
      if (cap !== 'all' && r.cap !== cap) return false;
      if (verd !== 'all') {
        const isGrowthBasis = r.verdictBasis === 'growth';
        if (verd === 'BEAT' && !(r.verdict === 'BEAT' && !isGrowthBasis)) return false;
        if (verd === 'MISS' && !(r.verdict === 'MISS' && !isGrowthBasis)) return false;
        if (verd === 'STRONG_GROWTH' && !(r.verdict === 'BEAT' && isGrowthBasis)) return false;
        if (verd === 'DECLINE' && !(r.verdict === 'MISS' && isGrowthBasis)) return false;
        if (verd === 'IN_LINE' && r.verdict !== 'IN_LINE') return false;
      }
      if (q && !`${r.symbol} ${r.name || ''} ${r.sector || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;padding:32px;color:var(--text-muted);">No quarterly results match your filters.</div>`;
      if (sub) sub.textContent = `0 of ${all.length} reported NSE companies in ₹ crore`;
      return;
    }

    grid.innerHTML = filtered.map((r) => {
      const verdictText = r.verdictLabel || r.verdict || 'Reported';
      const news = Array.isArray(r.relatedCoverage) ? r.relatedCoverage : (Array.isArray(r.managementHighlights) ? r.managementHighlights : []);
      const staleFlags = (Array.isArray(r.dataFlags) ? r.dataFlags : []).filter((f) => /Older filing/i.test(f));
      return `
        <article class="result-card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="min-width:0;">
              <button type="button" class="stock-link" data-open-stock="${esc(r.symbol)}">
                <span>${esc(r.symbol)}</span>
                <span class="pill">${esc(r.cap || 'Equity')}</span>
                ${renderResultBasisPill(r)}
              </button>
              <div class="muted" style="font-size:12px;">${esc(r.name)} · Quarter ended ${esc(fmtDateShort(r.periodEnd))}</div>
            </div>
            <span class="pill">${esc(verdictText)}</span>
          </div>

          ${renderQuarterlyKpiBlock(r)}

          ${staleFlags.length ? `
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${staleFlags.map((f) => `<span class="pill pill-warn" tabindex="0" role="button" data-tip="${esc(f)}" aria-label="${esc(f)}">${iconSvg('alert-triangle', 'ic-sm')}<span>Verify figure</span></span>`).join('')}
            </div>
          ` : ''}

          ${r.conclusion ? `<p style="font-size:12px;color:var(--text-muted);">${esc(r.conclusion)}</p>` : ''}

          ${news.length ? `
            <div class="news-list">
              <div style="font-size:12px;font-weight:600;color:var(--text-muted);">Related news and coverage</div>
              ${news.slice(0, 2).map((n) => `
                <div class="news-item">
                  <a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.headline || n.title)}</a>
                  <span class="num" style="white-space:nowrap;flex-shrink:0;">${esc(n.date || '')}</span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </article>
      `;
    }).join('');

    const renderedCount = grid.querySelectorAll('.result-card').length;
    if (sub) sub.textContent = `${renderedCount} of ${all.length} reported NSE companies in ₹ crore`;
  }

  function renderEarningsView() {
    const wrap = document.getElementById('earnings-table-wrap');
    const sub = document.getElementById('earnings-subtitle');
    if (!wrap) return;
    const q = (document.getElementById('earnings-search')?.value || '').trim().toLowerCase();
    const list = state.earnings.filter((e) =>
      !q || `${e.symbol} ${e.company || ''} ${e.sector || ''}`.toLowerCase().includes(q)
    );

    if (sub) sub.textContent = `${list.length} upcoming NSE results sorted chronologically`;

    if (list.length === 0) {
      wrap.innerHTML = `<div style="padding:32px;text-align:center;color:var(--text-muted);">No upcoming earnings events found.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Stock</th>
            <th>Sector</th>
            <th>Status</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((e) => `
            <tr data-open-stock="${esc(e.symbol)}">
              <td class="num" style="white-space:nowrap;font-weight:500;">${esc(e.date || fmtDateShort(e.dateIso))}</td>
              <td>
                <div class="stock-link">${esc(e.symbol)}</div>
                <div class="muted" style="font-size:12px;">${esc(e.company || '')}</div>
              </td>
              <td class="muted" style="font-size:12px;">${esc(e.sector || '—')}</td>
              <td><span class="pill ${/estimated|unverified|verify/i.test(e.status || '') ? 'pill-warn' : ''}">${esc(e.status || 'Scheduled')}</span></td>
              <td class="muted" style="font-size:12px;">${esc(e.details || e.purpose || 'Quarterly financial results')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  function renderNotesView() {
    updateBackupStatusIndicators();
    const list = document.getElementById('notes-list');
    if (!list) return;
    if (state.notes.length === 0) {
      list.innerHTML = `<div class="card" style="padding:32px;text-align:center;color:var(--text-muted);">No notes saved yet. Add a stock note on the left or directly inside any Stock panel.</div>`;
      return;
    }

    list.innerHTML = state.notes.map((n, idx) => {
      const s = state.stockBySymbol.get(n.symbol);
      const q = s ? getDisplayQuote(s.yahooSymbol, s.price, s.chgPct) : null;
      const hasLevels = n.entry != null || n.target != null || n.stop != null;
      let rrText = '';
      if (n.entry > 0 && n.target > 0 && n.stop > 0 && n.entry > n.stop) {
        const rr = (n.target - n.entry) / (n.entry - n.stop);
        if (Number.isFinite(rr) && rr > 0) rrText = `R:R ${rr.toFixed(1)}x`;
      }
      return `
        <article class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" class="stock-link" data-open-stock="${esc(n.symbol)}">${esc(n.symbol)}</button>
              <span class="pill">${esc(n.tag || 'Watchlist')}</span>
              ${q ? `<span class="num muted" style="font-size:12px;">${fmtPrice(q.price)} <span class="${q.chgPct >= 0 ? 'up' : 'down'}">${fmtSigned(q.chgPct, 2, '%')}</span></span>` : ''}
            </div>
            <button type="button" class="icon-btn" data-delete-note="${idx}" aria-label="Delete note for ${esc(n.symbol)}" title="Delete note">
              ${iconSvg('trash-2', 'ic-sm')}
            </button>
          </div>
          ${hasLevels ? `
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;" class="num">
              ${n.entry != null ? `<span class="pill">Entry ₹${fmtNum(n.entry, 2)}</span>` : ''}
              ${n.target != null ? `<span class="pill">Target ₹${fmtNum(n.target, 2)}</span>` : ''}
              ${n.stop != null ? `<span class="pill">Stop ₹${fmtNum(n.stop, 2)}</span>` : ''}
              ${rrText ? `<span class="pill">${esc(rrText)}</span>` : ''}
            </div>
          ` : ''}
          <p style="font-size:14px;white-space:pre-wrap;margin-bottom:8px;">${esc(n.body || n.thesis || '')}</p>
          <div class="muted num" style="font-size:12px;">Updated ${esc(n.updatedAt ? fmtDateShort(n.updatedAt) : 'recently')}${hasLevels ? ' · Price levels plotted on chart' : ''}</div>
        </article>
      `;
    }).join('');
  }

  function parseOptionalPrice(v) {
    if (v === '' || v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Number(n.toFixed(2)) : null;
  }

  function upsertNote(symbol, tag, body, levels = null) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym || (!body.trim() && !levels)) return;
    const now = new Date().toISOString();
    const existingIdx = state.notes.findIndex((n) => n.symbol === sym);
    const prev = existingIdx >= 0 ? state.notes[existingIdx] : null;
    const entryVal = levels ? parseOptionalPrice(levels.entry) : (prev?.entry ?? null);
    const targetVal = levels ? parseOptionalPrice(levels.target) : (prev?.target ?? null);
    const stopVal = levels ? parseOptionalPrice(levels.stop) : (prev?.stop ?? null);
    const entry = {
      symbol: sym,
      tag: tag || 'Watchlist',
      body: String(body || '').trim(),
      entry: entryVal,
      target: targetVal,
      stop: stopVal,
      updatedAt: now
    };
    if (existingIdx >= 0) state.notes[existingIdx] = entry;
    else state.notes.unshift(entry);
    saveNotesToStorage();
    renderNotesView();
    if (state.activeStockSymbol === sym) drawStockChart();
    showToast(`Saved note${entryVal || targetVal || stopVal ? ' & chart levels' : ''} for ${sym}`);
  }

  function exportNotesJson() {
    const exportedAt = new Date().toISOString();
    const payload = {
      exportedAt,
      watchlist: state.watchlist,
      portfolio: state.portfolio,
      notes: state.notes,
      customPresets: state.customPresets
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `marketedge-backup-${exportedAt.slice(0, 10)}.json`;
    a.click();
    recordLastBackup([STORAGE_KEY_NOTES_LAST_EXPORT, STORAGE_KEY_PORTFOLIO_LAST_EXPORT], exportedAt);
    showToast('Exported portfolio, notes, and watchlist backup');
  }

  function importNotesJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const incomingNotes = Array.isArray(data) ? data : (Array.isArray(data.notes) ? data.notes : []);
        const map = new Map(state.notes.map((n) => [n.symbol, n]));
        incomingNotes.forEach((n) => {
          if (n && n.symbol) {
            map.set(String(n.symbol).toUpperCase(), {
              symbol: String(n.symbol).toUpperCase(),
              tag: n.tag || 'Watchlist',
              body: n.body || n.thesis || '',
              entry: parseOptionalPrice(n.entry),
              target: parseOptionalPrice(n.target),
              stop: parseOptionalPrice(n.stop),
              updatedAt: n.updatedAt || new Date().toISOString()
            });
          }
        });
        state.notes = Array.from(map.values());
        saveNotesToStorage();
        if (Array.isArray(data.customPresets) && data.customPresets.length) {
          const pMap = new Map(state.customPresets.map((p) => [p.id, p]));
          data.customPresets.forEach((p) => { if (p && p.id && p.label) pMap.set(p.id, p); });
          state.customPresets = Array.from(pMap.values());
          saveCustomPresets();
          renderPresetTabs();
        }

        let importedHoldings = 0;
        if (Array.isArray(data.portfolio)) {
          const hMap = new Map(state.portfolio.map((h) => [h.symbol, h]));
          data.portfolio.forEach((h) => {
            if (h && h.symbol && Number(h.qty) > 0 && Number(h.avgPrice) > 0) {
              const sym = String(h.symbol).trim().toUpperCase();
              hMap.set(sym, {
                symbol: sym,
                qty: Number(h.qty),
                avgPrice: Number(h.avgPrice),
                updatedAt: h.updatedAt || new Date().toISOString()
              });
              importedHoldings++;
            }
          });
          state.portfolio = Array.from(hMap.values());
          savePortfolioToStorage();
          renderPortfolioView();
        }

        if (Array.isArray(data.watchlist) && data.watchlist.length) {
          state.watchlist = Array.from(new Set([...data.watchlist.map((s) => String(s).toUpperCase()), ...state.watchlist]));
          saveWatchlist();
          renderWatchlist();
        }
        renderNotesView();
        showToast(`Imported ${importedHoldings} holding(s) and ${incomingNotes.length} note(s)`);
      } catch (e) {
        showToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
  }

  /* ==========================================================================
     10B. PORTFOLIO TRACKER ENGINE (LIVE PNL, AUTOCOMPLETE, RESEARCH LINKS)
     ========================================================================== */
  function fmtRupeeSigned(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    const n = Number(val);
    const sign = n > 0 ? '+' : n < 0 ? '-' : '';
    return `${sign}₹${Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function computeHoldingSnapshot(h, totalCurrentValue = 0) {
    const stock = state.stockBySymbol.get(h.symbol);
    const ySym = stock?.yahooSymbol || `${h.symbol}.NS`;
    const quote = getDisplayQuote(ySym, stock?.price ?? h.avgPrice, stock?.chgPct ?? 0);
    const ltp = typeof quote.price === 'number' ? quote.price : h.avgPrice;
    const chgPct = typeof quote.chgPct === 'number' ? quote.chgPct : 0;
    const invested = h.qty * h.avgPrice;
    const current = h.qty * ltp;
    const pnl = current - invested;
    const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
    const prevClose = chgPct > -99.9 ? ltp / (1 + chgPct / 100) : ltp;
    const dayPnl = (ltp - prevClose) * h.qty;
    const weight = totalCurrentValue > 0 ? (current / totalCurrentValue) * 100 : 0;
    return {
      ...h,
      stock,
      yahooSymbol: ySym,
      name: stock?.name || h.symbol,
      sector: stock?.sector || 'Unclassified',
      cap: stock?.cap || 'Equity',
      rs: stock?.rs ?? null,
      dataFlags: stock?.dataFlags || [],
      ltp,
      chgPct,
      isLive: quote.isLive,
      invested,
      current,
      pnl,
      pnlPct,
      dayPnl,
      weight
    };
  }

  function computePortfolioTotals() {
    let totalInvested = 0;
    let totalCurrent = 0;
    let totalDayPnl = 0;
    const raw = state.portfolio.map((h) => computeHoldingSnapshot(h, 0));
    raw.forEach((r) => {
      totalInvested += r.invested;
      totalCurrent += r.current;
      totalDayPnl += r.dayPnl;
    });
    const rows = raw.map((r) => ({
      ...r,
      weight: totalCurrent > 0 ? (r.current / totalCurrent) * 100 : 0
    }));
    const totalPnl = totalCurrent - totalInvested;
    const totalPnlPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;
    const prevTotal = totalCurrent - totalDayPnl;
    const totalDayPnlPct = prevTotal > 0 ? (totalDayPnl / prevTotal) * 100 : 0;
    return { rows, totalInvested, totalCurrent, totalPnl, totalPnlPct, totalDayPnl, totalDayPnlPct };
  }

  function upsertHolding(symbol, qty, buyPrice, exactReplace = false) {
    const sym = String(symbol || '').trim().toUpperCase().replace(/\.NS$/i, '');
    const qNum = Number(qty);
    const pNum = Number(buyPrice);
    if (!sym || !(qNum > 0) || !(pNum > 0)) {
      showToast('Enter a valid NSE symbol, quantity, and buy price');
      return false;
    }

    const idx = state.portfolio.findIndex((h) => h.symbol === sym);
    const now = new Date().toISOString();
    if (idx >= 0 && !exactReplace) {
      const prev = state.portfolio[idx];
      const newQty = prev.qty + qNum;
      const newAvg = (prev.qty * prev.avgPrice + qNum * pNum) / newQty;
      state.portfolio[idx] = {
        symbol: sym,
        qty: Number(newQty.toFixed(4)),
        avgPrice: Number(newAvg.toFixed(2)),
        updatedAt: now
      };
      showToast(`Averaged ${sym}: ${newQty} qty @ ₹${fmtNum(newAvg, 2)}`);
    } else if (idx >= 0) {
      state.portfolio[idx] = {
        symbol: sym,
        qty: Number(qNum.toFixed(4)),
        avgPrice: Number(pNum.toFixed(2)),
        updatedAt: now
      };
      showToast(`Updated ${sym} holding`);
    } else {
      state.portfolio.unshift({
        symbol: sym,
        qty: Number(qNum.toFixed(4)),
        avgPrice: Number(pNum.toFixed(2)),
        updatedAt: now
      });
      showToast(`Added ${sym} to portfolio`);
    }

    savePortfolioToStorage();
    renderPortfolioView();
    renderWatchlist();
    if (state.activeStockSymbol === sym) {
      const compact = state.stockBySymbol.get(sym) || { symbol: sym, name: sym };
      const detail = state.detailCache.get(sym) || compact;
      renderStockPanelContent(detail, compact);
      drawStockChart();
    }
    if (isMarketOpenIST()) pollLiveQuotes();
    return true;
  }

  function removeHolding(symbol) {
    const sym = String(symbol || '').trim().toUpperCase();
    state.portfolio = state.portfolio.filter((h) => h.symbol !== sym);
    if (state.portfolioUi.editingSymbol === sym) cancelPortfolioEdit();
    savePortfolioToStorage();
    renderPortfolioView();
    renderWatchlist();
    if (state.activeStockSymbol === sym) {
      const compact = state.stockBySymbol.get(sym) || { symbol: sym, name: sym };
      const detail = state.detailCache.get(sym) || compact;
      renderStockPanelContent(detail, compact);
      drawStockChart();
    }
    showToast(`Removed ${sym} from portfolio`);
  }

  function startPortfolioEdit(symbol) {
    const h = getHolding(symbol);
    if (!h) return;
    state.portfolioUi.editingSymbol = h.symbol;
    const symIn = document.getElementById('pf-symbol');
    const qtyIn = document.getElementById('pf-qty');
    const priceIn = document.getElementById('pf-buy-price');
    const titleEl = document.getElementById('pf-form-title');
    const submitBtn = document.getElementById('btn-pf-submit');
    const cancelBtn = document.getElementById('btn-pf-cancel-edit');

    if (symIn) { symIn.value = h.symbol; symIn.readOnly = true; }
    if (qtyIn) qtyIn.value = h.qty;
    if (priceIn) priceIn.value = h.avgPrice;
    if (titleEl) titleEl.textContent = `Edit ${h.symbol} position`;
    if (submitBtn) submitBtn.innerHTML = `${iconSvg('check', 'ic-sm')}<span>Update holding</span>`;
    if (cancelBtn) cancelBtn.style.display = 'inline-flex';
    updatePortfolioLtpHint(h.symbol);
    qtyIn?.focus();
  }

  function cancelPortfolioEdit() {
    state.portfolioUi.editingSymbol = null;
    const symIn = document.getElementById('pf-symbol');
    const form = document.getElementById('portfolio-form');
    const titleEl = document.getElementById('pf-form-title');
    const submitBtn = document.getElementById('btn-pf-submit');
    const cancelBtn = document.getElementById('btn-pf-cancel-edit');
    if (symIn) symIn.readOnly = false;
    form?.reset();
    if (titleEl) titleEl.textContent = 'Add holding';
    if (submitBtn) submitBtn.innerHTML = `${iconSvg('plus', 'ic-sm')}<span>Add holding</span>`;
    if (cancelBtn) cancelBtn.style.display = 'none';
    updatePortfolioLtpHint('');
  }

  function updatePortfolioLtpHint(symbol) {
    const hint = document.getElementById('pf-ltp-hint');
    const btnLtp = document.getElementById('btn-pf-use-ltp');
    const sym = String(symbol || '').trim().toUpperCase();
    const s = state.stockBySymbol.get(sym);
    if (!hint || !btnLtp) return;
    if (s) {
      const q = getDisplayQuote(s.yahooSymbol, s.price, s.chgPct);
      hint.textContent = `${s.symbol} current price: ${fmtPrice(q.price)}`;
      btnLtp.style.display = 'inline-flex';
      btnLtp.dataset.ltpVal = q.price;
    } else {
      hint.textContent = '';
      btnLtp.style.display = 'none';
      delete btnLtp.dataset.ltpVal;
    }
  }

  function renderPortfolioAutocomplete(query) {
    const list = document.getElementById('pf-autocomplete');
    if (!list) return;
    const q = String(query || '').trim().toLowerCase();
    if (!q || state.portfolioUi.editingSymbol) {
      list.classList.remove('open');
      list.innerHTML = '';
      return;
    }
    const matches = state.stocks.filter((s) =>
      s.symbol.toLowerCase().includes(q) || (s.name && s.name.toLowerCase().includes(q))
    ).slice(0, 8);

    if (matches.length === 0) {
      list.classList.remove('open');
      list.innerHTML = '';
      return;
    }

    list.innerHTML = matches.map((s) => {
      const qLive = getDisplayQuote(s.yahooSymbol, s.price, s.chgPct);
      return `
        <button type="button" class="autocomplete-item" data-pf-pick="${esc(s.symbol)}">
          <div style="min-width:0;">
            <div style="font-weight:600;font-size:14px;">${esc(s.symbol)}</div>
            <div class="muted" style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px;">${esc(s.name)}</div>
          </div>
          <div class="num" style="text-align:right;font-size:12px;">
            <div style="font-weight:600;">${fmtPrice(qLive.price)}</div>
            <div class="${qLive.chgPct >= 0 ? 'up' : 'down'}">${fmtSigned(qLive.chgPct, 2, '%')}</div>
          </div>
        </button>
      `;
    }).join('');
    list.classList.add('open');
  }

  function renderPortfolioView() {
    updateBackupStatusIndicators();
    const disclaimerEl = document.getElementById('portfolio-disclaimer-text');
    const hasLiveWorker = Boolean(resolveWorkerBaseUrl());
    if (disclaimerEl) {
      disclaimerEl.textContent = hasLiveWorker
        ? 'Holdings are stored locally in your browser. Valuations use the latest NSE EOD snapshot, with delayed live quotes during market hours (9:15–15:30 IST).'
        : 'Holdings are stored locally in your browser. Valuations and PnL use the latest verified NSE end-of-day (EOD) snapshot.';
    }

    const tbody = document.getElementById('portfolio-tbody');
    const cardsEl = document.getElementById('portfolio-cards');
    const allocCard = document.getElementById('portfolio-alloc-card');
    if (!tbody || !cardsEl) return;

    const totals = computePortfolioTotals();

    // Update 4 KPI cards
    const setEl = (id, text, cls) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = text;
      if (cls !== undefined) el.className = cls;
    };

    const eodSessionLabel = state.pulse?.meta?.sessionDate ? `EOD · ${fmtDateShort(state.pulse.meta.sessionDate)}` : 'End of day';
    setEl('pf-kpi-invested', fmtPrice(totals.totalInvested));
    setEl('pf-kpi-count', `${totals.rows.length} ${totals.rows.length === 1 ? 'holding' : 'holdings'}`);
    setEl('pf-kpi-current', fmtPrice(totals.totalCurrent));
    setEl('pf-kpi-mode', state.liveAsOfIST ? `Live · ${state.liveAsOfIST}` : eodSessionLabel);

    const pnlCls = totals.totalPnl > 0 ? 'up' : totals.totalPnl < 0 ? 'down' : 'muted';
    const dayCls = totals.totalDayPnl > 0 ? 'up' : totals.totalDayPnl < 0 ? 'down' : 'muted';

    setEl('pf-kpi-pnl', fmtRupeeSigned(totals.totalPnl), `portfolio-kpi-val ${pnlCls}`);
    setEl('pf-kpi-pnl-pct', fmtSigned(totals.totalPnlPct, 2, '%'), `portfolio-kpi-sub ${pnlCls}`);
    setEl('pf-kpi-day', fmtRupeeSigned(totals.totalDayPnl), `portfolio-kpi-val ${dayCls}`);
    setEl('pf-kpi-day-pct', fmtSigned(totals.totalDayPnlPct, 2, '%'), `portfolio-kpi-sub ${dayCls}`);

    // Weighted Portfolio Beta & RS Risk Strip
    let betaWeightedSum = 0;
    let betaWeightTotal = 0;
    let rsWeightedSum = 0;
    let rsWeightTotal = 0;
    for (const r of totals.rows) {
      const sObj = state.stockBySymbol.get(r.symbol);
      if (sObj?.beta1Y != null && r.current > 0) {
        betaWeightedSum += sObj.beta1Y * r.current;
        betaWeightTotal += r.current;
      }
      if (r.rs != null && r.current > 0) {
        rsWeightedSum += r.rs * r.current;
        rsWeightTotal += r.current;
      }
    }
    if (betaWeightTotal > 0) {
      const portBeta = betaWeightedSum / betaWeightTotal;
      const portRs = rsWeightTotal > 0 ? Math.round(rsWeightedSum / rsWeightTotal) : null;
      setEl('pf-kpi-beta', portBeta.toFixed(2));
      const profile = portBeta >= 1.15 ? 'Higher beta' : portBeta <= 0.85 ? 'Defensive' : 'Market-like';
      setEl('pf-kpi-risk-meta', `${profile}${portRs != null ? ` · Wt RS ${portRs}` : ''}`);
    } else {
      setEl('pf-kpi-beta', '—');
      setEl('pf-kpi-risk-meta', 'Add holdings to compute');
    }

    // Sort holdings
    const sortBy = state.portfolioUi.sortBy;
    const dir = state.portfolioUi.sortDir === 'asc' ? 1 : -1;
    const sorted = [...totals.rows].sort((a, b) => {
      if (sortBy === 'symbol') return a.symbol.localeCompare(b.symbol) * dir;
      return ((a[sortBy] ?? 0) - (b[sortBy] ?? 0)) * dir;
    });

    document.querySelectorAll('#portfolio-table th.sortable').forEach((th) => {
      th.classList.toggle('sorted', th.dataset.pfSort === sortBy);
    });

    // Sector & Market-Cap allocation breakdown
    if (allocCard) {
      if (sorted.length > 0 && totals.totalCurrent > 0) {
        const secMap = new Map();
        const capMap = new Map();
        sorted.forEach((r) => {
          secMap.set(r.sector, (secMap.get(r.sector) || 0) + r.current);
          const capTier = state.stockBySymbol.get(r.symbol)?.cap || 'Other';
          capMap.set(capTier, (capMap.get(capTier) || 0) + r.current);
        });
        const secList = Array.from(secMap.entries())
          .map(([sector, val]) => ({ sector, pct: (val / totals.totalCurrent) * 100 }))
          .sort((a, b) => b.pct - a.pct);
        const capOrder = ['Large-Cap', 'Mid-Cap', 'Small-Cap', 'Micro-Cap', 'Other'];
        const capList = Array.from(capMap.entries())
          .map(([cap, val]) => ({ cap, pct: (val / totals.totalCurrent) * 100 }))
          .sort((a, b) => capOrder.indexOf(a.cap) - capOrder.indexOf(b.cap));
        const opacities = [1, 0.78, 0.58, 0.42, 0.28, 0.18];

        const topSec = secList[0];
        const secNote = document.getElementById('portfolio-sector-note');
        if (secNote) {
          secNote.textContent = topSec && topSec.pct >= 35
            ? `Concentration: ${topSec.sector} is ${topSec.pct.toFixed(1)}% of portfolio`
            : 'Weighted by current market value';
        }

        document.getElementById('portfolio-alloc-bar').innerHTML = secList.map((s, i) =>
          `<div style="width:${s.pct.toFixed(1)}%;background:var(--accent);opacity:${opacities[i % opacities.length]};" data-tip="${esc(s.sector)}: ${s.pct.toFixed(1)}%"></div>`
        ).join('');
        document.getElementById('portfolio-alloc-legend').innerHTML = secList.slice(0, 6).map((s, i) =>
          `<span><span class="alloc-dot" style="background:var(--accent);opacity:${opacities[i % opacities.length]};"></span>${esc(s.sector)} <strong>${s.pct.toFixed(1)}%</strong></span>`
        ).join('');

        const capBar = document.getElementById('portfolio-cap-bar');
        const capLeg = document.getElementById('portfolio-cap-legend');
        if (capBar && capLeg) {
          capBar.innerHTML = capList.map((c, i) =>
            `<div style="width:${c.pct.toFixed(1)}%;background:var(--accent);opacity:${opacities[i % opacities.length]};" data-tip="${esc(c.cap)}: ${c.pct.toFixed(1)}%"></div>`
          ).join('');
          capLeg.innerHTML = capList.map((c, i) =>
            `<span><span class="alloc-dot" style="background:var(--accent);opacity:${opacities[i % opacities.length]};"></span>${esc(c.cap)} <strong>${c.pct.toFixed(1)}%</strong></span>`
          ).join('');
        }
        allocCard.style.display = 'block';
      } else {
        allocCard.style.display = 'none';
      }
    }

    renderPositionSizer();

    if (sorted.length === 0) {
      const emptyHtml = `
        <div style="padding:32px;text-align:center;">
          <div style="font-weight:600;margin-bottom:4px;">No holdings added yet</div>
          <div class="muted" style="font-size:12px;">Enter an NSE stock symbol, quantity, and buy price above to track valuation &amp; PnL and link directly to the research terminal.</div>
        </div>
      `;
      tbody.innerHTML = `<tr><td colspan="10">${emptyHtml}</td></tr>`;
      cardsEl.innerHTML = `<div class="card">${emptyHtml}</div>`;
      return;
    }

    tbody.innerHTML = sorted.map((r) => {
      const pCls = r.pnl > 0 ? 'up' : r.pnl < 0 ? 'down' : 'muted';
      const dCls = r.dayPnl > 0 ? 'up' : r.dayPnl < 0 ? 'down' : 'muted';
      const cCls = r.chgPct > 0 ? 'up' : r.chgPct < 0 ? 'down' : 'muted';
      const hasFlag = r.dataFlags && r.dataFlags.length > 0;
      return `
        <tr data-open-stock="${esc(r.symbol)}">
          <td>
            <div class="stock-link">
              <span>${esc(r.symbol)}</span>
              ${r.rs != null ? `<span class="pill num" style="padding:0 6px;font-size:12px;">RS ${r.rs}</span>` : ''}
              ${hasFlag ? `<span class="warn" data-tip="${esc(r.dataFlags.join(' '))}">${iconSvg('alert-triangle', 'ic-sm')}</span>` : ''}
            </div>
            <div class="muted" style="font-size:12px;max-width:210px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(r.name)}</div>
          </td>
          <td class="num-col num">${fmtNum(r.qty, Number.isInteger(r.qty) ? 0 : 2)}</td>
          <td class="num-col num">${fmtPrice(r.avgPrice)}</td>
          <td class="num-col num" data-flash-key="${esc(r.yahooSymbol)}">
            <div>${fmtPrice(r.ltp)}</div>
            <div class="${cCls}" style="font-size:12px;">${fmtSigned(r.chgPct, 2, '%')}</div>
          </td>
          <td class="num-col num">${fmtPrice(r.invested)}</td>
          <td class="num-col num" data-flash-key="${esc(r.yahooSymbol)}" style="font-weight:500;">${fmtPrice(r.current)}</td>
          <td class="num-col num ${dCls}" data-flash-key="${esc(r.yahooSymbol)}">${fmtRupeeSigned(r.dayPnl)}</td>
          <td class="num-col num ${pCls}" data-flash-key="${esc(r.yahooSymbol)}">
            <div style="font-weight:600;">${fmtRupeeSigned(r.pnl)}</div>
            <div style="font-size:12px;">${fmtSigned(r.pnlPct, 2, '%')}</div>
          </td>
          <td class="num-col num">
            <div style="display:inline-flex;align-items:center;gap:6px;min-width:68px;justify-content:flex-end;">
              <div class="rs-bar-bg" style="min-width:36px;max-width:44px;"><div class="rs-bar-fill" style="width:${Math.min(100, r.weight).toFixed(1)}%"></div></div>
              <span style="font-size:12px;">${r.weight.toFixed(1)}%</span>
            </div>
          </td>
          <td class="num-col" style="white-space:nowrap;">
            <button type="button" class="icon-btn" data-pf-edit="${esc(r.symbol)}" title="Edit holding" aria-label="Edit ${esc(r.symbol)}">${iconSvg('edit-3', 'ic-sm')}</button>
            <button type="button" class="icon-btn" data-pf-remove="${esc(r.symbol)}" title="Remove holding" aria-label="Remove ${esc(r.symbol)}">${iconSvg('trash-2', 'ic-sm')}</button>
          </td>
        </tr>
      `;
    }).join('');

    cardsEl.innerHTML = sorted.map((r) => {
      const pCls = r.pnl > 0 ? 'up' : r.pnl < 0 ? 'down' : 'muted';
      const dCls = r.dayPnl > 0 ? 'up' : r.dayPnl < 0 ? 'down' : 'muted';
      return `
        <article class="stock-card" data-open-stock="${esc(r.symbol)}">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
            <div>
              <div class="stock-link">${esc(r.symbol)} ${r.rs != null ? `<span class="pill num">RS ${r.rs}</span>` : ''}</div>
              <div class="muted" style="font-size:12px;">${fmtNum(r.qty, Number.isInteger(r.qty) ? 0 : 2)} qty @ ${fmtPrice(r.avgPrice)} · ${r.weight.toFixed(1)}% wt</div>
            </div>
            <div class="num" style="text-align:right;" data-flash-key="${esc(r.yahooSymbol)}">
              <div class="${pCls}" style="font-weight:600;">${fmtRupeeSigned(r.pnl)}</div>
              <div class="${pCls}" style="font-size:12px;">${fmtSigned(r.pnlPct, 2, '%')}</div>
            </div>
          </div>
          <div class="stock-card-metrics num">
            <div><div class="muted">LTP</div><div>${fmtPrice(r.ltp)}</div></div>
            <div><div class="muted">Current</div><div>${fmtPrice(r.current)}</div></div>
            <div><div class="muted">Day's PnL</div><div class="${dCls}">${fmtRupeeSigned(r.dayPnl)}</div></div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:4px;border-top:1px solid var(--border-subtle);">
            <button type="button" class="btn btn-sm" data-pf-edit="${esc(r.symbol)}">${iconSvg('edit-3', 'ic-sm')}<span>Edit</span></button>
            <button type="button" class="btn btn-sm" data-pf-remove="${esc(r.symbol)}">${iconSvg('trash-2', 'ic-sm')}<span>Remove</span></button>
          </div>
        </article>
      `;
    }).join('');
  }

  function exportPortfolioCsv() {
    const totals = computePortfolioTotals();
    if (!totals.rows.length) return showToast('No holdings to export');
    const headers = ['Symbol', 'Name', 'Sector', 'Qty', 'AvgBuyPrice', 'LTP', 'Invested', 'CurrentValue', 'DayPnL', 'TotalPnL', 'TotalPnLPct', 'WeightPct', 'RSRank'];
    const lines = [headers.join(',')].concat(totals.rows.map((r) => [
      r.symbol,
      `"${String(r.name || '').replace(/"/g, '""')}"`,
      `"${String(r.sector || '').replace(/"/g, '""')}"`,
      r.qty,
      r.avgPrice.toFixed(2),
      r.ltp.toFixed(2),
      r.invested.toFixed(2),
      r.current.toFixed(2),
      r.dayPnl.toFixed(2),
      r.pnl.toFixed(2),
      r.pnlPct.toFixed(2),
      r.weight.toFixed(2),
      r.rs ?? ''
    ].join(',')));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `marketedge-portfolio-${state.pulse?.meta?.sessionDate || 'eod'}.csv`;
    a.click();
    recordLastBackup([STORAGE_KEY_PORTFOLIO_LAST_EXPORT]);
    showToast(`Exported ${totals.rows.length} holding(s) to CSV`);
  }

  /* ==========================================================================
     10B. POSITION-SIZE & RISK CALCULATOR + COMPARE STOCKS MODAL (2–4)
     ========================================================================== */
  function renderPositionSizer(autoFillFromSymbol = false) {
    const outEl = document.getElementById('sizer-output');
    if (!outEl) return;

    const symIn = document.getElementById('sizer-symbol');
    const capIn = document.getElementById('sizer-capital');
    const riskIn = document.getElementById('sizer-risk-pct');
    const entryIn = document.getElementById('sizer-entry');
    const stopIn = document.getElementById('sizer-stop');

    const sym = String(symIn?.value || '').trim().toUpperCase();
    const matchedStock = sym ? state.stockBySymbol.get(sym) : null;
    if (autoFillFromSymbol && matchedStock && entryIn && stopIn) {
      const q = getDisplayQuote(matchedStock.yahooSymbol, matchedStock.price, matchedStock.chgPct);
      const ltp = Number(q.price);
      if (Number.isFinite(ltp) && ltp > 0) {
        entryIn.value = ltp.toFixed(2);
        const dailyVolPct = matchedStock.sd1Y ? (matchedStock.sd1Y / Math.sqrt(252)) : 2.2;
        const stopPct = Math.min(8, Math.max(3, dailyVolPct * 2));
        stopIn.value = (ltp * (1 - stopPct / 100)).toFixed(2);
      }
    }

    const capital = Number(capIn?.value);
    const riskPct = Number(riskIn?.value);
    const entry = Number(entryIn?.value);
    const stop = Number(stopIn?.value);

    if (!Number.isFinite(capital) || capital <= 0 || !Number.isFinite(riskPct) || riskPct <= 0) {
      outEl.innerHTML = `<div class="muted" style="grid-column:1/-1;font-size:12px;">Enter account capital and max risk % to size a position.</div>`;
      return;
    }

    const maxRiskRs = capital * (riskPct / 100);
    if (!Number.isFinite(entry) || entry <= 0 || !Number.isFinite(stop) || stop <= 0 || Math.abs(entry - stop) < 0.001) {
      outEl.innerHTML = `
        <div class="sizer-stat">
          <div class="muted" style="font-size:12px;">Max risk budget (${riskPct.toFixed(1)}%)</div>
          <div style="font-weight:600;font-size:16px;">${fmtPrice(maxRiskRs)}</div>
        </div>
        <div class="sizer-stat" style="grid-column:span 2;">
          <div class="muted" style="font-size:12px;">Next step</div>
          <div class="muted" style="font-size:12px;">Enter an entry &amp; stop price (or type an NSE symbol above to auto-fill LTP &amp; volatility stop).</div>
        </div>
      `;
      return;
    }

    const isShort = stop > entry;
    const riskPerShare = Math.abs(entry - stop);
    const stopDistPct = (riskPerShare / entry) * 100;
    const rawShares = Math.floor(maxRiskRs / riskPerShare);
    const maxAffordableShares = Math.floor(capital / entry);
    const capped = rawShares > maxAffordableShares;
    const shares = Math.max(0, rawShares);
    const posVal = shares * entry;
    const posPct = (posVal / capital) * 100;
    const target2R = isShort ? entry - 2 * riskPerShare : entry + 2 * riskPerShare;
    const target3R = isShort ? entry - 3 * riskPerShare : entry + 3 * riskPerShare;

    outEl.innerHTML = `
      <div class="sizer-stat">
        <div class="muted" style="font-size:12px;">Suggested shares${isShort ? ' (Short)' : ''}</div>
        <div style="font-weight:600;font-size:16px;">${shares.toLocaleString('en-IN')}</div>
        <div class="muted" style="font-size:12px;">${capped ? `<span class="pill pill-warn" style="margin-top:2px;">Cap at ${maxAffordableShares.toLocaleString('en-IN')}</span>` : `${posPct.toFixed(1)}% of capital`}</div>
      </div>
      <div class="sizer-stat">
        <div class="muted" style="font-size:12px;">Position value</div>
        <div style="font-weight:600;font-size:16px;">${fmtPrice(posVal)}</div>
        <div class="muted" style="font-size:12px;">@ ${fmtPrice(entry)}</div>
      </div>
      <div class="sizer-stat">
        <div class="muted" style="font-size:12px;">Max risk (${riskPct.toFixed(1)}%)</div>
        <div style="font-weight:600;font-size:16px;">${fmtPrice(shares * riskPerShare)}</div>
        <div class="muted" style="font-size:12px;">Budget ${fmtPrice(maxRiskRs)}</div>
      </div>
      <div class="sizer-stat">
        <div class="muted" style="font-size:12px;">Risk / share</div>
        <div style="font-weight:600;font-size:16px;">₹${fmtNum(riskPerShare, 2)}</div>
        <div class="muted" style="font-size:12px;">${stopDistPct.toFixed(2)}% stop width</div>
      </div>
      <div class="sizer-stat">
        <div class="muted" style="font-size:12px;">2R target</div>
        <div style="font-weight:600;font-size:16px;">${fmtPrice(target2R)}</div>
        <div class="up" style="font-size:12px;">+${(stopDistPct * 2).toFixed(1)}%</div>
      </div>
      <div class="sizer-stat">
        <div class="muted" style="font-size:12px;">3R target</div>
        <div style="font-weight:600;font-size:16px;">${fmtPrice(target3R)}</div>
        <div class="up" style="font-size:12px;">+${(stopDistPct * 3).toFixed(1)}%</div>
      </div>
    `;
  }

  function updateCompareBadge() {
    const badge = document.getElementById('compare-count-badge');
    const btn = document.getElementById('btn-open-compare');
    const count = state.compareList.length;
    if (badge) badge.textContent = String(count);
    if (btn) btn.classList.toggle('btn-primary', count >= 2);
  }

  function toggleCompareSymbol(symbol, ev) {
    if (ev) ev.stopPropagation();
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return;
    const idx = state.compareList.indexOf(sym);
    if (idx >= 0) {
      state.compareList.splice(idx, 1);
      showToast(`Removed ${sym} from compare`);
    } else {
      if (state.compareList.length >= 4) {
        showToast('Compare holds up to 4 stocks — remove one first');
        return;
      }
      state.compareList.push(sym);
      showToast(`Added ${sym} to compare (${state.compareList.length}/4)`);
    }
    saveCompareList();
    updateCompareBadge();
    if (state.view === 'screener') renderScreener();
    if (state.activeStockSymbol === sym) updateStockPanelHeaderPrice();
    if (document.getElementById('modal-compare')?.classList.contains('open')) {
      renderCompareModal();
    }
  }

  function openCompareModal() {
    renderCompareModal();
    document.getElementById('modal-compare')?.classList.add('open');
  }

  function closeCompareModal() {
    document.getElementById('modal-compare')?.classList.remove('open');
  }

  function formatCompareGrowthCell(pct, isVerify, verifyReason) {
    if (isVerify) {
      return `<span class="pill pill-warn" data-tip="${esc(verifyReason || 'Growth suppressed — verify figure against exchange filing')}">n/a, verify</span>`;
    }
    if (pct == null || Number.isNaN(Number(pct))) return `<span class="muted">—</span>`;
    const cls = Number(pct) >= 0 ? 'up' : 'down';
    return `<span class="${cls}">${fmtSigned(Number(pct), 1, '%')}</span>`;
  }

  function renderCompareModal() {
    const body = document.getElementById('compare-modal-body');
    if (!body) return;

    const selected = state.compareList
      .map((sym) => state.stockBySymbol.get(sym))
      .filter(Boolean);

    const chipsHtml = `
      <div class="compare-chips-bar">
        ${state.compareList.map((sym) => `
          <span class="compare-chip">
            <span>${esc(sym)}</span>
            <button type="button" class="preset-del-btn" data-toggle-compare="${esc(sym)}" aria-label="Remove ${esc(sym)}">×</button>
          </span>
        `).join('')}
        ${state.compareList.length < 4 ? `
          <div style="display:inline-flex;align-items:center;gap:6px;margin-left:auto;">
            <input type="text" id="compare-add-input" class="input-ctrl" list="compare-stock-datalist" placeholder="Add symbol (e.g. RELIANCE)" style="width:190px;height:32px;font-size:12px;" autocomplete="off">
            <datalist id="compare-stock-datalist">
              ${state.stocks.slice(0, 200).map((s) => `<option value="${esc(s.symbol)}">${esc(s.name || s.symbol)}</option>`).join('')}
            </datalist>
            <button type="button" class="btn btn-sm" id="btn-compare-add">Add</button>
          </div>
        ` : `<span class="muted" style="font-size:12px;margin-left:auto;">Maximum 4 stocks selected</span>`}
      </div>
    `;

    if (selected.length < 2) {
      const suggestions = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY'].filter((sym) => state.stockBySymbol.has(sym) && !state.compareList.includes(sym));
      body.innerHTML = `
        ${chipsHtml}
        <div class="card" style="text-align:center;padding:24px;">
          <div style="font-weight:600;margin-bottom:6px;">Select at least 2 stocks to compare side-by-side</div>
          <div class="muted" style="font-size:12px;margin-bottom:14px;">Use the Compare icon in the Screener table, inside any Stock Drawer, or add symbols above.</div>
          ${suggestions.length ? `
            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
              ${suggestions.map((sym) => `<button type="button" class="btn btn-sm" data-toggle-compare="${esc(sym)}">+ ${esc(sym)}</button>`).join('')}
            </div>
          ` : ''}
        </div>
      `;
      return;
    }

    const rows = [
      {
        label: 'Price & 1D move',
        render: (s) => {
          const q = getDisplayQuote(s.yahooSymbol, s.price, s.chgPct);
          const cls = (q.chgPct ?? 0) >= 0 ? 'up' : 'down';
          return `<div style="font-weight:600;">${fmtPrice(q.price)}</div><div class="${cls}" style="font-size:12px;">${fmtSigned(q.chgPct, 2, '%')}</div>`;
        }
      },
      { label: 'Market cap', render: (s) => `${fmtCr(s.marketCapCr)} <span class="muted" style="font-size:12px;">${esc(s.cap || '')}</span>` },
      { label: 'Sector', render: (s) => `<span style="white-space:normal;">${esc(s.sector || '—')}</span>` },
      {
        label: 'RS rank',
        render: (s) => s.rs != null
          ? `<div style="display:inline-flex;align-items:center;gap:6px;justify-content:flex-end;"><div class="rs-bar-bg" style="width:48px;"><div class="rs-bar-fill" style="width:${s.rs}%;"></div></div><strong>${s.rs}</strong></div>`
          : '—'
      },
      {
        label: '3M alpha',
        render: (s) => s.alpha3M != null
          ? `<span class="${s.alpha3M >= 0 ? 'up' : 'down'}">${fmtSigned(s.alpha3M, 1, '%')}</span>`
          : '<span class="muted">—</span>'
      },
      { label: 'RSI 14', render: (s) => s.rsi14 != null ? s.rsi14.toFixed(1) : '—' },
      { label: 'From 52W high', render: (s) => s.dist52Pct != null ? `-${s.dist52Pct.toFixed(1)}%` : '—' },
      { label: '1Y volatility (SD)', render: (s) => s.sd1Y != null ? `${Number(s.sd1Y).toFixed(1)}%` : '—' },
      { label: '1Y beta', render: (s) => s.beta1Y != null ? Number(s.beta1Y).toFixed(2) : '—' },
      { label: 'Volume ratio', render: (s) => s.volRatio != null ? `${Number(s.volRatio).toFixed(2)}x` : '—' },
      {
        label: 'Latest Qtr Revenue YoY',
        render: (s) => {
          const r = state.resultBySymbol.get(s.symbol);
          if (!r) return '<span class="muted">—</span>';
          return `<div>${esc(r.revDisplay || fmtCr(r.revCr))}</div><div>${formatCompareGrowthCell(r.revYoyPct, r.revYoyVerify, r.revYoyVerifyReason)}</div>`;
        }
      },
      {
        label: 'Latest Qtr PAT YoY',
        render: (s) => {
          const r = state.resultBySymbol.get(s.symbol);
          if (!r) return '<span class="muted">—</span>';
          return `<div>${esc(r.patDisplay || fmtCr(r.patCr))}</div><div>${formatCompareGrowthCell(r.patYoyPct, r.patYoyVerify, r.patYoyVerifyReason)}</div>`;
        }
      },
      {
        label: 'Operating margin (OPM)',
        render: (s) => {
          const r = state.resultBySymbol.get(s.symbol);
          return r?.opMarginPct != null ? `${Number(r.opMarginPct).toFixed(1)}%` : '<span class="muted">—</span>';
        }
      },
      {
        label: 'Promoter holding',
        render: (s) => {
          const sh = state.resultBySymbol.get(s.symbol)?.shareholding;
          if (!sh || sh.latestPromoterPct == null) return '<span class="muted">—</span>';
          const d = sh.promoterDelta4Q;
          const dHtml = d != null && Math.abs(d) >= 0.05
            ? `<div class="${d > 0 ? 'up' : 'down'}" style="font-size:12px;">${fmtSigned(d, 2, '%')} (4Q)</div>`
            : `<div class="muted" style="font-size:12px;">${esc(sh.latestPeriod || '')}</div>`;
          return `<div>${Number(sh.latestPromoterPct).toFixed(2)}%</div>${dHtml}`;
        }
      },
      {
        label: 'Promoter pledge',
        render: (s) => {
          const sh = state.resultBySymbol.get(s.symbol)?.shareholding;
          if (!sh || sh.latestPledgePct == null) return '<span class="muted">—</span>';
          const p = Number(sh.latestPledgePct);
          return p > 0
            ? `<span class="pill pill-warn">${p.toFixed(2)}% pledged</span>`
            : `<span>0.00%</span>`;
        }
      },
      {
        label: 'Dividend yield',
        render: (s) => {
          const dy = state.resultBySymbol.get(s.symbol)?.corporateActions?.dividendYieldPct;
          return dy != null ? `${Number(dy).toFixed(2)}%` : '<span class="muted">—</span>';
        }
      }
    ];

    body.innerHTML = `
      ${chipsHtml}
      <div class="compare-table-wrap">
        <table class="compact-data-table num">
          <thead>
            <tr>
              <th>Metric</th>
              ${selected.map((s) => `
                <th class="num-col">
                  <button type="button" class="stock-link" data-compare-open="${esc(s.symbol)}" style="margin-left:auto;">${esc(s.symbol)}</button>
                </th>
              `).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows.map((row) => `
              <tr>
                <td style="font-weight:500;color:var(--text-muted);">${esc(row.label)}</td>
                ${selected.map((s) => `<td class="num-col">${row.render(s)}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  /* ==========================================================================
     11. WIDE SLIDE-OVER STOCK PANEL + HIGH-DPI TECHNICAL CANVAS CHART
     ========================================================================== */
  async function openStockPanel(symbol, updateHash = true) {
    const sym = String(symbol || '').trim().toUpperCase();
    if (!sym) return;
    state.activeStockSymbol = sym;
    closeMobileSidebar();

    const panel = document.getElementById('stock-panel');
    const backdrop = document.getElementById('stock-panel-backdrop');
    if (panel) panel.classList.add('open');
    if (backdrop) backdrop.classList.add('open');

    if (updateHash && window.location.hash !== `#/stock/${sym}`) {
      history.pushState(null, '', `#/stock/${sym}`);
    }

    renderWatchlist();
    const compact = state.stockBySymbol.get(sym) || { symbol: sym, name: sym };
    renderStockPanelShell(compact);

    // Fetch full quant detail, daily history (3Y), and Nifty 50 benchmark bars (cached once) in parallel
    const safe = sanitizeSym(sym);
    const [detailRes, histRes, niftyRes] = await Promise.allSettled([
      state.detailCache.has(sym)
        ? Promise.resolve(state.detailCache.get(sym))
        : fetchJson(`data/stocks/${safe}.json`).then((d) => { state.detailCache.set(sym, d); return d; }),
      state.historyCache.has(sym)
        ? Promise.resolve(state.historyCache.get(sym))
        : fetchJson(`data/history/${safe}.json`).then((h) => { state.historyCache.set(sym, h); return h; }),
      state.niftyBars
        ? Promise.resolve(state.niftyBars)
        : fetchJson('data/history/_NIFTY50.json').then((n) => {
            const arr = Array.isArray(n?.bars) ? n.bars : [];
            state.niftyBars = arr;
            return arr;
          })
    ]);

    if (state.activeStockSymbol !== sym) return; // User switched stock mid-fetch

    const detail = detailRes.status === 'fulfilled' ? detailRes.value : compact;
    const hist = histRes.status === 'fulfilled' ? histRes.value : null;
    if (niftyRes.status === 'fulfilled' && Array.isArray(niftyRes.value)) {
      state.niftyBars = niftyRes.value;
    }
    state.chartState.bars = Array.isArray(hist?.bars) ? hist.bars : (Array.isArray(hist?.candles) ? hist.candles : []);
    state.chartState.hoverIdx = null;
    state.chartState.dragStartIdx = null;
    state.chartState.dragEndIdx = null;
    state.chartState.isDragging = false;
    state.chartState.rsNewHigh = false;

    renderStockPanelContent(detail, compact);
    drawStockChart();
  }

  function closeStockPanel(updateHash = true) {
    state.activeStockSymbol = null;
    document.getElementById('stock-panel')?.classList.remove('open');
    document.getElementById('stock-panel-backdrop')?.classList.remove('open');
    if (updateHash && window.location.hash.startsWith('#/stock/')) {
      history.pushState(null, '', `#/${state.view}`);
    }
    renderWatchlist();
  }

  function updateStockPanelHeaderPrice() {
    if (!state.activeStockSymbol) return;
    const compact = state.stockBySymbol.get(state.activeStockSymbol);
    if (!compact) return;
    const head = document.getElementById('stock-panel-head');
    if (!head) return;
    const q = getDisplayQuote(compact.yahooSymbol, compact.price, compact.chgPct);
    const cls = q.chgPct > 0 ? 'up' : q.chgPct < 0 ? 'down' : 'muted';
    const priceEl = head.querySelector('[data-panel-price]');
    const chgEl = head.querySelector('[data-panel-chg]');
    if (priceEl) priceEl.textContent = fmtPrice(q.price);
    if (chgEl) {
      chgEl.textContent = fmtSigned(q.chgPct, 2, '%');
      chgEl.className = `num ${cls}`;
    }
    const pinBtn = head.querySelector('[data-toggle-watch]');
    if (pinBtn) {
      const pinned = state.watchlist.includes(compact.symbol);
      pinBtn.classList.toggle('btn-primary', pinned);
      pinBtn.innerHTML = `${iconSvg(pinned ? 'check' : 'plus', 'ic-sm')}<span>${pinned ? 'In watchlist' : 'Watchlist'}</span>`;
    }
    const cmpBtn = head.querySelector('[data-toggle-compare]');
    if (cmpBtn) {
      const compared = state.compareList.includes(compact.symbol);
      cmpBtn.classList.toggle('btn-primary', compared);
      cmpBtn.innerHTML = `${iconSvg('bar-chart-2', 'ic-sm')}<span>${compared ? 'Comparing' : 'Compare'}</span>`;
    }
    // Live-update Your Position PnL card if held
    const posBox = document.getElementById('panel-position-card');
    const holding = getHolding(compact.symbol);
    if (posBox && holding) {
      const totals = computePortfolioTotals();
      const snap = totals.rows.find((r) => r.symbol === compact.symbol) || computeHoldingSnapshot(holding, 0);
      const pCls = snap.pnl > 0 ? 'up' : snap.pnl < 0 ? 'down' : 'muted';
      const dCls = snap.dayPnl > 0 ? 'up' : snap.dayPnl < 0 ? 'down' : 'muted';
      const curEl = posBox.querySelector('[data-pos-current]');
      const pnlEl = posBox.querySelector('[data-pos-pnl]');
      const dayEl = posBox.querySelector('[data-pos-day]');
      if (curEl) curEl.textContent = fmtPrice(snap.current);
      if (pnlEl) {
        pnlEl.textContent = `${fmtRupeeSigned(snap.pnl)} (${fmtSigned(snap.pnlPct, 2, '%')})`;
        pnlEl.className = `num ${pCls}`;
      }
      if (dayEl) {
        dayEl.textContent = fmtRupeeSigned(snap.dayPnl);
        dayEl.className = `num ${dCls}`;
      }
    }
  }

  function renderStockPanelShell(compact) {
    const head = document.getElementById('stock-panel-head');
    const body = document.getElementById('stock-panel-body');
    const q = getDisplayQuote(compact.yahooSymbol, compact.price, compact.chgPct);
    const cls = (q.chgPct ?? 0) > 0 ? 'up' : (q.chgPct ?? 0) < 0 ? 'down' : 'muted';
    const pinned = state.watchlist.includes(compact.symbol);
    const compared = state.compareList.includes(compact.symbol);

    head.innerHTML = `
      <div style="min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <h2 style="font-size:24px;font-weight:600;line-height:1.25;">${esc(compact.symbol)}</h2>
          ${compact.cap ? `<span class="pill">${esc(compact.cap)}</span>` : ''}
          ${compact.sector ? `<span class="pill">${esc(compact.sector)}</span>` : ''}
        </div>
        <div class="muted" style="font-size:12px;margin-top:2px;">${esc(compact.name || '')}</div>
        <div style="display:flex;align-items:baseline;gap:12px;margin-top:8px;" data-flash-key="${esc(compact.yahooSymbol || compact.symbol)}">
          <span style="font-size:28px;font-weight:600;line-height:1.15;" class="num" data-panel-price>${fmtPrice(q.price)}</span>
          <span class="num ${cls}" style="font-weight:600;" data-panel-chg>${fmtSigned(q.chgPct, 2, '%')}</span>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm ${compared ? 'btn-primary' : ''}" data-toggle-compare="${esc(compact.symbol)}">
          ${iconSvg('bar-chart-2', 'ic-sm')}
          <span>${compared ? 'Comparing' : 'Compare'}</span>
        </button>
        <button type="button" class="btn btn-sm ${pinned ? 'btn-primary' : ''}" data-toggle-watch="${esc(compact.symbol)}">
          ${iconSvg(pinned ? 'check' : 'plus', 'ic-sm')}
          <span>${pinned ? 'In watchlist' : 'Watchlist'}</span>
        </button>
        <button type="button" class="icon-btn" id="btn-close-stock-panel" aria-label="Close stock panel">
          ${iconSvg('x', 'ic-lg')}
        </button>
      </div>
    `;

    body.innerHTML = `
      <div class="skel skel-line" style="height:28px;"></div>
      <div class="skel skel-block" style="height:260px;"></div>
      <div class="skel skel-block" style="height:120px;"></div>
    `;
  }

  function buildInlineSparklineSvg(values) {
    const valid = values.map((v, i) => ({ v: Number(v), i })).filter((d) => Number.isFinite(d.v));
    if (valid.length < 2) return `<div class="muted" style="font-size:12px;height:36px;display:flex;align-items:center;">Insufficient history</div>`;
    const w = 160;
    const h = 36;
    const padX = 4;
    const padY = 5;
    const minV = Math.min(...valid.map((d) => d.v));
    const maxV = Math.max(...valid.map((d) => d.v));
    const span = Math.max(0.0001, maxV - minV);
    const pts = valid.map((d, idx) => {
      const x = padX + (idx / Math.max(1, valid.length - 1)) * (w - padX * 2);
      const y = padY + (1 - (d.v - minV) / span) * (h - padY * 2);
      return [x, y];
    });
    const polyPoints = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1];
    const zeroLine = minV < 0 && maxV > 0
      ? `<line x1="${padX}" x2="${w - padX}" y1="${(padY + (1 - (0 - minV) / span) * (h - padY * 2)).toFixed(1)}" y2="${(padY + (1 - (0 - minV) / span) * (h - padY * 2)).toFixed(1)}" stroke="var(--border)" stroke-width="1" stroke-dasharray="2,2" />`
      : '';
    return `
      <svg class="spark-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
        ${zeroLine}
        <polyline fill="none" stroke="var(--accent)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}" />
        <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.75" fill="var(--accent)" />
      </svg>
    `;
  }

  function renderQuarterlyTrendCard(linkedResult) {
    const trend = Array.isArray(linkedResult?.quarterlyTrend) ? linkedResult.quarterlyTrend : [];
    if (trend.length < 2) return '';

    const chrono = [...trend].slice(-8);
    const latest = chrono[chrono.length - 1];
    const earliest = chrono[0];
    const fmtQtr = (iso) => {
      if (!iso) return '—';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    };

    const revVals = chrono.map((q) => q.revCr);
    const opmVals = chrono.map((q) => q.opmPct);
    const patVals = chrono.map((q) => q.patCr);
    const descRows = [...chrono].reverse();

    return `
      <div class="card">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <h3 class="card-title">${chrono.length}-quarter trend</h3>
            <div class="muted" style="font-size:12px;">${esc(fmtQtr(earliest.periodEnd))} to ${esc(fmtQtr(latest.periodEnd))} · ${esc(linkedResult.basis || 'Reported')} · ₹ crore</div>
          </div>
          <span class="pill">${chrono.length} quarters</span>
        </div>

        <div class="spark-grid-3 num">
          <div class="spark-tile">
            <div class="spark-tile-head">
              <span class="muted">Revenue</span>
              <strong>${fmtCr(latest.revCr)}</strong>
            </div>
            ${buildInlineSparklineSvg(revVals)}
          </div>
          <div class="spark-tile">
            <div class="spark-tile-head">
              <span class="muted">OPM %</span>
              <strong>${latest.opmPct != null ? `${Number(latest.opmPct).toFixed(1)}%` : '—'}</strong>
            </div>
            ${buildInlineSparklineSvg(opmVals)}
          </div>
          <div class="spark-tile">
            <div class="spark-tile-head">
              <span class="muted">Net profit</span>
              <strong>${fmtCr(latest.patCr)}</strong>
            </div>
            ${buildInlineSparklineSvg(patVals)}
          </div>
        </div>

        <div style="overflow-x:auto;">
          <table class="compact-data-table num">
            <thead>
              <tr>
                <th>Quarter</th>
                <th class="num-col">Revenue (₹ Cr)</th>
                <th class="num-col">OPM %</th>
                <th class="num-col">Net profit (₹ Cr)</th>
                <th class="num-col">EPS (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${descRows.map((q) => `
                <tr>
                  <td style="font-weight:500;">${esc(fmtQtr(q.periodEnd))}</td>
                  <td class="num-col">${q.revCr != null ? Number(q.revCr).toLocaleString('en-IN') : '—'}</td>
                  <td class="num-col">${q.opmPct != null ? `${Number(q.opmPct).toFixed(1)}%` : '—'}</td>
                  <td class="num-col">${q.patCr != null ? Number(q.patCr).toLocaleString('en-IN') : '—'}</td>
                  <td class="num-col">${q.eps != null ? `₹${fmtNum(q.eps, 2)}` : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderGovernanceCard(linkedResult) {
    if (!linkedResult) return '';
    const sh = linkedResult.shareholding;
    const ca = linkedResult.corporateActions;
    const df = linkedResult.dealsAndFilings;
    const hasSh = sh && Array.isArray(sh.quarters) && sh.quarters.length > 0;
    const divs = Array.isArray(ca?.dividends) ? ca.dividends : [];
    const splits = Array.isArray(ca?.splitsBonuses) ? ca.splitsBonuses : [];
    const deals = Array.isArray(df?.largeDeals) ? df.largeDeals : [];
    const filings = Array.isArray(df?.filings) ? df.filings : [];

    if (!hasSh && !divs.length && !splits.length && !deals.length && !filings.length && ca?.dividendYieldPct == null) {
      return '';
    }

    const pledgeVal = sh?.latestPledgePct;
    const hasPledge = pledgeVal != null && Number(pledgeVal) > 0;

    return `
      <div class="card">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <h3 class="card-title">Ownership &amp; governance signals</h3>
            <div class="muted" style="font-size:12px;">${esc(sh?.source || 'NSE / BSE Shareholding & Filings')}${sh?.latestPeriod ? ` · Latest ${esc(sh.latestPeriod)}` : ''}</div>
          </div>
          ${hasPledge ? `<span class="pill pill-warn">${iconSvg('alert-triangle', 'ic-sm')}<span>Promoter pledge ${Number(pledgeVal).toFixed(2)}%</span></span>` : ''}
        </div>

        ${hasSh ? `
          <div class="gov-kpi-strip num">
            <div class="gov-kpi-box">
              <div class="muted" style="font-size:12px;">Promoter</div>
              <div style="font-weight:600;">${sh.latestPromoterPct != null ? `${Number(sh.latestPromoterPct).toFixed(2)}%` : '—'}</div>
              ${sh.promoterDelta4Q != null ? `<div class="${sh.promoterDelta4Q >= 0 ? 'up' : 'down'}" style="font-size:12px;">${fmtSigned(sh.promoterDelta4Q, 2, '%')} (4Q)</div>` : ''}
            </div>
            <div class="gov-kpi-box">
              <div class="muted" style="font-size:12px;">Promoter pledge</div>
              <div style="font-weight:600;">${pledgeVal != null ? `${Number(pledgeVal).toFixed(2)}%` : '—'}</div>
              <div class="muted" style="font-size:12px;">${hasPledge ? '<span class="warn">Monitor risk</span>' : 'Unencumbered'}</div>
            </div>
            <div class="gov-kpi-box">
              <div class="muted" style="font-size:12px;">FII</div>
              <div style="font-weight:600;">${sh.latestFiiPct != null ? `${Number(sh.latestFiiPct).toFixed(2)}%` : '—'}</div>
              ${sh.fiiDelta4Q != null ? `<div class="${sh.fiiDelta4Q >= 0 ? 'up' : 'down'}" style="font-size:12px;">${fmtSigned(sh.fiiDelta4Q, 2, '%')} (4Q)</div>` : ''}
            </div>
            <div class="gov-kpi-box">
              <div class="muted" style="font-size:12px;">DII</div>
              <div style="font-weight:600;">${sh.latestDiiPct != null ? `${Number(sh.latestDiiPct).toFixed(2)}%` : '—'}</div>
              ${sh.diiDelta4Q != null ? `<div class="${sh.diiDelta4Q >= 0 ? 'up' : 'down'}" style="font-size:12px;">${fmtSigned(sh.diiDelta4Q, 2, '%')} (4Q)</div>` : ''}
            </div>
            <div class="gov-kpi-box">
              <div class="muted" style="font-size:12px;">Public</div>
              <div style="font-weight:600;">${sh.latestPublicPct != null ? `${Number(sh.latestPublicPct).toFixed(2)}%` : '—'}</div>
              ${ca?.dividendYieldPct != null ? `<div class="muted" style="font-size:12px;">Div yld ${Number(ca.dividendYieldPct).toFixed(2)}%</div>` : ''}
            </div>
          </div>

          <div class="gov-subhead">4-quarter shareholding pattern (%)</div>
          <div style="overflow-x:auto;">
            <table class="compact-data-table num">
              <thead>
                <tr>
                  <th>Quarter</th>
                  <th class="num-col">Promoter</th>
                  <th class="num-col">Pledge</th>
                  <th class="num-col">FII</th>
                  <th class="num-col">DII</th>
                  <th class="num-col">Public</th>
                </tr>
              </thead>
              <tbody>
                ${[...sh.quarters].reverse().map((q) => `
                  <tr>
                    <td style="font-weight:500;">${esc(q.period || fmtDateShort(q.periodEnd))}</td>
                    <td class="num-col">${q.promoterPct != null ? `${Number(q.promoterPct).toFixed(2)}%` : '—'}</td>
                    <td class="num-col">${q.pledgePct != null ? (Number(q.pledgePct) > 0 ? `<span class="warn" style="font-weight:600;">${Number(q.pledgePct).toFixed(2)}%</span>` : '0.00%') : '—'}</td>
                    <td class="num-col">${q.fiiPct != null ? `${Number(q.fiiPct).toFixed(2)}%` : '—'}</td>
                    <td class="num-col">${q.diiPct != null ? `${Number(q.diiPct).toFixed(2)}%` : '—'}</td>
                    <td class="num-col">${q.publicPct != null ? `${Number(q.publicPct).toFixed(2)}%` : '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}

        ${(divs.length || splits.length) ? `
          <div class="gov-subhead">Corporate actions (dividends, splits &amp; bonuses)${ca?.dividendYieldPct != null ? ` · Yield ${Number(ca.dividendYieldPct).toFixed(2)}%` : ''}</div>
          <div style="overflow-x:auto;">
            <table class="compact-data-table num">
              <thead>
                <tr>
                  <th>Ex-Date</th>
                  <th>Action</th>
                  <th class="num-col">Amount / Detail</th>
                </tr>
              </thead>
              <tbody>
                ${splits.map((sp) => `
                  <tr>
                    <td>${esc(sp.exDate || '—')}</td>
                    <td><span class="pill">Split / Bonus</span></td>
                    <td class="num-col">${esc(sp.purpose || '—')}</td>
                  </tr>
                `).join('')}
                ${divs.slice(0, 4).map((d) => `
                  <tr>
                    <td>${esc(d.exDate || '—')}</td>
                    <td>${esc(d.purpose || 'Dividend')}</td>
                    <td class="num-col">${d.amount != null ? `₹${fmtNum(d.amount, 2)}` : '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}

        ${deals.length ? `
          <div class="gov-subhead">Recent bulk / block / large deals</div>
          <div style="overflow-x:auto;">
            <table class="compact-data-table num">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Exch</th>
                  <th class="num-col">Quantity</th>
                  <th class="num-col">Price (₹)</th>
                  <th class="num-col">Value (₹ Cr)</th>
                </tr>
              </thead>
              <tbody>
                ${deals.slice(0, 5).map((d) => `
                  <tr>
                    <td>${esc(d.date || '—')}${d.time ? ` <span class="muted">${esc(d.time)}</span>` : ''}</td>
                    <td><span class="pill">${esc(d.exchange || 'NSE')}</span></td>
                    <td class="num-col">${esc(String(d.qty || '—'))}</td>
                    <td class="num-col">${d.price != null ? `₹${fmtNum(d.price, 2)}` : '—'}</td>
                    <td class="num-col">${d.valueCr != null ? `₹${fmtNum(d.valueCr, 1)} Cr` : '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}

        ${filings.length ? `
          <div class="gov-subhead">Exchange filings &amp; SAST / insider disclosures</div>
          <div class="news-list">
            ${filings.slice(0, 5).map((f) => `
              <div class="news-item">
                <div style="min-width:0;flex:1;">
                  <span class="pill" style="margin-right:6px;">${esc(f.category || 'Filing')}</span>
                  ${f.url
                    ? `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.title || 'Exchange announcement')}</a>`
                    : `<span>${esc(f.title || 'Exchange announcement')}</span>`}
                </div>
                <span class="num" style="white-space:nowrap;flex-shrink:0;">${esc(f.date || '')}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderStockPanelContent(detail, compact) {
    const body = document.getElementById('stock-panel-body');
    if (!body) return;

    const sym = detail.symbol || compact.symbol;
    const rs = detail.rs ?? compact.rs;
    const rsi = detail.rsi14 ?? compact.rsi14;
    const dist52 = detail.dist52Pct ?? compact.dist52Pct;
    const above50 = detail.sma50 ? detail.price >= detail.sma50 : compact.above50Sma;
    const above200 = detail.sma200 ? detail.price >= detail.sma200 : compact.above200Sma;
    const flags = Array.isArray(detail.dataFlags) && detail.dataFlags.length ? detail.dataFlags : (compact.dataFlags || []);
    const linkedResult = state.resultBySymbol.get(sym);
    const nextEarn = state.earningsBySymbol.get(sym);
    const existingNote = state.notes.find((n) => n.symbol === sym);

    // Scorecard badges
    const badges = [];
    if (rs != null) {
      badges.push({
        text: rs >= 85 ? `Top leader · RS ${rs}` : rs >= 65 ? `Strong trend · RS ${rs}` : `RS rank ${rs}`,
        accent: rs >= 85,
        tip: 'Relative Strength percentile (1–99) across all liquid NSE equities.'
      });
    }
    if (above50 && above200) {
      badges.push({ text: 'Above 50 & 200 SMA', accent: true, tip: 'Price is above both medium-term (50-day) and long-term (200-day) moving averages.' });
    } else if (above200) {
      badges.push({ text: 'Above 200 SMA', accent: false, tip: 'Price is above its 200-day moving average but below the 50-day moving average.' });
    } else {
      badges.push({ text: 'Below 200 SMA', accent: false, tip: 'Price is trading below its 200-day moving average.' });
    }
    if (dist52 != null) {
      badges.push({
        text: dist52 <= 10 ? `Near 52W high (-${dist52.toFixed(1)}%)` : `${dist52.toFixed(1)}% below 52W high`,
        accent: dist52 <= 10,
        tip: 'Distance from the highest price traded in the last 52 weeks.'
      });
    }
    if (linkedResult?.verdictLabel) {
      badges.push({ text: linkedResult.verdictLabel, accent: linkedResult.verdict === 'BEAT', tip: `Latest quarterly result outcome (${fmtDateShort(linkedResult.periodEnd)}).` });
    }

    const qRel = detail.quant?.relevant?.['1Y'] || {};
    const q3M = detail.quant?.relevant?.['3M'] || {};
    const benchName = toSentenceCaseName(detail.benchmarkName || compact.benchmarkName || 'Nifty 50');

    const alphaVal = q3M.alpha ?? compact.alpha3M;
    const retHtml = detail.ret3M != null || detail.ret12M != null
      ? `<span class="${detail.ret3M == null ? 'muted' : detail.ret3M >= 0 ? 'up' : 'down'}">${fmtSigned(detail.ret3M, 1, '%')}</span> / <span class="${detail.ret12M == null ? 'muted' : detail.ret12M >= 0 ? 'up' : 'down'}">${fmtSigned(detail.ret12M, 1, '%')}</span>`
      : '—';

    const atrInfo = computeATR14(state.chartState.bars);
    const adr20 = computeADR20(state.chartState.bars);

    const metrics = [
      { label: 'RS rank', val: rs != null ? `${rs} / 99` : '—', tip: 'Percentile rank across ~1,300 liquid NSE stocks using weighted 3/6/9/12M adjusted returns.' },
      { label: 'RSI 14', val: rsi != null ? rsi.toFixed(1) : '—', tip: '14-day Relative Strength Index (0–100) measuring recent momentum.' },
      { label: 'Market cap', val: fmtCr(detail.marketCapCr ?? compact.marketCapCr), tip: 'Total market capitalization in ₹ crore.' },
      { label: '52W high / low', val: detail.high52 && detail.low52 ? `₹${fmtNum(detail.high52, 0)} / ₹${fmtNum(detail.low52, 0)}` : '—', tip: 'Highest and lowest traded prices over the past 52 weeks.' },
      { label: '3M alpha', val: fmtSigned(alphaVal, 1, '%'), cls: alphaVal == null ? 'muted' : alphaVal >= 0 ? 'up' : 'down', tip: `3-month return relative to ${benchName}.` },
      { label: 'Volume ratio', val: (detail.volRatio ?? compact.volRatio) != null ? `${Number(detail.volRatio ?? compact.volRatio).toFixed(2)}x` : '—', tip: 'Latest session volume divided by 20-day average volume.' },
      { label: 'ATR (14)', val: atrInfo ? `₹${fmtNum(atrInfo.atr, 1)} (${atrInfo.atrPct.toFixed(1)}%)` : '—', tip: '14-day Average True Range in ₹ and % of close — helpful for setting volatility-adjusted stop losses.' },
      { label: 'ADR (20D)', val: adr20 != null ? `${adr20.toFixed(2)}%` : '—', tip: adr20 != null && adr20 < 2.5 ? '20-day Average Daily Range ((High-Low)/Low). Currently tight (< 2.5%), signaling volatility contraction (VCP).' : '20-day Average Daily Range ((High-Low)/Low) showing typical daily swing width.' },
      { label: '1Y volatility', val: (qRel.sdStock ?? compact.sd1Y) != null ? `${Number(qRel.sdStock ?? compact.sd1Y).toFixed(1)}%` : '—', tip: 'Annualized standard deviation of adjusted daily returns over 252 sessions.' },
      { label: `1Y beta vs ${benchName}`, val: (qRel.beta ?? compact.beta1Y) != null ? Number(qRel.beta ?? compact.beta1Y).toFixed(2) : '—', tip: `Sensitivity of stock returns relative to ${benchName}.` },
      { label: '3M / 12M return', html: retHtml, tip: 'Adjusted total price returns over 3 months and 12 months.' },
      { label: '21 EMA / 50 SMA', val: detail.ema21 && detail.sma50 ? `₹${fmtNum(detail.ema21, 0)} / ₹${fmtNum(detail.sma50, 0)}` : '—', tip: 'Short-term 21-day EMA and medium-term 50-day SMA.' }
    ];

    const holding = getHolding(sym);
    let positionBlockHtml = '';
    if (holding) {
      const totals = computePortfolioTotals();
      const snap = totals.rows.find((r) => r.symbol === sym) || computeHoldingSnapshot(holding, 0);
      const pCls = snap.pnl > 0 ? 'up' : snap.pnl < 0 ? 'down' : 'muted';
      const dCls = snap.dayPnl > 0 ? 'up' : snap.dayPnl < 0 ? 'down' : 'muted';
      positionBlockHtml = `
        <div class="position-banner" id="panel-position-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;">
              ${iconSvg('briefcase', '')}
              <strong style="font-size:16px;">Your position</strong>
              <span class="pill num">${snap.weight.toFixed(1)}% of portfolio</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="btn btn-sm" data-panel-pf-toggle="1">${iconSvg('edit-3', 'ic-sm')}<span>Edit</span></button>
              <button type="button" class="btn btn-sm" data-panel-pf-remove="${esc(sym)}">${iconSvg('trash-2', 'ic-sm')}<span>Remove</span></button>
            </div>
          </div>
          <div class="position-kpis num">
            <div><div class="muted" style="font-size:12px;">Qty · Avg buy</div><div style="font-weight:600;">${fmtNum(snap.qty, Number.isInteger(snap.qty) ? 0 : 2)} @ ${fmtPrice(snap.avgPrice)}</div></div>
            <div><div class="muted" style="font-size:12px;">Current value</div><div style="font-weight:600;" data-pos-current>${fmtPrice(snap.current)}</div></div>
            <div><div class="muted" style="font-size:12px;">Total PnL</div><div style="font-weight:600;" class="${pCls}" data-pos-pnl>${fmtRupeeSigned(snap.pnl)} (${fmtSigned(snap.pnlPct, 2, '%')})</div></div>
            <div><div class="muted" style="font-size:12px;">Day's PnL</div><div style="font-weight:600;" class="${dCls}" data-pos-day>${fmtRupeeSigned(snap.dayPnl)}</div></div>
          </div>
          <div id="panel-pf-editor" style="display:none;padding-top:8px;border-top:1px solid var(--border-subtle);">
            <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;">
              <div class="form-field" style="margin-bottom:0;">
                <label for="panel-pf-qty">Quantity</label>
                <input type="number" id="panel-pf-qty" class="input-ctrl num" value="${snap.qty}" min="0.0001" step="any">
              </div>
              <div class="form-field" style="margin-bottom:0;">
                <label for="panel-pf-price">Avg buy price (₹)</label>
                <input type="number" id="panel-pf-price" class="input-ctrl num" value="${snap.avgPrice}" min="0.01" step="any">
              </div>
              <button type="button" class="btn btn-sm btn-primary" data-panel-pf-save="${esc(sym)}" data-exact="1" style="height:36px;">Save</button>
            </div>
          </div>
        </div>
      `;
    } else {
      const qLive = getDisplayQuote(compact.yahooSymbol || `${sym}.NS`, detail.price ?? compact.price, detail.chgPct ?? compact.chgPct);
      positionBlockHtml = `
        <div class="card" style="padding:12px 16px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="muted" style="font-size:12px;display:inline-flex;align-items:center;gap:6px;">
              ${iconSvg('briefcase', 'ic-sm')}
              <span>Not in your portfolio yet</span>
            </span>
            <button type="button" class="btn btn-sm" data-panel-pf-toggle="1">${iconSvg('plus', 'ic-sm')}<span>Add to portfolio</span></button>
          </div>
          <div id="panel-pf-editor" style="display:none;margin-top:12px;padding-top:12px;border-top:1px solid var(--border-subtle);">
            <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;">
              <div class="form-field" style="margin-bottom:0;">
                <label for="panel-pf-qty">Quantity</label>
                <input type="number" id="panel-pf-qty" class="input-ctrl num" placeholder="e.g. 10" min="0.0001" step="any">
              </div>
              <div class="form-field" style="margin-bottom:0;">
                <label for="panel-pf-price">Buy price (₹)</label>
                <input type="number" id="panel-pf-price" class="input-ctrl num" value="${qLive.price ? Number(qLive.price).toFixed(2) : ''}" min="0.01" step="any">
              </div>
              <button type="button" class="btn btn-sm btn-primary" data-panel-pf-save="${esc(sym)}" data-exact="0" style="height:36px;">Add</button>
            </div>
          </div>
        </div>
      `;
    }

    body.innerHTML = `
      <!-- Scorecard Badges & Corporate Action Flags -->
      <div class="scorecard-row">
        ${badges.map((b) => `<span class="pill" data-tip="${esc(b.tip)}">${esc(b.text)}</span>`).join('')}
        ${flags.map((f) => `<span class="pill pill-warn" data-tip="${esc(f)}">${iconSvg('alert-triangle', 'ic-sm')}<span>${esc(f)}</span></span>`).join('')}
      </div>

      <!-- Portfolio Position Card (Two-way link to Portfolio Tracker) -->
      ${positionBlockHtml}

      <!-- Next Earnings Date Callout -->
      ${nextEarn ? `
        <div class="card" style="padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-left:3px solid var(--accent);">
          <div style="display:flex;align-items:center;gap:8px;">
            ${iconSvg('calendar', '')}
            <div>
              <div style="font-weight:600;">Next earnings: ${esc(nextEarn.date || fmtDateShort(nextEarn.dateIso))}</div>
              <div class="muted" style="font-size:12px;">${esc(nextEarn.details || nextEarn.purpose || 'Scheduled quarterly results')}</div>
            </div>
          </div>
          <span class="pill ${/estimated|unverified|verify/i.test(nextEarn.status || '') ? 'pill-warn' : ''}">${esc(nextEarn.status || 'Scheduled')}</span>
        </div>
      ` : ''}

      <!-- Interactive Technical Chart with Weekly View, Vol MA, RS Line & RSI Sub-Panes -->
      <div class="chart-card">
        <div class="chart-controls">
          <div class="chart-ma-legend">
            <button type="button" class="ma-toggle ${state.chartState.showEma21 ? 'active' : ''}" data-ma-toggle="ema21">
              <span class="ma-swatch ma-swatch-ema21"></span><span>EMA 21</span>
            </button>
            <button type="button" class="ma-toggle ${state.chartState.showSma50 ? 'active' : ''}" data-ma-toggle="sma50">
              <span class="ma-swatch ma-swatch-sma50"></span><span>SMA 50</span>
            </button>
            <button type="button" class="ma-toggle ${state.chartState.showSma200 ? 'active' : ''}" data-ma-toggle="sma200">
              <span class="ma-swatch ma-swatch-sma200"></span><span>SMA 200</span>
            </button>
            <button type="button" class="ma-toggle ${state.chartState.showVolMa ? 'active' : ''}" data-ma-toggle="volMa" title="20-bar Volume Moving Average">
              <span>Vol MA</span>
            </button>
            <button type="button" class="ma-toggle ${state.chartState.showLevels ? 'active' : ''}" data-ma-toggle="levels" title="52W High/Low &amp; Note Levels">
              <span>52W</span>
            </button>
            <button type="button" class="ma-toggle ${state.chartState.showRsLine ? 'active' : ''}" data-ma-toggle="rsLine" title="Relative Strength vs Nifty 50">
              <span>RS</span>
            </button>
            <button type="button" class="ma-toggle ${state.chartState.showRsiPane ? 'active' : ''}" data-ma-toggle="rsiPane" title="RSI (14) sub-pane">
              <span>RSI</span>
            </button>
          </div>
          <div style="display:inline-flex;gap:4px;flex-wrap:wrap;">
            ${['3M', '6M', '1Y', '1Y W', '3Y W'].map((tf) => `
              <button type="button" class="btn btn-sm ${state.chartState.tf === tf ? 'btn-primary' : ''}" data-chart-tf="${tf}" style="height:28px;padding:0 8px;">${tf}</button>
            `).join('')}
          </div>
        </div>
        <div class="chart-ohlc-bar num" id="chart-ohlc-bar">Hover chart to inspect OHLC &amp; moving averages</div>
        <div id="stock-chart-wrap" style="position:relative;width:100%;height:390px;">
          <canvas id="stock-chart-canvas" style="width:100%;height:100%;display:block;cursor:crosshair;touch-action:none;"></canvas>
        </div>
        <div class="chart-measure-hint num" id="chart-measure-bar">
          <span>Click &amp; drag across chart to measure % move, bars &amp; days</span>
          <span id="chart-rs-signal"></span>
        </div>
      </div>

      <!-- Key Metrics Grid with Metric Tooltips -->
      <div>
        <h3 class="card-title" style="margin-bottom:8px;">Key metrics</h3>
        <div class="metrics-grid">
          ${metrics.map((m) => `
            <div class="metric-box">
              <div class="metric-label">
                <span class="tip-wrap">
                  <span>${esc(m.label)}</span>
                  <button type="button" class="tip-btn" data-tip="${esc(m.tip)}" aria-label="About ${esc(m.label)}">${iconSvg('info', 'ic-sm')}</button>
                </span>
              </div>
              <div class="metric-value num ${m.cls || ''}">${m.html != null ? m.html : esc(m.val)}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Latest Quarterly Result (if covered) -->
      ${linkedResult ? `
        <div class="card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <h3 class="card-title">Latest quarterly results</h3>
                ${renderResultBasisPill(linkedResult)}
              </div>
              <div class="muted" style="font-size:12px;">Quarter ended ${esc(fmtDateShort(linkedResult.periodEnd))}</div>
            </div>
            <span class="pill">${esc(linkedResult.verdictLabel || linkedResult.verdict || '')}</span>
          </div>
          <div style="margin-bottom:12px;">
            ${renderQuarterlyKpiBlock(linkedResult)}
          </div>
          ${((Array.isArray(linkedResult.dataFlags) ? linkedResult.dataFlags : []).filter((f) => /Older filing/i.test(f))).length ? `
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
              ${linkedResult.dataFlags.filter((f) => /Older filing/i.test(f)).map((f) => `<span class="pill pill-warn" tabindex="0" role="button" data-tip="${esc(f)}" aria-label="${esc(f)}">${iconSvg('alert-triangle', 'ic-sm')}<span>Verify figure</span></span>`).join('')}
            </div>
          ` : ''}
          ${linkedResult.conclusion ? `<p style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">${esc(linkedResult.conclusion)}</p>` : ''}
          ${(linkedResult.relatedCoverage || []).length ? `
            <div class="news-list">
              <div style="font-size:12px;font-weight:600;color:var(--text-muted);">Related news</div>
              ${linkedResult.relatedCoverage.slice(0, 3).map((n) => `
                <div class="news-item">
                  <a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.headline || n.title)}</a>
                  <span class="num">${esc(n.date || '')}</span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      ` : ''}

      <!-- 4–8 Quarter Financial Trend Sparklines & Table -->
      ${renderQuarterlyTrendCard(linkedResult)}

      <!-- India-Specific Ownership & Governance Signals -->
      ${renderGovernanceCard(linkedResult)}

      <!-- Inline Personal Note Editor with Chart Price Levels -->
      <div class="card">
        <h3 class="card-title" style="margin-bottom:8px;">Personal note &amp; chart levels for ${esc(sym)}</h3>
        <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
          <select id="panel-note-tag" class="input-ctrl" style="width:auto;height:36px;">
            ${['Watchlist', 'Earnings watch', 'Breakout setup', 'Core holding', 'Avoid'].map((t) =>
              `<option value="${t}" ${existingNote?.tag === t ? 'selected' : ''}>${t}</option>`
            ).join('')}
          </select>
          <button type="button" class="btn btn-sm btn-primary" id="btn-panel-save-note" data-save-panel-note="${esc(sym)}">Save note &amp; levels</button>
        </div>
        <div class="note-levels-grid" style="margin-bottom:8px;">
          <div class="form-field" style="margin-bottom:0;">
            <label for="panel-note-entry">Entry (₹)</label>
            <input type="number" id="panel-note-entry" class="input-ctrl num" placeholder="Optional" min="0" step="any" value="${existingNote?.entry != null ? existingNote.entry : ''}">
          </div>
          <div class="form-field" style="margin-bottom:0;">
            <label for="panel-note-target">Target (₹)</label>
            <input type="number" id="panel-note-target" class="input-ctrl num" placeholder="Optional" min="0" step="any" value="${existingNote?.target != null ? existingNote.target : ''}">
          </div>
          <div class="form-field" style="margin-bottom:0;">
            <label for="panel-note-stop">Stop (₹)</label>
            <input type="number" id="panel-note-stop" class="input-ctrl num" placeholder="Optional" min="0" step="any" value="${existingNote?.stop != null ? existingNote.stop : ''}">
          </div>
        </div>
        <textarea id="panel-note-body" class="input-ctrl" placeholder="Write key levels, catalyst dates, or personal observations...">${esc(existingNote?.body || existingNote?.thesis || '')}</textarea>
      </div>
    `;

    bindChartHover();
  }

  function computeSMA(values, period) {
    const out = new Array(values.length).fill(null);
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += values[i];
      if (i >= period) sum -= values[i - period];
      if (i >= period - 1) out[i] = sum / period;
    }
    return out;
  }

  function computeEMA(values, period) {
    const out = new Array(values.length).fill(null);
    if (values.length < period) return out;
    const k = 2 / (period + 1);
    let sum = 0;
    for (let i = 0; i < period; i++) sum += values[i];
    let ema = sum / period;
    out[period - 1] = ema;
    for (let i = period; i < values.length; i++) {
      ema = values[i] * k + ema * (1 - k);
      out[i] = ema;
    }
    return out;
  }

  function computeRSI14(values, period = 14) {
    const out = new Array(values.length).fill(null);
    if (values.length <= period) return out;
    let gainSum = 0;
    let lossSum = 0;
    for (let i = 1; i <= period; i++) {
      const diff = values[i] - values[i - 1];
      if (diff >= 0) gainSum += diff;
      else lossSum -= diff;
    }
    let avgGain = gainSum / period;
    let avgLoss = lossSum / period;
    out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    for (let i = period + 1; i < values.length; i++) {
      const diff = values[i] - values[i - 1];
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return out;
  }

  function computeATR14(bars, period = 14) {
    if (!Array.isArray(bars) || bars.length <= period) return null;
    const trs = [];
    for (let i = 1; i < bars.length; i++) {
      const cur = bars[i];
      const prevC = bars[i - 1].c;
      const tr = Math.max(cur.h - cur.l, Math.abs(cur.h - prevC), Math.abs(cur.l - prevC));
      if (Number.isFinite(tr)) trs.push(tr);
    }
    if (trs.length < period) return null;
    let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
    for (let i = period; i < trs.length; i++) {
      atr = (atr * (period - 1) + trs[i]) / period;
    }
    const lastClose = bars[bars.length - 1]?.c;
    if (!lastClose || lastClose <= 0) return null;
    return { atr, atrPct: (atr / lastClose) * 100 };
  }

  function computeADR20(bars, period = 20) {
    if (!Array.isArray(bars) || bars.length < period) return null;
    const slice = bars.slice(-period);
    let sum = 0;
    let n = 0;
    for (const b of slice) {
      if (b.l > 0 && b.h >= b.l) {
        sum += ((b.h - b.l) / b.l) * 100;
        n++;
      }
    }
    return n >= 10 ? sum / n : null;
  }

  function aggregateWeeklyBars(dailyBars) {
    if (!Array.isArray(dailyBars) || !dailyBars.length) return [];
    const weeks = [];
    let currentKey = null;
    let cur = null;
    for (const b of dailyBars) {
      const dt = new Date(`${b.date}T00:00:00Z`);
      if (Number.isNaN(dt.getTime())) continue;
      const day = (dt.getUTCDay() + 6) % 7; // Monday = 0
      const monday = new Date(dt.getTime() - day * 86400000);
      const key = monday.toISOString().slice(0, 10);
      if (key !== currentKey) {
        if (cur) weeks.push(cur);
        currentKey = key;
        cur = { date: b.date, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || 0 };
      } else {
        cur.date = b.date;
        if (b.h > cur.h) cur.h = b.h;
        if (b.l < cur.l) cur.l = b.l;
        cur.c = b.c;
        cur.v += b.v || 0;
      }
    }
    if (cur) weeks.push(cur);
    return weeks;
  }

  function getChartSeriesBundle() {
    const rawDaily = state.chartState.bars || [];
    const tf = state.chartState.tf || '6M';
    const isWeekly = tf === '1Y W' || tf === '3Y W';
    const fullBars = isWeekly ? aggregateWeeklyBars(rawDaily) : rawDaily;
    const count = tf === '3M' ? 63 : tf === '6M' ? 126 : tf === '1Y' ? 252 : tf === '1Y W' ? 52 : 156;
    const startIdx = Math.max(0, fullBars.length - count);
    const bars = fullBars.slice(startIdx);
    return { fullBars, bars, startIdx, isWeekly };
  }

  function getVisibleChartBars() {
    return getChartSeriesBundle().bars;
  }

  function buildRsSeries(fullBars, isWeekly) {
    const niftyRaw = state.niftyBars;
    if (!Array.isArray(niftyRaw) || niftyRaw.length < 20 || !fullBars.length) return null;
    const niftySeries = isWeekly ? aggregateWeeklyBars(niftyRaw) : niftyRaw;
    const niftyByDate = new Map(niftySeries.map((b) => [b.date, b.c]));
    let lastNifty = null;
    const ratios = fullBars.map((b) => {
      const nc = niftyByDate.get(b.date);
      if (nc != null && nc > 0) lastNifty = nc;
      if (lastNifty && lastNifty > 0 && b.c > 0) return b.c / lastNifty;
      return null;
    });
    const validCount = ratios.filter((v) => v != null).length;
    if (validCount < 10) return null;

    // 52-week lookback in bars (252 daily / 52 weekly)
    const lb = isWeekly ? 52 : 252;
    const tailStart = Math.max(0, fullBars.length - lb);
    let maxRs52 = -Infinity;
    let maxPrice52 = -Infinity;
    for (let i = tailStart; i < fullBars.length; i++) {
      if (ratios[i] != null && ratios[i] > maxRs52) maxRs52 = ratios[i];
      if (fullBars[i].h > maxPrice52) maxPrice52 = fullBars[i].h;
    }
    const lastIdx = fullBars.length - 1;
    const lastRs = ratios[lastIdx];
    const lastClose = fullBars[lastIdx]?.c;
    const rsAt52High = lastRs != null && maxRs52 > 0 && lastRs >= maxRs52 * 0.992;
    const priceBelow52High = lastClose != null && maxPrice52 > 0 && lastClose < maxPrice52 * 0.98;
    const rsLeadsPrice = rsAt52High && priceBelow52High;

    return { ratios, maxRs52, rsAt52High, rsLeadsPrice };
  }

  function getBarIdxFromClientX(canvas, clientX, barCount) {
    const rect = canvas.getBoundingClientRect();
    const padL = 8;
    const padR = 56;
    const plotW = Math.max(10, rect.width - padL - padR);
    const ratio = (clientX - rect.left - padL) / plotW;
    return Math.max(0, Math.min(barCount - 1, Math.floor(ratio * barCount)));
  }

  function bindChartHover() {
    const canvas = document.getElementById('stock-chart-canvas');
    if (!canvas) return;

    canvas.onpointerdown = (e) => {
      const bars = getVisibleChartBars();
      if (!bars.length) return;
      const idx = getBarIdxFromClientX(canvas, e.clientX, bars.length);
      state.chartState.isDragging = true;
      state.chartState.dragStartIdx = idx;
      state.chartState.dragEndIdx = idx;
      state.chartState.hoverIdx = idx;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      drawStockChart();
    };

    canvas.onpointermove = (e) => {
      const bars = getVisibleChartBars();
      if (!bars.length) return;
      const idx = getBarIdxFromClientX(canvas, e.clientX, bars.length);
      state.chartState.hoverIdx = idx;
      if (state.chartState.isDragging) {
        state.chartState.dragEndIdx = idx;
      }
      drawStockChart();
    };

    canvas.onpointerup = (e) => {
      if (!state.chartState.isDragging) return;
      state.chartState.isDragging = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      if (state.chartState.dragStartIdx === state.chartState.dragEndIdx) {
        state.chartState.dragStartIdx = null;
        state.chartState.dragEndIdx = null;
      }
      drawStockChart();
    };

    canvas.onpointerleave = () => {
      if (!state.chartState.isDragging) {
        state.chartState.hoverIdx = null;
        drawStockChart();
      }
    };

    canvas.ondblclick = () => {
      state.chartState.dragStartIdx = null;
      state.chartState.dragEndIdx = null;
      state.chartState.isDragging = false;
      drawStockChart();
    };
  }

  function drawStockChart() {
    const canvas = document.getElementById('stock-chart-canvas');
    const wrap = document.getElementById('stock-chart-wrap');
    const ohlcBar = document.getElementById('chart-ohlc-bar');
    const measureBar = document.getElementById('chart-measure-bar');
    if (!canvas) return;

    const { fullBars, bars, startIdx, isWeekly } = getChartSeriesBundle();
    const rsBundle = state.chartState.showRsLine ? buildRsSeries(fullBars, isWeekly) : null;
    const hasRsPane = Boolean(rsBundle);
    const hasRsiPane = Boolean(state.chartState.showRsiPane && fullBars.length > 16);

    const pricePaneH = 196;
    const volPaneH = 40;
    const rsPaneH = hasRsPane ? 62 : 0;
    const rsiPaneH = hasRsiPane ? 62 : 0;
    const paneGap = 10;
    const padL = 8;
    const padR = 56;
    const padT = 12;
    const padB = 22;
    const height = padT + pricePaneH + paneGap + volPaneH
      + (hasRsPane ? paneGap + rsPaneH : 0)
      + (hasRsiPane ? paneGap + rsiPaneH : 0)
      + padB;

    if (wrap) wrap.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(260, Math.floor(rect.width));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cs = getComputedStyle(document.documentElement);
    const colUp = cs.getPropertyValue('--up').trim();
    const colDown = cs.getPropertyValue('--down').trim();
    const colAccent = cs.getPropertyValue('--accent').trim();
    const colText = cs.getPropertyValue('--text').trim();
    const colSurface = cs.getPropertyValue('--surface').trim();
    const chartFont = '12px "Inter", system-ui, -apple-system, sans-serif';
    const tinyFont = '11px "Inter", system-ui, -apple-system, sans-serif';

    ctx.clearRect(0, 0, width, height);

    if (bars.length < 5) {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = colText;
      ctx.font = chartFont;
      ctx.textAlign = 'center';
      ctx.fillText('Price history unavailable for this symbol.', width / 2, height / 2);
      ctx.restore();
      return;
    }

    const closesAll = fullBars.map((b) => b.c);
    const volsAll = fullBars.map((b) => b.v || 0);
    // In weekly mode, 21 EMA / 50 SMA / 200 SMA correspond to standard weekly MAs (10W / 20W / 40W or 21/50/200)
    const emaPeriod = isWeekly ? 10 : 21;
    const sma50Period = isWeekly ? 20 : 50;
    const sma200Period = isWeekly ? 40 : 200;
    const ema21 = computeEMA(closesAll, emaPeriod).slice(startIdx);
    const sma50 = computeSMA(closesAll, sma50Period).slice(startIdx);
    const sma200 = computeSMA(closesAll, sma200Period).slice(startIdx);
    const volMa20 = computeSMA(volsAll, 20).slice(startIdx);
    const rsi14 = hasRsiPane ? computeRSI14(closesAll, 14).slice(startIdx) : null;
    const rsSlice = hasRsPane ? rsBundle.ratios.slice(startIdx) : null;

    const plotW = width - padL - padR;
    const xAt = (i) => padL + ((i + 0.5) / bars.length) * plotW;

    // 52W High / Low & Note Levels for active stock
    const sym = state.activeStockSymbol;
    const detail = sym ? (state.detailCache.get(sym) || state.stockBySymbol.get(sym)) : null;
    const noteObj = sym ? state.notes.find((n) => n.symbol === sym) : null;
    const activeHold = sym ? getHolding(sym) : null;

    let minP = Infinity;
    let maxP = -Infinity;
    let maxV = 1;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      if (b.l < minP) minP = b.l;
      if (b.h > maxP) maxP = b.h;
      if (state.chartState.showEma21 && ema21[i] != null) { minP = Math.min(minP, ema21[i]); maxP = Math.max(maxP, ema21[i]); }
      if (state.chartState.showSma50 && sma50[i] != null) { minP = Math.min(minP, sma50[i]); maxP = Math.max(maxP, sma50[i]); }
      if (state.chartState.showSma200 && sma200[i] != null) { minP = Math.min(minP, sma200[i]); maxP = Math.max(maxP, sma200[i]); }
      if ((b.v || 0) > maxV) maxV = b.v;
      if (state.chartState.showVolMa && volMa20[i] != null && volMa20[i] > maxV) maxV = volMa20[i];
    }
    if (state.chartState.showLevels && detail?.high52) {
      if (detail.high52 <= maxP * 1.18) maxP = Math.max(maxP, detail.high52);
    }
    const span = Math.max(0.01, maxP - minP);
    minP -= span * 0.05;
    maxP += span * 0.05;
    const yAt = (p) => padT + (1 - (p - minP) / (maxP - minP)) * pricePaneH;

    // Pane Y bounds
    const volTopY = padT + pricePaneH + paneGap;
    const volBaseY = volTopY + volPaneH;
    const rsTopY = hasRsPane ? volBaseY + paneGap : volBaseY;
    const rsBaseY = rsTopY + rsPaneH;
    const rsiTopY = hasRsiPane ? rsBaseY + paneGap : rsBaseY;
    const rsiBaseY = rsiTopY + rsiPaneH;

    // Drag-measure range highlight behind candles
    const hasDrag = state.chartState.dragStartIdx != null && state.chartState.dragEndIdx != null
      && state.chartState.dragStartIdx !== state.chartState.dragEndIdx;
    if (hasDrag) {
      const i0 = Math.min(state.chartState.dragStartIdx, state.chartState.dragEndIdx);
      const i1 = Math.max(state.chartState.dragStartIdx, state.chartState.dragEndIdx);
      const x0 = xAt(i0);
      const x1 = xAt(i1);
      ctx.save();
      ctx.fillStyle = colAccent;
      ctx.globalAlpha = 0.1;
      ctx.fillRect(x0, padT, Math.max(2, x1 - x0), rsiBaseY - padT);
      ctx.restore();
    }

    // Horizontal grid lines (--text at 12%) + right price axis (--text at 60%)
    ctx.font = chartFont;
    ctx.textAlign = 'left';
    for (let g = 0; g <= 3; g++) {
      const y = padT + (g / 3) * pricePaneH;
      const pVal = maxP - (g / 3) * (maxP - minP);
      ctx.save();
      ctx.strokeStyle = colText;
      ctx.globalAlpha = 0.12;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.stroke();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = colText;
      ctx.fillText(fmtNum(pVal, pVal >= 1000 ? 0 : 1), width - padR + 6, y + 4);
      ctx.restore();
    }

    // Helper for horizontal reference lines on price pane
    function drawPriceRefLine(price, label, color, dash = [4, 4], alpha = 0.85, alignRight = false) {
      if (price == null || !Number.isFinite(price) || price < minP || price > maxP) return;
      const y = yAt(price);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.1;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.font = tinyFont;
      ctx.textAlign = alignRight ? 'right' : 'left';
      const tx = alignRight ? width - padR - 4 : padL + 4;
      ctx.fillText(label, tx, Math.max(padT + 11, y - 3));
      ctx.restore();
    }

    // 52W High / Support reference lines
    if (state.chartState.showLevels) {
      if (detail?.high52) drawPriceRefLine(detail.high52, `52W H ₹${fmtNum(detail.high52, 0)}`, colText, [3, 3], 0.55, true);
      if (detail?.low52) drawPriceRefLine(detail.low52, `52W L ₹${fmtNum(detail.low52, 0)}`, colText, [3, 3], 0.45, true);
      if (noteObj?.entry) drawPriceRefLine(noteObj.entry, `Entry ₹${fmtNum(noteObj.entry, 0)}`, colAccent, [5, 3], 0.9, false);
      if (noteObj?.target) drawPriceRefLine(noteObj.target, `Target ₹${fmtNum(noteObj.target, 0)}`, colUp, [5, 3], 0.9, false);
      if (noteObj?.stop) drawPriceRefLine(noteObj.stop, `Stop ₹${fmtNum(noteObj.stop, 0)}`, colDown, [5, 3], 0.9, false);
    }

    // Portfolio Average Buy reference line
    if (activeHold) {
      drawPriceRefLine(activeHold.avgPrice, `Avg ₹${fmtNum(activeHold.avgPrice, 0)}`, colAccent, [4, 4], 0.9, false);
    }

    // Volume bars + Candlesticks
    const candleW = Math.max(1.5, (plotW / bars.length) * 0.65);
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      const x = xAt(i);
      const isUp = b.c >= b.o;
      const col = isUp ? colUp : colDown;

      const vh = ((b.v || 0) / maxV) * volPaneH;
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = col;
      ctx.fillRect(x - candleW / 2, volBaseY - vh, candleW, vh);
      ctx.restore();

      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, yAt(b.h));
      ctx.lineTo(x, yAt(b.l));
      ctx.stroke();

      const topY = yAt(Math.max(b.o, b.c));
      const botY = yAt(Math.min(b.o, b.c));
      ctx.fillStyle = col;
      ctx.fillRect(x - candleW / 2, topY, candleW, Math.max(1.5, botY - topY));
    }

    // 20-bar Volume Moving Average overlay
    if (state.chartState.showVolMa) {
      ctx.save();
      ctx.strokeStyle = colText;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < volMa20.length; i++) {
        if (volMa20[i] == null) continue;
        const x = xAt(i);
        const y = volBaseY - (volMa20[i] / maxV) * volPaneH;
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = colText;
      ctx.font = tinyFont;
      ctx.textAlign = 'left';
      ctx.fillText('Vol + 20 MA', padL + 2, volTopY + 10);
      ctx.restore();
    }

    // Moving Average overlays
    function drawMA(arr, color, lineWidth, dash, alpha) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.globalAlpha = alpha;
      ctx.setLineDash(dash);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < arr.length; i++) {
        if (arr[i] == null) continue;
        const x = xAt(i);
        const y = yAt(arr[i]);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (state.chartState.showEma21) drawMA(ema21, colAccent, 1.5, [], 1);
    if (state.chartState.showSma50) drawMA(sma50, colText, 1.5, [5, 4], 0.6);
    if (state.chartState.showSma200) drawMA(sma200, colText, 1, [], 1);

    // Sub-pane 1: Relative Strength Line (Stock / Nifty 50)
    state.chartState.rsNewHigh = Boolean(rsBundle?.rsLeadsPrice);
    if (hasRsPane && rsSlice) {
      const validRs = rsSlice.filter((v) => v != null);
      if (validRs.length >= 2) {
        const baseRs = validRs[0];
        const normRs = rsSlice.map((v) => (v != null ? (v / baseRs) * 100 : null));
        const maxRsNorm52 = rsBundle.maxRs52 > 0 ? (rsBundle.maxRs52 / baseRs) * 100 : null;
        let minR = Math.min(...normRs.filter((v) => v != null));
        let maxR = Math.max(...normRs.filter((v) => v != null));
        if (maxRsNorm52 != null && maxRsNorm52 <= maxR * 1.15) maxR = Math.max(maxR, maxRsNorm52);
        const rSpan = Math.max(0.5, maxR - minR);
        minR -= rSpan * 0.08;
        maxR += rSpan * 0.08;
        const yRs = (v) => rsTopY + (1 - (v - minR) / (maxR - minR)) * rsPaneH;

        // Divider + label
        ctx.save();
        ctx.strokeStyle = colText;
        ctx.globalAlpha = 0.12;
        ctx.beginPath();
        ctx.moveTo(padL, rsTopY);
        ctx.lineTo(width - padR, rsTopY);
        ctx.stroke();

        // 52W RS High reference line
        if (maxRsNorm52 != null && maxRsNorm52 >= minR && maxRsNorm52 <= maxR) {
          const hy = yRs(maxRsNorm52);
          ctx.strokeStyle = colAccent;
          ctx.globalAlpha = 0.35;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(padL, hy);
          ctx.lineTo(width - padR, hy);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // RS curve in --accent
        ctx.strokeStyle = colAccent;
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < normRs.length; i++) {
          if (normRs[i] == null) continue;
          const x = xAt(i);
          const y = yRs(normRs[i]);
          if (!started) { ctx.moveTo(x, y); started = true; }
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Highlight dot on latest bar if RS is at 52W High
        const lastNorm = normRs[normRs.length - 1];
        if (rsBundle.rsAt52High && lastNorm != null) {
          ctx.fillStyle = colAccent;
          ctx.beginPath();
          ctx.arc(xAt(normRs.length - 1), yRs(lastNorm), 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = colText;
        ctx.globalAlpha = 0.65;
        ctx.font = tinyFont;
        ctx.textAlign = 'left';
        ctx.fillText(
          rsBundle.rsLeadsPrice ? 'RS vs Nifty 50 · 52W high ahead of price' : rsBundle.rsAt52High ? 'RS vs Nifty 50 · 52W high' : 'RS vs Nifty 50 (base 100)',
          padL + 2,
          rsTopY + 11
        );
        if (lastNorm != null) {
          ctx.fillStyle = colAccent;
          ctx.globalAlpha = 1;
          ctx.fillText(lastNorm.toFixed(1), width - padR + 6, yRs(lastNorm) + 4);
        }
        ctx.restore();
      }
    }

    // Sub-pane 2: RSI (14)
    if (hasRsiPane && rsi14) {
      const yRsi = (v) => rsiTopY + (1 - v / 100) * rsiPaneH;
      ctx.save();
      ctx.strokeStyle = colText;
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.moveTo(padL, rsiTopY);
      ctx.lineTo(width - padR, rsiTopY);
      ctx.stroke();

      // 70 / 30 dashed bands
      ctx.setLineDash([3, 3]);
      ctx.globalAlpha = 0.25;
      [70, 30].forEach((lvl) => {
        const y = yRsi(lvl);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(width - padR, y);
        ctx.stroke();
        ctx.fillStyle = colText;
        ctx.font = tinyFont;
        ctx.textAlign = 'left';
        ctx.fillText(String(lvl), width - padR + 6, y + 3);
      });
      ctx.setLineDash([]);

      // RSI line in --text
      ctx.strokeStyle = colText;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < rsi14.length; i++) {
        if (rsi14[i] == null) continue;
        const x = xAt(i);
        const y = yRsi(rsi14[i]);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const lastRsi = rsi14[rsi14.length - 1];
      ctx.fillStyle = colText;
      ctx.globalAlpha = 0.65;
      ctx.font = tinyFont;
      ctx.textAlign = 'left';
      ctx.fillText(`RSI (14)${lastRsi != null ? ` · ${lastRsi.toFixed(1)}` : ''}`, padL + 2, rsiTopY + 11);
      ctx.restore();
    }

    // Bottom date ticks (--text at 60%)
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = colText;
    ctx.font = chartFont;
    ctx.textAlign = 'left';
    ctx.fillText(fmtDateShort(bars[0].date), padL, height - 4);
    ctx.textAlign = 'center';
    ctx.fillText(fmtDateShort(bars[Math.floor(bars.length / 2)].date), padL + plotW / 2, height - 4);
    ctx.textAlign = 'right';
    ctx.fillText(fmtDateShort(bars[bars.length - 1].date), width - padR, height - 4);
    ctx.restore();

    // Drag-measurement connector line + label on canvas
    let dragSummaryHtml = '<span>Click &amp; drag across chart to measure % move, bars &amp; days</span>';
    if (hasDrag) {
      const i0 = Math.min(state.chartState.dragStartIdx, state.chartState.dragEndIdx);
      const i1 = Math.max(state.chartState.dragStartIdx, state.chartState.dragEndIdx);
      const b0 = bars[i0];
      const b1 = bars[i1];
      const deltaRs = b1.c - b0.c;
      const deltaPct = b0.c > 0 ? (deltaRs / b0.c) * 100 : 0;
      const barSpan = i1 - i0;
      const d0 = new Date(`${b0.date}T00:00:00Z`);
      const d1 = new Date(`${b1.date}T00:00:00Z`);
      const calDays = Math.max(0, Math.round((d1 - d0) / 86400000));
      const moveCol = deltaRs >= 0 ? colUp : colDown;

      ctx.save();
      ctx.strokeStyle = moveCol;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(xAt(i0), yAt(b0.c));
      ctx.lineTo(xAt(i1), yAt(b1.c));
      ctx.stroke();
      ctx.setLineDash([]);

      const labelText = `${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(1)}% · ${barSpan} ${isWeekly ? 'wk' : 'bars'} (${calDays}d)`;
      ctx.font = tinyFont;
      const tw = ctx.measureText(labelText).width + 12;
      const midX = Math.min(width - padR - tw - 4, Math.max(padL + 4, (xAt(i0) + xAt(i1)) / 2 - tw / 2));
      const midY = Math.max(padT + 18, Math.min(padT + pricePaneH - 22, (yAt(b0.c) + yAt(b1.c)) / 2 - 12));
      ctx.fillStyle = colSurface;
      ctx.strokeStyle = moveCol;
      ctx.lineWidth = 1;
      ctx.fillRect(midX, midY, tw, 18);
      ctx.strokeRect(midX, midY, tw, 18);
      ctx.fillStyle = moveCol;
      ctx.textAlign = 'left';
      ctx.fillText(labelText, midX + 6, midY + 12);
      ctx.restore();

      const cls = deltaRs >= 0 ? 'up' : 'down';
      dragSummaryHtml = `<span>Measure (${esc(fmtDateShort(b0.date))} → ${esc(fmtDateShort(b1.date))}): <strong class="${cls}">${fmtSigned(deltaPct, 2, '%')} (${fmtRupeeSigned(deltaRs)})</strong> · ${barSpan} ${isWeekly ? 'weeks' : 'bars'} / ${calDays}d <span class="muted">(dbl-click to clear)</span></span>`;
    }

    if (measureBar) {
      const rsBadgeHtml = rsBundle?.rsLeadsPrice
        ? `<span class="pill pill-selected" data-tip="Relative Strength vs Nifty 50 is at a 52-week high while price has not yet broken out above its 52-week high.">RS 52W high ahead of price</span>`
        : rsBundle?.rsAt52High
          ? `<span class="pill">RS at 52W high</span>`
          : '';
      measureBar.innerHTML = `${dragSummaryHtml}${rsBadgeHtml}`;
    }

    // Crosshair + OHLC readout
    const inspectIdx = state.chartState.hoverIdx != null ? state.chartState.hoverIdx : bars.length - 1;
    const b = bars[inspectIdx];
    if (state.chartState.hoverIdx != null) {
      const cx = xAt(inspectIdx);
      ctx.save();
      ctx.strokeStyle = colText;
      ctx.globalAlpha = 0.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, padT);
      ctx.lineTo(cx, rsiBaseY);
      ctx.stroke();
      ctx.restore();
    }

    if (ohlcBar && b) {
      const rsiVal = rsi14?.[inspectIdx];
      ohlcBar.innerHTML = `
        <span style="color:var(--text);font-weight:500;">${esc(fmtDateShort(b.date))}${isWeekly ? ' (W)' : ''}</span>
        <span>O ${fmtNum(b.o, 2)}</span>
        <span>H ${fmtNum(b.h, 2)}</span>
        <span>L ${fmtNum(b.l, 2)}</span>
        <span style="color:var(--text);font-weight:600;">C ${fmtNum(b.c, 2)}</span>
        <span>Vol ${b.v ? Number(b.v).toLocaleString('en-IN') : '—'}</span>
        ${rsiVal != null ? `<span>RSI ${rsiVal.toFixed(1)}</span>` : ''}
      `;
    }
  }

  /* ==========================================================================
     11B. HIDDEN STYLE REVIEW PAGE (#/style)
     ========================================================================== */
  function renderStyleGuideView() {
    const container = document.getElementById('view-style');
    if (!container) return;

    const tokenSpecs = [
      { varName: '--bg', role: 'Page canvas background' },
      { varName: '--surface', role: 'Cards, panels, tables' },
      { varName: '--text', role: 'Primary text & table numbers' },
      { varName: '--accent', role: 'Selected state, primary CTA, RS bar, EMA 21' },
      { varName: '--up', role: 'Positive change %, returns, alpha, inflows' },
      { varName: '--down', role: 'Negative change %, returns, alpha, outflows' },
      { varName: '--warn', role: 'Verify, Estimated, Unverified only' }
    ];

    function buildThemeFrame(themeKey, label) {
      return `
        <div class="style-theme-frame" data-theme="${themeKey}" data-style-frame="${themeKey}">
          <div class="section-head" style="margin-bottom:0;">
            <h2 class="card-title">${label} theme</h2>
            <span class="pill">${themeKey === 'light' ? 'Default' : 'Toggle'}</span>
          </div>

          <!-- 7 Colour Swatches -->
          <div>
            <div class="muted" style="font-size:12px;margin-bottom:8px;">7 CSS colour tokens + opacity derivations (border 12%, muted 60%)</div>
            <div class="style-swatch-grid">
              ${tokenSpecs.map((t) => `
                <div class="style-swatch">
                  <div class="style-swatch-chip" style="background:var(${t.varName});"></div>
                  <div class="style-swatch-meta">
                    <strong style="font-size:12px;">${t.varName}</strong>
                    <span class="muted num" data-swatch-hex="${themeKey}:${t.varName}"></span>
                    <span class="muted" style="font-size:12px;">${t.role}</span>
                  </div>
                </div>
              `).join('')}
              <div class="style-swatch">
                <div class="style-swatch-chip" style="background:var(--surface);display:flex;align-items:center;justify-content:center;gap:8px;padding:0 8px;">
                  <span style="width:20px;height:20px;border-radius:4px;border:2px solid var(--border);display:inline-block;"></span>
                  <span class="muted" style="font-size:12px;font-weight:500;">60%</span>
                </div>
                <div class="style-swatch-meta">
                  <strong style="font-size:12px;">--text opacity</strong>
                  <span class="muted num">12% border · 60% muted</span>
                  <span class="muted" style="font-size:12px;">Derived from --text</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Up / Down Signed Moves -->
          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px;">Up &amp; down colours (signed only)</h3>
            <div class="style-row-wrap num" style="gap:16px;">
              <span class="up" style="font-weight:600;">▲ +2.45%</span>
              <span class="down" style="font-weight:600;">▼ -1.38%</span>
              <span class="up" style="font-weight:500;">+14.2% 3M alpha</span>
              <span class="down" style="font-weight:500;">-6.4% 3M alpha</span>
              <span class="up" style="font-weight:500;">+₹1,420 Cr FII</span>
              <span class="down" style="font-weight:500;">-₹890 Cr FII</span>
            </div>
          </div>

          <!-- Pills, Tags & Buttons -->
          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px;">Pills, tags &amp; buttons</h3>
            <div class="style-row-wrap" style="margin-bottom:12px;">
              <span class="pill">Neutral pill</span>
              <span class="pill">Large-Cap</span>
              <span class="pill num">RS 94</span>
              <span class="pill pill-selected">Selected item</span>
              <span class="pill pill-warn">Verify</span>
              <span class="pill pill-warn">Estimated</span>
              <span class="pill pill-warn">Unverified</span>
            </div>
            <div class="style-row-wrap">
              <button type="button" class="btn btn-primary">Primary button</button>
              <button type="button" class="btn">Default button</button>
              <button type="button" class="btn btn-sm">Small button</button>
              <button type="button" class="btn btn-ghost">Ghost action</button>
            </div>
          </div>

          <!-- Index Card & Standard Card -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;">
            <article class="index-card">
              <div class="index-card-top">
                <span class="index-card-name">Nifty 50</span>
                <span class="pill num">RSI 58</span>
              </div>
              <div class="index-card-price-row num">
                <span class="index-card-price">24,812.40</span>
                <span class="index-card-chg up">+0.84%</span>
              </div>
              <div class="range-bar-track"><span class="range-bar-dot" style="left:76%;"></span></div>
              <div class="index-card-meta num">
                <span>L 21,281</span>
                <span>H 26,277</span>
              </div>
            </article>

            <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
              <div>
                <h3 class="card-title">Chart overlays</h3>
                <div class="muted" style="font-size:12px;margin-top:4px;">Moving averages &amp; RS bar</div>
              </div>
              <div class="style-row-wrap">
                <span class="ma-toggle active"><span class="ma-swatch ma-swatch-ema21"></span><span>EMA 21</span></span>
                <span class="ma-toggle active"><span class="ma-swatch ma-swatch-sma50"></span><span>SMA 50</span></span>
                <span class="ma-toggle active"><span class="ma-swatch ma-swatch-sma200"></span><span>SMA 200</span></span>
              </div>
              <div class="rs-cell">
                <span class="muted" style="font-size:12px;">RS</span>
                <div class="rs-bar-bg"><div class="rs-bar-fill" style="width:92%;"></div></div>
                <span class="rs-val num">92</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="section-head">
        <div>
          <h1 class="section-title">Style guide</h1>
          <div class="section-sub">7-colour palette, Inter typography (400 / 500 / 600), and component tokens in Light and Dark themes</div>
        </div>
        <button type="button" class="btn btn-sm" id="btn-style-toggle-theme">Switch active theme</button>
      </div>

      <!-- Both Themes Side-by-Side -->
      <div class="section-block style-theme-pair">
        ${buildThemeFrame('light', 'Light')}
        ${buildThemeFrame('dark', 'Dark')}
      </div>

      <!-- Typography Scale -->
      <div class="card section-block">
        <h2 class="card-title" style="margin-bottom:8px;">Typography — Inter (weights 400, 500, 600 · tabular figures)</h2>
        <div class="style-type-row">
          <div>
            <div style="font-size:28px;font-weight:600;line-height:1.15;" class="num">24,812.40</div>
            <div class="muted" style="font-size:12px;">28px · Weight 600 · Large index values</div>
          </div>
          <span class="pill num">--text-index · 28px</span>
        </div>
        <div class="style-type-row">
          <div>
            <div style="font-size:24px;font-weight:600;line-height:1.25;">Key indices &amp; Stock screener</div>
            <div class="muted" style="font-size:12px;">24px · Weight 600 · Page titles</div>
          </div>
          <span class="pill num">--text-page · 24px</span>
        </div>
        <div class="style-type-row">
          <div>
            <div style="font-size:16px;font-weight:600;line-height:1.3;">Market breadth &amp; Institutional flows</div>
            <div class="muted" style="font-size:12px;">16px · Weight 600 · Card titles</div>
          </div>
          <span class="pill num">--text-card · 16px</span>
        </div>
        <div class="style-type-row">
          <div>
            <div style="font-size:14px;font-weight:400;">Body copy and data table cells use Inter 14px with right-aligned tabular figures: <span class="num" style="font-weight:500;">₹1,428.50</span></div>
            <div class="muted" style="font-size:12px;">14px · Weight 400 / 500 · Body &amp; table</div>
          </div>
          <span class="pill num">--text-body · 14px</span>
        </div>
        <div class="style-type-row">
          <div>
            <div class="muted" style="font-size:12px;font-weight:500;">12px metadata, table headers, pills, timestamps, and chart axis ticks</div>
            <div class="muted" style="font-size:12px;">12px · Weight 400 / 500 · Meta</div>
          </div>
          <span class="pill num">--text-meta · 12px</span>
        </div>
      </div>

      <!-- Sample Data Table -->
      <div class="section-block">
        <div class="section-head">
          <h2 class="card-title">Table style (neutral metrics vs signed change / alpha)</h2>
          <span class="section-sub">Right-aligned tabular figures; RS, RSI, volume ratio, market cap, SD &amp; beta remain --text</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Stock</th>
                <th class="num-col">Price</th>
                <th class="num-col">Day move</th>
                <th>RS rank</th>
                <th class="num-col">RSI 14</th>
                <th class="num-col">Vol ratio</th>
                <th class="num-col">Market cap</th>
                <th class="num-col">1Y SD</th>
                <th class="num-col">1Y beta</th>
                <th class="num-col">3M alpha</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <div class="stock-link">RELIANCE <span class="pill">Large-Cap</span></div>
                  <div class="muted" style="font-size:12px;">Reliance Industries Ltd</div>
                </td>
                <td class="num-col num">₹1,324.80</td>
                <td class="num-col num up">+1.84%</td>
                <td>
                  <div class="rs-cell">
                    <div class="rs-bar-bg"><div class="rs-bar-fill" style="width:91%;"></div></div>
                    <span class="rs-val num">91</span>
                  </div>
                </td>
                <td class="num-col num">64.2</td>
                <td class="num-col num">1.65x</td>
                <td class="num-col num">₹17.92L Cr</td>
                <td class="num-col num">21.4%</td>
                <td class="num-col num">1.08</td>
                <td class="num-col num up">+8.6%</td>
              </tr>
              <tr>
                <td>
                  <div class="stock-link">TCS <span class="pill pill-warn">Estimated</span></div>
                  <div class="muted" style="font-size:12px;">Tata Consultancy Services Ltd</div>
                </td>
                <td class="num-col num">₹4,112.25</td>
                <td class="num-col num down">-0.92%</td>
                <td>
                  <div class="rs-cell">
                    <div class="rs-bar-bg"><div class="rs-bar-fill" style="width:62%;"></div></div>
                    <span class="rs-val num">62</span>
                  </div>
                </td>
                <td class="num-col num">47.8</td>
                <td class="num-col num">0.94x</td>
                <td class="num-col num">₹14.88L Cr</td>
                <td class="num-col num">18.9%</td>
                <td class="num-col num">0.76</td>
                <td class="num-col num down">-4.1%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    // Populate live computed CSS variable hex labels dynamically (no hardcoded hex strings in JS)
    ['light', 'dark'].forEach((themeKey) => {
      const frame = container.querySelector(`[data-style-frame="${themeKey}"]`);
      if (!frame) return;
      const cs = getComputedStyle(frame);
      tokenSpecs.forEach((t) => {
        const el = container.querySelector(`[data-swatch-hex="${themeKey}:${t.varName}"]`);
        if (el) el.textContent = cs.getPropertyValue(t.varName).trim().toUpperCase();
      });
    });

    document.getElementById('btn-style-toggle-theme')?.addEventListener('click', toggleTheme);
  }

  /* ==========================================================================
     12. NAVIGATION, DRAWERS & EVENT DELEGATION
     ========================================================================== */
  function switchView(viewName, updateHash = true) {
    if (!['pulse', 'screener', 'portfolio', 'results', 'earnings', 'announcements', 'notes', 'style'].includes(viewName)) return;
    state.view = viewName;

    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    document.querySelectorAll('.nav-tab, .mobile-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    if (updateHash && !state.activeStockSymbol) {
      history.replaceState(null, '', `#/${viewName}`);
    }
    if (viewName === 'screener') renderScreener();
    if (viewName === 'portfolio') renderPortfolioView();
    if (viewName === 'results') renderResultsView();
    if (viewName === 'earnings') renderEarningsView();
    if (viewName === 'announcements') ensureAnnouncementsLoaded(false);
    if (viewName === 'notes') renderNotesView();
    if (viewName === 'style') renderStyleGuideView();
  }

  function handleHashRoute() {
    const hash = window.location.hash || '';
    const stockMatch = /^#\/stock\/([A-Za-z0-9._-]+)$/.exec(hash);
    if (stockMatch) {
      openStockPanel(decodeURIComponent(stockMatch[1]), false);
      return;
    }
    if (state.activeStockSymbol) {
      closeStockPanel(false);
    }
    const viewMatch = /^#\/(pulse|screener|portfolio|results|earnings|announcements|notes|style)$/.exec(hash);
    if (viewMatch) {
      switchView(viewMatch[1], false);
    }
  }

  function openMobileSidebar() {
    document.getElementById('watchlist-sidebar')?.classList.add('open');
    document.getElementById('sidebar-backdrop')?.classList.add('open');
  }
  function closeMobileSidebar() {
    document.getElementById('watchlist-sidebar')?.classList.remove('open');
    document.getElementById('sidebar-backdrop')?.classList.remove('open');
  }

  function openFilterDrawer() {
    syncFilterDrawerInputs();
    document.getElementById('filter-drawer')?.classList.add('open');
    document.getElementById('filter-drawer-backdrop')?.classList.add('open');
  }
  function closeFilterDrawer() {
    document.getElementById('filter-drawer')?.classList.remove('open');
    document.getElementById('filter-drawer-backdrop')?.classList.remove('open');
  }

  function toggleTheme() {
    const html = document.documentElement;
    const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    html.setAttribute('data-theme', next);
    try { localStorage.setItem('marketedge_theme', next); } catch (e) {}
    syncThemeIcon();
    if (state.activeStockSymbol) drawStockChart();
  }

  function syncThemeIcon() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const iconEl = document.getElementById('theme-icon');
    if (iconEl) {
      iconEl.setAttribute('data-icon', isLight ? 'moon' : 'sun');
      hydrateIcons(iconEl.parentElement);
    }
  }

  function bindAllEvents() {
    // Nav tabs & mobile nav
    document.querySelectorAll('.nav-tab, .mobile-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('brand-home-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      if (state.activeStockSymbol) closeStockPanel(false);
      switchView('pulse');
    });

    document.getElementById('btn-headline-screener')?.addEventListener('click', () => switchView('screener'));
    document.getElementById('btn-all-leaders')?.addEventListener('click', () => {
      applyPreset('leaders');
      switchView('screener');
    });

    // Theme toggle
    document.getElementById('btn-theme-toggle')?.addEventListener('click', toggleTheme);

    // Desk Action Bar: Customize Widgets, Keyboard Shortcuts & Refresh
    document.getElementById('btn-customize-widgets')?.addEventListener('click', openCustomizeModal);
    document.getElementById('btn-empty-customize-widgets')?.addEventListener('click', openCustomizeModal);
    document.getElementById('btn-empty-restore-widgets')?.addEventListener('click', resetWidgetsToDefault);
    document.getElementById('btn-close-customize-modal')?.addEventListener('click', closeCustomizeModal);
    document.getElementById('btn-done-customize-modal')?.addEventListener('click', closeCustomizeModal);
    document.getElementById('btn-reset-widgets-modal')?.addEventListener('click', resetWidgetsToDefault);
    document.getElementById('modal-customize-widgets')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-customize-widgets') closeCustomizeModal();
    });

    document.getElementById('btn-open-shortcuts')?.addEventListener('click', openShortcutsModal);
    document.getElementById('btn-desk-shortcuts')?.addEventListener('click', openShortcutsModal);
    document.getElementById('btn-close-shortcuts-modal')?.addEventListener('click', closeShortcutsModal);
    document.getElementById('btn-done-shortcuts-modal')?.addEventListener('click', closeShortcutsModal);
    document.getElementById('modal-shortcuts')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-shortcuts') closeShortcutsModal();
    });

    document.getElementById('btn-desk-refresh')?.addEventListener('click', () => {
      loadAllData(true);
      showToast('Refreshing market data...');
    });

    // Mobile sidebar drawer
    document.getElementById('btn-mobile-sidebar')?.addEventListener('click', openMobileSidebar);
    document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);

    // Sidebar search
    const sideInput = document.getElementById('sidebar-search-input');
    const sideClear = document.getElementById('sidebar-search-clear');
    sideInput?.addEventListener('input', (e) => {
      state.sidebarQuery = e.target.value;
      if (sideClear) sideClear.style.display = state.sidebarQuery ? 'inline-flex' : 'none';
      renderWatchlist();
    });
    sideClear?.addEventListener('click', () => {
      state.sidebarQuery = '';
      if (sideInput) sideInput.value = '';
      sideClear.style.display = 'none';
      renderWatchlist();
    });
    document.getElementById('btn-reset-watchlist')?.addEventListener('click', () => {
      state.watchlist = [...DEFAULT_WATCHLIST];
      saveWatchlist();
      renderWatchlist();
      showToast('Restored starter watchlist');
    });

    // Screener preset tabs (delegated for custom presets + deletion), save preset & compare modal
    document.getElementById('preset-tabs')?.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-preset]');
      if (delBtn) {
        e.stopPropagation();
        deleteCustomPreset(delBtn.dataset.deletePreset);
        return;
      }
      const tab = e.target.closest('.preset-tab');
      if (tab && tab.dataset.preset) {
        applyPreset(tab.dataset.preset);
      }
    });
    document.getElementById('btn-save-preset')?.addEventListener('click', saveCurrentAsCustomPreset);
    document.getElementById('btn-open-compare')?.addEventListener('click', openCompareModal);
    document.getElementById('btn-close-compare-modal')?.addEventListener('click', closeCompareModal);
    document.getElementById('btn-done-compare-modal')?.addEventListener('click', closeCompareModal);
    document.getElementById('btn-clear-compare')?.addEventListener('click', () => {
      state.compareList = [];
      saveCompareList();
      updateCompareBadge();
      if (state.view === 'screener') renderScreener();
      if (state.activeStockSymbol) updateStockPanelHeaderPrice();
      renderCompareModal();
      showToast('Cleared compare selection');
    });
    document.getElementById('modal-compare')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-compare') closeCompareModal();
    });
    document.getElementById('screener-search')?.addEventListener('input', (e) => {
      state.screener.search = e.target.value;
      state.screener.page = 1;
      renderScreener();
    });
    document.getElementById('btn-open-filters')?.addEventListener('click', openFilterDrawer);
    document.getElementById('btn-close-filters')?.addEventListener('click', closeFilterDrawer);
    document.getElementById('filter-drawer-backdrop')?.addEventListener('click', closeFilterDrawer);

    document.getElementById('btn-more-cols')?.addEventListener('click', (e) => {
      state.screener.showExtraCols = !state.screener.showExtraCols;
      e.currentTarget.classList.toggle('btn-primary', state.screener.showExtraCols);
      renderScreener();
    });
    document.getElementById('btn-view-table')?.addEventListener('click', () => {
      state.screener.viewMode = 'table';
      state.screener.userSetViewMode = true;
      renderScreener();
    });
    document.getElementById('btn-view-cards')?.addEventListener('click', () => {
      state.screener.viewMode = 'cards';
      state.screener.userSetViewMode = true;
      renderScreener();
    });
    document.getElementById('btn-export-csv')?.addEventListener('click', exportScreenerCsv);

    // Screener table header sorting
    document.querySelectorAll('#screener-table th.sortable').forEach((th) => {
      th.addEventListener('click', (e) => {
        if (e.target.closest('.tip-btn')) return;
        const col = th.dataset.sort;
        if (state.screener.sortBy === col) {
          state.screener.sortDir = state.screener.sortDir === 'desc' ? 'asc' : 'desc';
        } else {
          state.screener.sortBy = col;
          state.screener.sortDir = col === 'symbol' || col === 'dist52Pct' ? 'asc' : 'desc';
        }
        renderScreener();
      });
    });

    // Filter Drawer live range labels & Apply/Reset
    document.getElementById('flt-rs')?.addEventListener('input', (e) => {
      document.getElementById('flt-rs-val').textContent = e.target.value;
    });
    document.getElementById('flt-dist52')?.addEventListener('input', (e) => {
      document.getElementById('flt-dist52-val').textContent = `${e.target.value}%`;
    });
    document.getElementById('flt-vol')?.addEventListener('input', (e) => {
      document.getElementById('flt-vol-val').textContent = `${Number(e.target.value).toFixed(1)}x`;
    });
    document.querySelectorAll('#flt-cap-pills .toggle-pill').forEach((btn) => {
      btn.addEventListener('click', () => btn.classList.toggle('active'));
    });
    document.getElementById('btn-clear-sectors')?.addEventListener('click', () => {
      document.querySelectorAll('#flt-sector-list input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
    });
    document.getElementById('btn-reset-filters')?.addEventListener('click', () => {
      applyPreset('all');
      closeFilterDrawer();
    });
    document.getElementById('btn-apply-filters')?.addEventListener('click', () => {
      const sc = state.screener;
      sc.rsMin = Number(document.getElementById('flt-rs').value);
      sc.dist52Max = Number(document.getElementById('flt-dist52').value);
      sc.volMin = Number(document.getElementById('flt-vol').value);
      sc.aboveSma = document.getElementById('flt-above-sma').checked;
      sc.above200Only = false;
      const minRaw = document.getElementById('flt-mcap-min').value.trim();
      const maxRaw = document.getElementById('flt-mcap-max').value.trim();
      sc.mcapMin = minRaw ? Number(minRaw) : null;
      sc.mcapMax = maxRaw ? Number(maxRaw) : null;
      sc.caps = new Set(Array.from(document.querySelectorAll('#flt-cap-pills .toggle-pill.active')).map((b) => b.dataset.cap));
      if (sc.caps.size === 0) sc.caps = new Set(ALL_CAPS);
      sc.sectors = new Set(Array.from(document.querySelectorAll('#flt-sector-list input:checked')).map((c) => c.value));
      sc.preset = 'custom';
      sc.page = 1;
      document.querySelectorAll('#preset-tabs .preset-tab').forEach((t) => t.classList.remove('active'));
      renderScreener();
      closeFilterDrawer();
    });

    // Results & Earnings filters
    document.getElementById('results-search')?.addEventListener('input', renderResultsView);
    document.getElementById('results-cap-filter')?.addEventListener('change', renderResultsView);
    document.getElementById('results-verdict-filter')?.addEventListener('change', renderResultsView);
    document.getElementById('earnings-search')?.addEventListener('input', renderEarningsView);

    // Notes form & JSON I/O
    document.getElementById('note-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const sym = document.getElementById('note-symbol').value;
      const tag = document.getElementById('note-tag').value;
      const body = document.getElementById('note-body').value;
      const levels = {
        entry: document.getElementById('note-entry')?.value,
        target: document.getElementById('note-target')?.value,
        stop: document.getElementById('note-stop')?.value
      };
      upsertNote(sym, tag, body, levels);
      e.target.reset();
    });
    document.getElementById('btn-export-notes')?.addEventListener('click', exportNotesJson);
    document.getElementById('input-import-notes')?.addEventListener('change', (e) => {
      importNotesJson(e.target.files?.[0]);
      e.target.value = '';
    });

    // Portfolio form, autocomplete, sorting & export/import
    const pfSymInput = document.getElementById('pf-symbol');
    pfSymInput?.addEventListener('input', (e) => {
      renderPortfolioAutocomplete(e.target.value);
      updatePortfolioLtpHint(e.target.value);
    });
    document.getElementById('btn-pf-use-ltp')?.addEventListener('click', (e) => {
      const val = e.currentTarget.dataset.ltpVal;
      const priceIn = document.getElementById('pf-buy-price');
      if (val && priceIn) priceIn.value = Number(val).toFixed(2);
    });
    document.getElementById('btn-pf-cancel-edit')?.addEventListener('click', cancelPortfolioEdit);
    document.getElementById('portfolio-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const sym = document.getElementById('pf-symbol').value;
      const qty = document.getElementById('pf-qty').value;
      const price = document.getElementById('pf-buy-price').value;
      const isEdit = Boolean(state.portfolioUi.editingSymbol);
      if (upsertHolding(sym, qty, price, isEdit)) {
        cancelPortfolioEdit();
      }
    });
    document.querySelectorAll('#portfolio-table th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const col = th.dataset.pfSort;
        if (state.portfolioUi.sortBy === col) {
          state.portfolioUi.sortDir = state.portfolioUi.sortDir === 'desc' ? 'asc' : 'desc';
        } else {
          state.portfolioUi.sortBy = col;
          state.portfolioUi.sortDir = col === 'symbol' ? 'asc' : 'desc';
        }
        renderPortfolioView();
      });
    });
    document.getElementById('btn-export-portfolio-csv')?.addEventListener('click', exportPortfolioCsv);
    document.getElementById('btn-export-portfolio-json')?.addEventListener('click', exportNotesJson);
    document.getElementById('input-import-portfolio')?.addEventListener('change', (e) => {
      importNotesJson(e.target.files?.[0]);
      e.target.value = '';
    });

    // Position-size & risk calculator live inputs
    document.getElementById('sizer-symbol')?.addEventListener('input', () => renderPositionSizer(true));
    ['sizer-capital', 'sizer-risk-pct', 'sizer-entry', 'sizer-stop'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', () => renderPositionSizer(false));
    });

    // Stock panel backdrop + escape + hashchange + Bloomberg-style keyboard shortcuts
    document.getElementById('stock-panel-backdrop')?.addEventListener('click', () => closeStockPanel(true));
    window.addEventListener('hashchange', handleHashRoute);
    window.addEventListener('keydown', (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;

      if (e.key === 'Escape') {
        closeCustomizeModal();
        closeShortcutsModal();
        closeCompareModal();
        closeStockPanel(true);
        closeFilterDrawer();
        closeMobileSidebar();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        focusGlobalSearch();
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        focusGlobalSearch();
      } else if (e.key === '?') {
        e.preventDefault();
        openShortcutsModal();
      } else if (e.key === '1') {
        switchView('pulse');
      } else if (e.key === '2') {
        switchView('screener');
      } else if (e.key === '3') {
        switchView('portfolio');
      } else if (e.key === '4') {
        switchView('results');
      } else if (e.key === '5') {
        switchView('earnings');
      } else if (e.key === '6') {
        switchView('announcements');
      } else if (e.key === '7') {
        switchView('notes');
      } else if (e.key.toLowerCase() === 't') {
        toggleTheme();
        showToast('Switched display theme');
      } else if (e.key.toLowerCase() === 'r') {
        loadAllData(true);
        showToast('Refreshing market snapshot...');
      } else if (e.key.toLowerCase() === 'w') {
        openCustomizeModal();
      }
    });
    window.addEventListener('resize', () => {
      if (!state.screener.userSetViewMode) {
        const nextMode = window.innerWidth <= 768 ? 'cards' : 'table';
        if (nextMode !== state.screener.viewMode) {
          state.screener.viewMode = nextMode;
          renderScreener();
        }
      }
      if (state.activeStockSymbol) drawStockChart();
    });

    // Debug-only controls (?debug=1)
    document.getElementById('btn-debug-worker')?.addEventListener('click', () => {
      const bar = document.getElementById('debug-worker-bar');
      if (!bar) return;
      const isOpen = bar.style.display === 'flex';
      bar.style.display = isOpen ? 'none' : 'flex';
      if (!isOpen) {
        document.getElementById('debug-worker-input').value = localStorage.getItem('marketedge_worker_url') || state.pulse?.meta?.workerUrl || '';
      }
    });
    document.getElementById('btn-debug-worker-save')?.addEventListener('click', () => {
      const val = (document.getElementById('debug-worker-input').value || '').trim().replace(/\/+$/, '');
      if (val) localStorage.setItem('marketedge_worker_url', val);
      else localStorage.removeItem('marketedge_worker_url');
      showToast('Saved worker URL');
      startLivePolling();
    });
    document.getElementById('btn-debug-worker-clear')?.addEventListener('click', () => {
      localStorage.removeItem('marketedge_worker_url');
      document.getElementById('debug-worker-input').value = '';
      showToast('Cleared worker URL');
    });
    document.getElementById('btn-debug-reload')?.addEventListener('click', () => {
      loadAllData(true);
      showToast('Reloading snapshot...');
    });
    document.getElementById('btn-stale-retry')?.addEventListener('click', () => {
      loadAllData(true);
      showToast('Retrying snapshot fetch...');
    });

    // Global delegated clicks for dynamic elements
    document.addEventListener('click', (e) => {
      const watchBtn = e.target.closest('[data-toggle-watch]');
      if (watchBtn) {
        toggleWatchlist(watchBtn.dataset.toggleWatch, e);
        return;
      }

      const cmpBtn = e.target.closest('[data-toggle-compare]');
      if (cmpBtn) {
        toggleCompareSymbol(cmpBtn.dataset.toggleCompare, e);
        return;
      }

      if (e.target.closest('#btn-compare-add')) {
        const inp = document.getElementById('compare-add-input');
        const sym = String(inp?.value || '').trim().toUpperCase();
        if (sym && state.stockBySymbol.has(sym)) {
          if (!state.compareList.includes(sym)) toggleCompareSymbol(sym);
          if (inp) inp.value = '';
        } else if (sym) {
          showToast(`Symbol "${sym}" not found in NSE universe`);
        }
        return;
      }

      const cmpOpen = e.target.closest('[data-compare-open]');
      if (cmpOpen) {
        closeCompareModal();
        openStockPanel(cmpOpen.dataset.compareOpen, true);
        return;
      }

      const closePanelBtn = e.target.closest('#btn-close-stock-panel');
      if (closePanelBtn) {
        closeStockPanel(true);
        return;
      }

      const sectorJump = e.target.closest('[data-sector-jump]');
      if (sectorJump) {
        applyPreset('all');
        state.screener.sectors = new Set([sectorJump.dataset.sectorJump]);
        syncFilterDrawerInputs();
        switchView('screener');
        return;
      }

      const rmChip = e.target.closest('[data-remove-chip]');
      if (rmChip) {
        removeFilterChip(rmChip.dataset.removeChip);
        return;
      }

      if (e.target.closest('#btn-inline-reset-chips') || e.target.closest('[data-action="reset-all-filters"]')) {
        applyPreset('all');
        return;
      }

      if (e.target.closest('#btn-prev-page')) {
        if (state.screener.page > 1) { state.screener.page--; renderScreener(); }
        return;
      }
      if (e.target.closest('#btn-next-page')) {
        state.screener.page++;
        renderScreener();
        return;
      }

      const tfBtn = e.target.closest('[data-chart-tf]');
      if (tfBtn) {
        state.chartState.tf = tfBtn.dataset.chartTf;
        state.chartState.dragStartIdx = null;
        state.chartState.dragEndIdx = null;
        state.chartState.isDragging = false;
        state.chartState.hoverIdx = null;
        document.querySelectorAll('[data-chart-tf]').forEach((b) => {
          b.classList.toggle('btn-primary', b.dataset.chartTf === state.chartState.tf);
        });
        drawStockChart();
        return;
      }

      const maBtn = e.target.closest('[data-ma-toggle]');
      if (maBtn) {
        const k = maBtn.dataset.maToggle;
        if (k === 'ema21') state.chartState.showEma21 = !state.chartState.showEma21;
        if (k === 'sma50') state.chartState.showSma50 = !state.chartState.showSma50;
        if (k === 'sma200') state.chartState.showSma200 = !state.chartState.showSma200;
        if (k === 'volMa') state.chartState.showVolMa = !state.chartState.showVolMa;
        if (k === 'levels') state.chartState.showLevels = !state.chartState.showLevels;
        if (k === 'rsLine') state.chartState.showRsLine = !state.chartState.showRsLine;
        if (k === 'rsiPane') state.chartState.showRsiPane = !state.chartState.showRsiPane;
        maBtn.classList.toggle('active');
        drawStockChart();
        return;
      }

      const savePanelNote = e.target.closest('[data-save-panel-note]');
      if (savePanelNote) {
        const sym = savePanelNote.dataset.savePanelNote;
        const tag = document.getElementById('panel-note-tag')?.value || 'Watchlist';
        const body = document.getElementById('panel-note-body')?.value || '';
        const levels = {
          entry: document.getElementById('panel-note-entry')?.value,
          target: document.getElementById('panel-note-target')?.value,
          stop: document.getElementById('panel-note-stop')?.value
        };
        upsertNote(sym, tag, body, levels);
        return;
      }

      const delNote = e.target.closest('[data-delete-note]');
      if (delNote) {
        const idx = Number(delNote.dataset.deleteNote);
        if (!Number.isNaN(idx)) {
          state.notes.splice(idx, 1);
          saveNotesToStorage();
          renderNotesView();
          showToast('Deleted note');
        }
        return;
      }

      const pfPick = e.target.closest('[data-pf-pick]');
      if (pfPick) {
        const sym = pfPick.dataset.pfPick;
        const symIn = document.getElementById('pf-symbol');
        const list = document.getElementById('pf-autocomplete');
        if (symIn) symIn.value = sym;
        if (list) list.classList.remove('open');
        updatePortfolioLtpHint(sym);
        document.getElementById('pf-qty')?.focus();
        return;
      }

      if (!e.target.closest('.autocomplete-wrap')) {
        document.getElementById('pf-autocomplete')?.classList.remove('open');
      }

      const pfEdit = e.target.closest('[data-pf-edit]');
      if (pfEdit) {
        startPortfolioEdit(pfEdit.dataset.pfEdit);
        return;
      }

      const pfRemove = e.target.closest('[data-pf-remove]');
      if (pfRemove) {
        removeHolding(pfRemove.dataset.pfRemove);
        return;
      }

      if (e.target.closest('[data-panel-pf-toggle]')) {
        const ed = document.getElementById('panel-pf-editor');
        if (ed) ed.style.display = ed.style.display === 'none' ? 'block' : 'none';
        return;
      }

      const panelPfSave = e.target.closest('[data-panel-pf-save]');
      if (panelPfSave) {
        const sym = panelPfSave.dataset.panelPfSave;
        const exact = panelPfSave.dataset.exact === '1';
        const qty = document.getElementById('panel-pf-qty')?.value;
        const price = document.getElementById('panel-pf-price')?.value;
        upsertHolding(sym, qty, price, exact);
        return;
      }

      const panelPfRemove = e.target.closest('[data-panel-pf-remove]');
      if (panelPfRemove) {
        removeHolding(panelPfRemove.dataset.panelPfRemove);
        return;
      }

      const vmModeBtn = e.target.closest('[data-vm-mode]');
      if (vmModeBtn) {
        state.volumeMoversMode = vmModeBtn.dataset.vmMode === 'losers' ? 'losers' : 'gainers';
        renderVolumeMovers();
        return;
      }

      const specialScreenerBtn = e.target.closest('[data-screener-special]');
      if (specialScreenerBtn) {
        applyScreenerSpecialFilter(specialScreenerBtn.dataset.screenerSpecial);
        return;
      }

      const annSymBtn = e.target.closest('[data-ann-symbol]');
      if (annSymBtn) {
        e.stopPropagation();
        const sym = annSymBtn.dataset.annSymbol || '';
        state.announcementsFilter.search = sym;
        state.announcementsFilter.sentiment = 'all';
        state.announcementsFilter.type = 'all';
        state.announcementsFilter.cap = 'all';
        state.announcementsFilter.watchlistOnly = false;
        state.announcementsFilter.rangeDays = 7;
        const searchEl = document.getElementById('ann-search');
        const typeEl = document.getElementById('ann-type-filter');
        const capEl = document.getElementById('ann-cap-filter');
        const wlChk = document.getElementById('ann-watchlist-only');
        if (searchEl) searchEl.value = sym;
        if (typeEl) typeEl.value = 'all';
        if (capEl) capEl.value = 'all';
        if (wlChk) wlChk.checked = false;
        switchView('announcements');
        return;
      }

      const annChip = e.target.closest('[data-ann-sentiment]');
      if (annChip) {
        const clicked = annChip.dataset.annSentiment;
        if (clicked === 'all') {
          state.announcementsFilter.sentiment = state.announcementsFilter.sentiment === 'all' ? 'material' : 'all';
        } else {
          state.announcementsFilter.sentiment = state.announcementsFilter.sentiment === clicked ? 'material' : clicked;
        }
        renderAnnouncementsView();
        return;
      }

      const annRangeBtn = e.target.closest('[data-ann-range]');
      if (annRangeBtn) {
        state.announcementsFilter.rangeDays = Number(annRangeBtn.dataset.annRange) || 7;
        renderAnnouncementsView();
        return;
      }

      const jumpViewBtn = e.target.closest('[data-jump-view]');
      if (jumpViewBtn) {
        switchView(jumpViewBtn.dataset.jumpView);
        return;
      }

      const openStock = e.target.closest('[data-open-stock]');
      if (openStock && !e.target.closest('a') && !e.target.closest('.tip-btn')) {
        openStockPanel(openStock.dataset.openStock, true);
      }
    });

    document.getElementById('ann-search')?.addEventListener('input', (e) => {
      state.announcementsFilter.search = e.target.value;
      renderAnnouncementsView();
    });
    document.getElementById('ann-type-filter')?.addEventListener('change', (e) => {
      state.announcementsFilter.type = e.target.value;
      renderAnnouncementsView();
    });
    document.getElementById('ann-cap-filter')?.addEventListener('change', (e) => {
      state.announcementsFilter.cap = e.target.value;
      renderAnnouncementsView();
    });
    document.getElementById('ann-watchlist-only')?.addEventListener('change', (e) => {
      state.announcementsFilter.watchlistOnly = Boolean(e.target.checked);
      renderAnnouncementsView();
    });

    document.addEventListener('change', (e) => {
      if (e.target.id === 'screener-pagesize') {
        state.screener.pageSize = Number(e.target.value) || 50;
        state.screener.page = 1;
        renderScreener();
      }
    });
  }

  /* ==========================================================================
     12B. CUSTOMIZABLE DASHBOARD WIDGETS & KEYBOARD SHORTCUTS PALETTE
     ========================================================================== */
  const DEFAULT_WIDGETS = [
    { id: 'morning_briefing', label: 'Morning briefing desk', desc: 'Bloomberg-style outlook, sectors, flows, risks & earnings', visible: true },
    { id: 'key_indices', label: 'Key NSE indices', desc: 'Benchmark & sectoral index cards with 52W range and RSI', visible: true },
    { id: 'highs_lows_52w', label: '52-week highs and lows', desc: 'New 252-session adjusted highs & lows sorted by volume ratio', visible: true },
    { id: 'volume_movers', label: 'Volume movers', desc: '±5% movers with ≥2x 20-day volume, circuit & filing tags', visible: true },
    { id: 'corporate_announcements', label: 'Corporate announcements', desc: 'Top 8 filtered NSE corporate filings with rule-based labels', visible: true },
    { id: 'breadth_flows', label: 'Breadth & FII/DII flows', desc: 'Advancers/decliners bar and diverging institutional flow chart', visible: true },
    { id: 'sector_rs', label: 'Sectors by relative strength', desc: 'Clickable sector strength chips linked to screener', visible: true },
    { id: 'rs_leaders', label: 'Relative strength leaders', desc: 'Top NSE RS leaders near 52-week highs', visible: true }
  ];

  function loadWidgetPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem('marketedge_widgets_v2') || 'null');
      if (Array.isArray(saved) && saved.length) {
        const byId = new Map(DEFAULT_WIDGETS.map((w) => [w.id, w]));
        const merged = [];
        for (const item of saved) {
          const def = byId.get(item.id);
          if (def) {
            merged.push({ ...def, visible: item.visible !== false });
            byId.delete(item.id);
          }
        }
        for (const rem of byId.values()) merged.push({ ...rem });
        return merged;
      }
    } catch (e) {}
    return DEFAULT_WIDGETS.map((w) => ({ ...w }));
  }

  let widgetPrefs = loadWidgetPrefs();

  function saveWidgetPrefs() {
    try {
      localStorage.setItem('marketedge_widgets_v2', JSON.stringify(widgetPrefs.map((w) => ({ id: w.id, visible: w.visible }))));
    } catch (e) {}
  }

  function applyWidgetLayout() {
    const container = document.getElementById('pulse-widgets-container');
    const emptyEl = document.getElementById('pulse-widgets-empty');
    const countEl = document.getElementById('desk-widget-count');
    if (!container) return;

    let visibleCount = 0;
    for (const w of widgetPrefs) {
      const node = container.querySelector(`[data-widget-id="${w.id}"]`);
      if (!node) continue;
      if (w.visible) {
        node.style.display = '';
        container.appendChild(node);
        visibleCount++;
      } else {
        node.style.display = 'none';
      }
    }
    if (emptyEl) emptyEl.style.display = visibleCount === 0 ? 'flex' : 'none';
    if (countEl) countEl.textContent = `${visibleCount} of ${widgetPrefs.length} widgets active`;
  }

  function resetWidgetsToDefault() {
    widgetPrefs = DEFAULT_WIDGETS.map((w) => ({ ...w }));
    saveWidgetPrefs();
    applyWidgetLayout();
    renderCustomizeModalList();
    showToast('Restored default dashboard widgets');
  }

  function renderCustomizeModalList() {
    const list = document.getElementById('customize-widgets-list');
    if (!list) return;
    list.innerHTML = widgetPrefs.map((w, idx) => `
      <div class="widget-config-row">
        <label class="widget-config-info" style="cursor:pointer;">
          <span style="display:flex;align-items:center;gap:8px;font-weight:500;">
            <input type="checkbox" data-widget-toggle="${esc(w.id)}" ${w.visible ? 'checked' : ''}>
            <span>${esc(w.label)}</span>
          </span>
          <span class="muted" style="font-size:12px;padding-left:22px;">${esc(w.desc)}</span>
        </label>
        <div class="widget-config-controls">
          <button type="button" class="icon-btn" data-widget-move="up" data-widget-idx="${idx}" ${idx === 0 ? 'disabled style="opacity:0.35;"' : ''} aria-label="Move up" title="Move up">
            ${iconSvg('arrow-up', 'ic-sm')}
          </button>
          <button type="button" class="icon-btn" data-widget-move="down" data-widget-idx="${idx}" ${idx === widgetPrefs.length - 1 ? 'disabled style="opacity:0.35;"' : ''} aria-label="Move down" title="Move down">
            ${iconSvg('arrow-down', 'ic-sm')}
          </button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-widget-toggle]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const item = widgetPrefs.find((w) => w.id === cb.dataset.widgetToggle);
        if (item) {
          item.visible = cb.checked;
          saveWidgetPrefs();
          applyWidgetLayout();
        }
      });
    });

    list.querySelectorAll('[data-widget-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.widgetIdx);
        const dir = btn.dataset.widgetMove;
        const swap = dir === 'up' ? idx - 1 : idx + 1;
        if (swap < 0 || swap >= widgetPrefs.length) return;
        const tmp = widgetPrefs[idx];
        widgetPrefs[idx] = widgetPrefs[swap];
        widgetPrefs[swap] = tmp;
        saveWidgetPrefs();
        applyWidgetLayout();
        renderCustomizeModalList();
      });
    });
  }

  function openCustomizeModal() {
    renderCustomizeModalList();
    document.getElementById('modal-customize-widgets')?.classList.add('open');
  }

  function closeCustomizeModal() {
    document.getElementById('modal-customize-widgets')?.classList.remove('open');
  }

  function focusGlobalSearch() {
    if (window.innerWidth <= 1024) openMobileSidebar();
    const input = document.getElementById('sidebar-search-input');
    if (input) {
      input.focus();
      input.select();
    }
  }

  function openShortcutsModal() {
    const list = document.getElementById('shortcuts-command-list');
    if (list) {
      const commands = [
        { key: '/  or  Ctrl+K', label: 'Instant stock search', run: () => focusGlobalSearch() },
        { key: '1', label: 'Market pulse & morning briefing', run: () => switchView('pulse') },
        { key: '2', label: 'Relative strength screener', run: () => switchView('screener') },
        { key: '3', label: 'Portfolio & live PnL tracker', run: () => switchView('portfolio') },
        { key: '4', label: 'Quarterly financial results', run: () => switchView('results') },
        { key: '5', label: 'Upcoming earnings calendar', run: () => switchView('earnings') },
        { key: '6', label: 'Corporate announcements (NSE filings)', run: () => switchView('announcements') },
        { key: '7', label: 'Research notes & theses', run: () => switchView('notes') },
        { key: 'T', label: 'Toggle dark / light mode', run: () => toggleTheme() },
        { key: 'W', label: 'Customize homepage widgets', run: () => openCustomizeModal() },
        { key: 'R', label: 'Refresh latest market snapshot', run: () => loadAllData(true) },
        { key: 'Esc', label: 'Close stock panel, drawers, or modals', run: () => {} }
      ];
      list.innerHTML = commands.map((c, idx) => `
        <button type="button" class="shortcut-row" data-shortcut-idx="${idx}">
          <span>${esc(c.label)}</span>
          <span class="kbd-key">${esc(c.key)}</span>
        </button>
      `).join('');
      list.querySelectorAll('[data-shortcut-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cmd = commands[Number(btn.dataset.shortcutIdx)];
          closeShortcutsModal();
          cmd?.run();
        });
      });
    }
    document.getElementById('modal-shortcuts')?.classList.add('open');
  }

  function closeShortcutsModal() {
    document.getElementById('modal-shortcuts')?.classList.remove('open');
  }

  /* ==========================================================================
     13. BOOTSTRAP
     ========================================================================== */
  let hasBooted = false;

  function init() {
    if (hasBooted || window.__marketedgeBooted) return;
    hasBooted = true;
    window.__marketedgeBooted = true;
    if (state.debug) document.body.classList.add('debug-mode');
    hydrateIcons(document);
    syncThemeIcon();
    applyWidgetLayout();
    initTooltips();
    bindAllEvents();
    renderPresetTabs();
    updateCompareBadge();
    renderWatchlist();
    renderPortfolioView();
    renderNotesView();
    handleHashRoute();
    loadAllData(false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
