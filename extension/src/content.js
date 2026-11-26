(() => {
  const WB = globalThis.WB, CFG = WB.CONFIG, html = document.documentElement;
  if (WB.started) return;
  WB.started = true;

  const FEATURES = ['village', 'hem', 'ice', 'title', 'snowman', 'tree', 'garland'];
  const HTML_ATTRS = ['data-wb', 'data-wb-theme', 'data-wb-motion', 'data-wb-top', 'data-wb-bottom', 'data-wb-lanecap',
    'data-wb-colafter', 'data-wb-title-snow', 'data-wb-navafter', 'data-wb-agebefore', 'data-wb-font', 'data-wb-stats',
    ...FEATURES.map(f => 'data-wb-f-' + f)];
  const st = WB.state = {
    settings: null, dev: {}, active: false, R: null, probes: {}, observer: null, timers: [], broken: new Set(),
    dirty: new Set(), queued: false, lastScan: 0, path: '', features: {}, reasons: {}, font: 'none',
    stats: { scans: 0, total: 0, max: 0, last: 0 }, searchStart: 0, statsAt: 0
  };

  const setHtml = (name, val) => {
    if (val == null) html.removeAttribute(name);
    else if (html.getAttribute(name) !== val) html.setAttribute(name, val);
  };
  const isBoardUrl = () => WB.SEL.boardUrl.test(location.pathname + location.search);
  const wanted = () => !!(st.settings && st.settings.enabled && !WB.isExpired(st.settings) && isBoardUrl());

  function clearHtml() {
    HTML_ATTRS.forEach(a => html.removeAttribute(a));
    html.style.removeProperty('--wb-pb');
    html.style.removeProperty('--wb-title-pt');
  }

  function stop() {
    st.active = false;
    if (st.observer) st.observer.disconnect();
    st.observer = null;
    st.timers.forEach(t => clearInterval(t));
    st.timers = [];
    st.R = null;
    clearHtml();
  }

  function start() {
    stop();
    st.active = true;
    st.broken.clear();
    st.path = location.pathname;
    st.searchStart = Date.now();
    trySetup();
  }

  function trySetup() {
    if (!st.active) return;
    const R = WB.safe('setup', () => WB.resolve());
    if (!R || !R.ok) {
      const waited = Date.now() - st.searchStart;
      if (waited > CFG.boardWaitMs) WB.log('no board cards found: the extension changes nothing on this page');
      setTimeout(trySetup, waited > CFG.boardWaitMs ? 3000 : 400);
      return;
    }
    st.R = R;
    setup();
  }

  function probe(R) {
    const p = {};
    const card = R.sample || R.cards[0], surf = R.surfaceOf(card);
    if (!surf || R.surfaceCand === '@cardItself') WB.log('card shape:\n' + WB.shape(card));
    p.surface = !!surf;
    if (surf) {
      p.sBefore = WB.pseudoFree(surf, '::before');
      p.sAfter = WB.pseudoFree(surf, '::after');
      p.surfaceStatic = getComputedStyle(surf).position === 'static';
      p.pb = getComputedStyle(surf).paddingBottom;
    }
    p.split = surf && surf !== card;
    p.cBefore = WB.pseudoFree(card, '::before');
    p.cAfter = WB.pseudoFree(card, '::after');
    p.cardStatic = getComputedStyle(card).position === 'static';
    const age = R.ageCard && R.ageOf(R.ageCard);
    p.age = !!age;
    p.ageBefore = !!age && WB.pseudoFree(age, '::before');
    const col = R.findColumns()[0];
    p.columns = !!col;
    if (col) {
      p.colBefore = WB.pseudoFree(col, '::before');
      p.colAfter = WB.pseudoFree(col, '::after');
      p.colStatic = getComputedStyle(col).position === 'static';
    }
    const title = R.findTitle();
    p.title = !!title;
    if (title) {
      p.titleBefore = WB.pseudoFree(title, '::before');
      p.titleStatic = getComputedStyle(title).position === 'static';
      p.titlePt = getComputedStyle(title).paddingTop;
    }
    const nav = R.findNav();
    p.nav = !!nav;
    if (nav) {
      p.navAfter = WB.pseudoFree(nav, '::after');
      p.navStatic = getComputedStyle(nav).position === 'static';
    }
    p.top = p.sBefore ? 's-before' : (p.split && p.cBefore ? 'c-before' : null);
    p.bottom = p.sAfter ? 's-after' : (p.split && p.cAfter ? 'c-after' : null);
    return p;
  }

  function setup() {
    const R = st.R;
    clearHtml();
    const p = WB.safe('probe', () => probe(R));
    if (!p) return;
    st.probes = p;
    if (p.pb) html.style.setProperty('--wb-pb', p.pb);
    if (p.titlePt) html.style.setProperty('--wb-title-pt', p.titlePt);
    setHtml('data-wb-top', p.top);
    setHtml('data-wb-bottom', p.bottom);
    setHtml('data-wb-lanecap', p.colBefore ? 'on' : null);
    setHtml('data-wb-colafter', p.colAfter ? 'on' : null);
    setHtml('data-wb-title-snow', p.titleBefore ? 'on' : null);
    setHtml('data-wb-navafter', p.navAfter ? 'on' : null);
    setHtml('data-wb-agebefore', p.ageBefore ? 'on' : null);
    WB.safe('village', () => WB.markClear(R));
    tagSingles();
    scanNow(true, true);
    WB.log('card shape:\n' + WB.shape(R.sample));
    applyTheme();
    applyFeatures();
    loadFont();
    st.observer = new MutationObserver(onMutations);
    st.observer.observe(R.root, { childList: true, subtree: true, characterData: true });
    st.timers.push(setInterval(slowTick, 3000));
    st.timers.push(setInterval(() => scanNow(true, false), CFG.ageRescanMs));
  }

  function tagSingles() {
    const R = st.R;
    WB.safe('title', () => {
      const t = R.findTitle();
      if (!t) return;
      WB.tagSingle(t, 'data-wb-title', st.probes.titleStatic);
      const txt = (t.textContent || '').trim();
      if (txt.length && txt.length <= 120 && t.getAttribute('data-wb-text') !== txt) t.setAttribute('data-wb-text', txt);
    });
    WB.safe('garland', () => WB.tagSingle(R.findNav(), 'data-wb-nav', st.probes.navStatic));
  }

  function applyFeatures() {
    const s = st.settings, p = st.probes, R = st.R;
    const need = {
      village: [[p.columns, 'columns']],
      hem: [[p.surface, 'card'], [p.bottom, 'free card ::after']],
      ice: [[p.surface, 'card'], [p.age, 'card age'], [p.bottom || p.top, 'free card ::before/::after']],
      title: [[p.title, 'heading']],
      snowman: [[p.columns, 'columns'], [p.colAfter, 'free column ::after']],
      tree: [[p.columns, 'columns'], [p.colAfter, 'free column ::after']],
      garland: [[p.nav, 'top bar'], [p.navAfter, 'free top bar ::after']]
    };
    let any = false;
    for (const f of FEATURES) {
      let reason = null;
      if (!s.features[f]) reason = 'off';
      else if (st.broken.has(f)) reason = 'error';
      else for (const [ok, what] of need[f]) if (!ok) { reason = 'missing: ' + what; break; }
      st.features[f] = !reason;
      st.reasons[f] = reason || 'working';
      if (reason && reason.startsWith('missing')) WB.log(`effect "${f}" disabled: ${reason}`);
      setHtml('data-wb-f-' + f, reason ? null : 'on');
      any = any || !reason;
    }
    setHtml('data-wb-motion', s.features.motion ? 'on' : 'off');
    setHtml('data-wb', any && R ? 'on' : null);
  }

  function applyTheme() { if (st.active) setHtml('data-wb-theme', WB.theme()); }

  function onMutations(records) {
    for (const r of records) {
      const t = r.type === 'characterData' ? r.target.parentElement : r.target;
      const card = t && t.closest && t.closest('[data-wb-card]');
      if (card) st.dirty.add(card);
    }
    schedule();
  }

  function schedule() {
    if (st.queued || !st.active) return;
    st.queued = true;
    const wait = Math.max(0, CFG.scanMinIntervalMs - (performance.now() - st.lastScan));
    setTimeout(() => requestAnimationFrame(() => { st.queued = false; scanNow(false, false); }), wait);
  }

  function scanNow(full, measure) {
    if (!st.active || !st.R) return;
    const R = st.R;
    if (!R.root.isConnected) { st.R = null; if (st.observer) st.observer.disconnect(); st.timers.forEach(clearInterval); st.timers = []; trySetup(); return; }
    const t0 = performance.now();
    let more = false;
    WB.safe('scan', () => {
      const th = st.settings.thresholds;
      const cards = R.findCards(R.root);
      if (full) cards.forEach(c => st.dirty.add(c));
      let i = 0;
      for (const card of cards) {
        if (!card.hasAttribute('data-wb-card') || st.dirty.has(card)) {
          if (performance.now() - t0 > CFG.scanBudgetMs) { more = true; break; }
          WB.tagCard(card, R, i, th, st.probes);
          st.dirty.delete(card);
        }
        i++;
      }
      if (!more) st.dirty.clear();
      WB.tagColumns(R, CFG, st.probes, measure);
    });
    if (more) schedule();
    const dt = performance.now() - t0;
    const S = st.stats;
    S.scans++; S.total += dt; S.max = Math.max(S.max, dt); S.last = dt;
    st.lastScan = performance.now();
    if (st.dev.debug && performance.now() - st.statsAt > 500) {
      st.statsAt = performance.now();
      setHtml('data-wb-stats', `scans=${S.scans};avg=${(S.total / S.scans).toFixed(2)};max=${S.max.toFixed(2)};last=${S.last.toFixed(2)}`);
    }
  }

  function slowTick() {
    if (!st.active || !st.R) return;
    WB.safe('village', () => { if (st.features.village) WB.markClear(st.R); });
    tagSingles();
    scanNow(false, true);
  }

  function loadFont() {
    const file = st.dev.fontFile || CFG.titleFontFile;
    if (!file) { setHtml('data-wb-font', 'none'); return; }
    if (st.font === 'loaded') { setHtml('data-wb-font', 'loaded'); return; }
    try {
      const face = new FontFace('WB Title', `url("${WB.url('fonts/' + encodeURIComponent(file))}")`, { weight: '100 900' });
      face.load().then(f => { document.fonts.add(f); st.font = 'loaded'; setHtml('data-wb-font', 'loaded'); })
        .catch(() => { st.font = 'error'; setHtml('data-wb-font', 'error'); WB.log('heading font failed to load: ' + file); });
    } catch { setHtml('data-wb-font', 'error'); }
  }

  function routeCheck() {
    const w = wanted();
    if (w && (!st.active || st.path !== location.pathname)) start();
    else if (!w && st.active) stop();
  }

  function status() {
    const R = st.R;
    return {
      boardUrl: isBoardUrl(), active: st.active, found: !!R, theme: html.getAttribute('data-wb-theme'),
      features: { ...st.reasons }, font: st.font === 'loaded' ? 'loaded' : (st.dev.fontFile || CFG.titleFontFile ? st.font : 'none'),
      cards: R ? R.findCards(R.root).length : 0, columns: R ? R.findColumns().length : 0,
      scan: { count: st.stats.scans, avgMs: st.stats.scans ? +(st.stats.total / st.stats.scans).toFixed(2) : 0, maxMs: +st.stats.max.toFixed(2) },
      expired: st.settings ? WB.isExpired(st.settings) : false
    };
  }

  async function init() {
    const got = await WB.loadSettings();
    st.settings = got.settings; st.dev = got.dev;
    chrome.storage.onChanged.addListener(async (changes, area) => {
      if (area !== 'local' || (!changes.wb && !changes.wbDev)) return;
      const prev = st.settings;
      const next = await WB.loadSettings();
      st.settings = next.settings; st.dev = next.dev;
      if (!wanted()) { if (st.active) stop(); return; }
      if (!st.active) { start(); return; }
      if (st.R) {
        applyFeatures();
        if (String(prev.thresholds) !== String(st.settings.thresholds)) scanNow(true, false);
        if (changes.wbDev) loadFont();
      }
    });
    chrome.runtime.onMessage.addListener((msg, _sender, send) => { if (msg && msg.type === 'wb-status') send(status()); });
    new MutationObserver(applyTheme).observe(html, { attributes: true, attributeFilter: ['data-color-mode'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
    addEventListener('popstate', routeCheck);
    setInterval(routeCheck, CFG.routePollMs);
    routeCheck();
  }

  init().catch(e => WB.log('start failed: ' + (e && e.message)));
})();
