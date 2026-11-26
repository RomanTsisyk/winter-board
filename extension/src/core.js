(() => {
  const WB = (globalThis.WB = globalThis.WB || {});
  const said = new Set();

  WB.log = msg => {
    if (said.has(msg)) return;
    said.add(msg);
    console.info('[winter-board] ' + msg);
  };

  WB.url = path => chrome.runtime.getURL(path);

  WB.merge = (base, over) => {
    const out = Array.isArray(base) ? base.slice() : { ...base };
    if (!over || typeof over !== 'object') return out;
    for (const k of Object.keys(over)) {
      const b = base ? base[k] : undefined, o = over[k];
      out[k] = b && typeof b === 'object' && !Array.isArray(b) && o && typeof o === 'object' && !Array.isArray(o) ? WB.merge(b, o) : o;
    }
    return out;
  };

  WB.loadSettings = async () => {
    const got = await chrome.storage.local.get(['wb', 'wbDev']);
    return { settings: WB.merge(WB.CONFIG.defaults, got.wb || {}), dev: got.wbDev || {} };
  };

  WB.isExpired = s => {
    if (!s.until) return false;
    const end = new Date(s.until + 'T23:59:59');
    return !Number.isNaN(end.getTime()) && Date.now() > end.getTime();
  };

  WB.paints = el => {
    const s = getComputedStyle(el);
    const c = s.backgroundColor;
    return (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') || s.backgroundImage !== 'none';
  };

  WB.rounded = el => {
    const r = getComputedStyle(el).borderTopLeftRadius;
    return r && r !== '0px';
  };

  WB.pseudoFree = (el, which) => {
    const c = getComputedStyle(el, which).content;
    return c === 'none' || c === 'normal' || c === '';
  };

  WB.theme = () => {
    const m = document.documentElement.getAttribute('data-color-mode');
    if (m === 'dark' || m === 'light') return m;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  };

  WB.safe = (feature, fn) => {
    try { return fn(); } catch (e) {
      if (WB.state) WB.state.broken.add(feature);
      WB.log(`error in "${feature}", effect disabled: ${e && e.message}`);
      return undefined;
    }
  };
})();
