(() => {
  const N = s => {
    const v = String(s).replace(/\d+/g, '#').split(/([._:\/-])/)
      .map(p => (/[A-Z]/.test(p) || /[^\x20-\x7e]/.test(p)) ? '*' : p).join('');
    return v.length <= 120 ? v : '(skipped)';
  };
  const T = el => (el && el.getAttribute && el.getAttribute('data-testid') !== null) ? N(el.getAttribute('data-testid')) : null;
  const S = el => getComputedStyle(el);
  const paints = el => { const s = S(el); return s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none'; };
  const pseudo = el => ({ before: !['none', 'normal'].includes(getComputedStyle(el, '::before').content), after: !['none', 'normal'].includes(getComputedStyle(el, '::after').content) });
  const desc = el => el && { tag: el.tagName, testid: T(el), attrs: el.getAttributeNames().map(N), position: S(el).position,
    overflow: S(el).overflow, marginBottom: S(el).marginBottom, paddingBottom: S(el).paddingBottom,
    paintsBg: paints(el), rounded: S(el).borderTopLeftRadius !== '0px', pseudo: pseudo(el) };
  const chain = (el, n) => { const a = []; for (let p = el && el.parentElement, i = 0; p && i < n; p = p.parentElement, i++) a.push(desc(p)); return a; };
  const leaves = (el, re) => [...el.querySelectorAll('*')].filter(e => !e.children.length && re.test(e.textContent));
  const root = document.documentElement, out = { version: 2 };
  out.htmlAttrs = root.getAttributeNames().map(N);
  out.colorMode = root.getAttribute('data-color-mode');
  out.prefersDark = matchMedia('(prefers-color-scheme: dark)').matches;
  out.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  out.htmlHasStyleAttr = root.hasAttribute('style');
  out.htmlPaintsBg = paints(root);
  out.bodyPaintsBg = paints(document.body);
  out.docScrolls = document.scrollingElement.scrollHeight > innerHeight + 5;
  const css = S(root);
  out.tokens = {};
  ['--ds-surface', '--ds-surface-sunken', '--ds-surface-raised', '--ds-text', '--ds-text-subtle',
   '--ds-background-neutral', '--ds-border'].forEach(t => { out.tokens[t] = css.getPropertyValue(t).trim() !== ''; });
  const hist = {};
  document.querySelectorAll('[data-testid]').forEach(el => {
    const v = T(el);
    if (/board|column|card|swimlane|avatar|day|header|title|breadcrumb|nav/i.test(v)) hist[v] = (hist[v] || 0) + 1;
  });
  out.testids = Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 60);
  const drags = [...document.querySelectorAll('[draggable="true"]')];
  out.draggable = drags.length;
  out.rbdAttrs = !!document.querySelector('[data-rbd-draggable-id],[data-rfd-draggable-id]');
  const card = drags.find(d => !d.querySelector('[draggable="true"]') && d.querySelector('img,svg,[role="img"]')) || drags[0];
  if (card) {
    out.card = desc(card);
    out.card.inner = [...new Set([...card.querySelectorAll('[data-testid]')].map(T))].slice(0, 40);
    out.card.surfaces = [card, ...card.querySelectorAll('*')].filter(e => paints(e) && S(e).borderTopLeftRadius !== '0px').slice(0, 3).map(desc);
    out.card.numberLeaves = leaves(card, /\d/).slice(0, 8).map(e => ({
      kind: /^\s*\d+\s*\D{1,4}\s*$/.test(e.textContent) && /^\s*\d+\s*d\s*$/i.test(e.textContent) ? 'Nd' : /^\s*\d+\s*$/.test(e.textContent) ? 'N' : 'other',
      tag: e.tagName, testid: T(e), attrs: e.getAttributeNames().map(N), inside: T(e.parentElement && e.parentElement.closest('[data-testid]')) }));
    out.cardChain = chain(card, 10);
  }
  const col = card && card.parentElement && card.parentElement.closest('[data-testid*="column" i]');
  if (col) {
    const raw = col.getAttribute('data-testid');
    const same = [...document.querySelectorAll('[data-testid]')].filter(e => e.getAttribute('data-testid') === raw);
    out.column = desc(col);
    out.columnChain = chain(col, 8);
    out.columns = same.map(c => ({ cardsInDom: c.querySelectorAll('[draggable="true"]').length,
      countLeaves: leaves(c, /^\s*\d+\s*$/).filter(e => !e.closest('[draggable="true"]')).slice(0, 2)
        .map(e => ({ tag: e.tagName, testid: T(e), inside: T(e.parentElement && e.parentElement.closest('[data-testid]')) })) }));
  }
  const h1 = document.querySelector('h1');
  out.h1 = h1 && { ...desc(h1), font: S(h1).fontFamily.split(',')[0].trim(), size: S(h1).fontSize,
    children: h1.childElementCount, textOverflow: S(h1).textOverflow, chain: chain(h1, 3) };
  const nav = document.querySelector('[role="banner"]') || document.querySelector('header');
  out.nav = nav && { ...desc(nav), height: Math.round(nav.getBoundingClientRect().height), chain: chain(nav, 2) };
  out.iframes = document.querySelectorAll('iframe').length;
  out.openShadowRoots = [...document.querySelectorAll('*')].filter(e => e.shadowRoot).length;
  out.styleTags = document.querySelectorAll('style').length;
  out.styleTagsWithNonce = document.querySelectorAll('style[nonce]').length;
  console.log(JSON.stringify(out, null, 2));
})();
