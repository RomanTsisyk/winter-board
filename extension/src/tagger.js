(() => {
  const WB = globalThis.WB, SEL = WB.SEL;
  const isCss = c => typeof c === 'string' && !c.startsWith('@');
  const qsa = (root, sel) => { try { return [...root.querySelectorAll(sel)]; } catch { return []; } };
  const qs = (root, sel) => { try { return root.querySelector(sel); } catch { return null; } };
  const textLeaf = (root, re, skip) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const v = n.nodeValue;
      if (v.length > 32 || !re.test(v)) continue;
      const p = n.parentElement;
      if (p && !p.firstElementChild && re.test(p.textContent) && !(skip && skip(p))) return p;
    }
    return null;
  };
  const sigOf = el => {
    const tid = el.getAttribute('data-testid');
    if (tid) return `[data-testid="${CSS.escape(tid)}"]`;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(c => c && !c.startsWith('wb-')) : [];
    return cls.length ? el.tagName.toLowerCase() + cls.map(c => '.' + CSS.escape(c)).join('') : null;
  };
  const toggle = (el, name, on, val = '') => {
    if (on) { if (el.getAttribute(name) !== val) el.setAttribute(name, val); } else if (el.hasAttribute(name)) el.removeAttribute(name);
  };
  const hasTextOutsideCards = el => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const d = n.parentElement && n.parentElement.closest('[draggable="true"]');
      if (!d || d === el || d.contains(el)) return true;
    }
    return false;
  };

  const ST = {
    leafDraggable(root = document) {
      return qsa(root, '[draggable="true"]').filter(e => e.firstElementChild && !e.querySelector('[draggable="true"]') && !e.closest('nav, header, [role="banner"], [role="tablist"]'));
    },
    self(card) { return WB.paints(card) && WB.rounded(card) ? card : null; },
    paintedDescendant(card) {
      const w = card.offsetWidth || 1;
      let level = [card];
      for (let d = 0; d < 12 && level.length; d++) {
        const next = [];
        for (const el of level) for (const c of el.children) {
          if (WB.paints(c) && WB.rounded(c) && c.offsetWidth >= 0.8 * w) return c;
          next.push(c);
        }
        level = next;
      }
      return null;
    },
    cardItself(card) { return card; },
    daysText(card) { const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!/\d/.test(n.nodeValue)) continue; const p = n.parentElement; if (p && SEL.ageText.test(p.textContent || '')) return p; } return null; },
    numberLeafOutsideCards(col) {
      const re = /^\s*\d{1,4}\s*$/;
      for (const child of col.children) {
        if (child.matches('[draggable="true"]') || child.querySelector('[draggable="true"]')) continue;
        const e = textLeaf(child, re);
        if (e) return e;
      }
      return textLeaf(col, re, e => { const d = e.closest('[draggable="true"]'); return !!d && !d.contains(col); });
    },
    siblingsOfCard(card) {
      for (let a = card.parentElement, i = 0; a && a !== document.body && i < 14; a = a.parentElement, i++) {
        const p = a.parentElement;
        if (!p) break;
        const sig = sigOf(a);
        if (!sig) continue;
        const sibs = [...p.children].filter(c => { try { return c.matches(sig); } catch { return false; } });
        if (sibs.length < 2 || sibs.length > 30) continue;
        if (!hasTextOutsideCards(a)) continue;
        return sig;
      }
      return null;
    },
    pageHeading() {
      const hs = qsa(document, 'h1').filter(h => !h.closest('[role="banner"],[role="dialog"],nav') && (h.textContent || '').trim().length >= 2 && (h.textContent || '').trim().length <= 120);
      for (const h of hs) { const r = h.getBoundingClientRect(); if (r.width > 0 && r.top >= 0 && r.top < 340) return h; }
      return null;
    },
    topBanner() {
      for (const el of qsa(document, '[role="banner"], header')) {
        const r = el.getBoundingClientRect();
        if (r.top <= 2 && r.height >= 30 && r.height <= 100 && r.width > innerWidth * 0.6) return el;
      }
      return null;
    }
  };
  WB.strategies = ST;

  const pick = (cands, run) => {
    for (const c of cands) { const v = run(c); if (v) return { cand: c, value: v }; }
    return null;
  };

  const notHeader = e => !e.closest('[data-testid*="column-header"]');
  const outer = list => {
    const holds = new Map(list.map(e => [e, 0]));
    const above = new Map(list.map(e => {
      const a = [];
      for (let p = e.parentElement; p; p = p.parentElement) if (holds.has(p)) { a.push(p); holds.set(p, holds.get(p) + 1); }
      return [e, a];
    }));
    return list.filter(e => holds.get(e) <= 1 && !above.get(e).some(p => holds.get(p) <= 1));
  };
  WB.shape = card => {
    const rows = [];
    const walk = (el, depth) => {
      if (rows.length >= 30 || depth > 8) return;
      const s = getComputedStyle(el), id = (el.getAttribute('data-testid') || '').replace(/[A-Z][A-Z0-9]+-\d+/g, 'KEY');
      rows.push([depth, el.tagName, id, el.getAttribute('draggable') === 'true' ? 'DRAG' : '', el.getAttributeNames().filter(n => n.startsWith('data-wb')).join(','), el.offsetWidth + 'x' + el.offsetHeight, s.backgroundColor, s.borderTopLeftRadius, s.overflow].join(' | '));
      for (const c of el.children) walk(c, depth + 1);
    };
    walk(card, 0);
    return rows.join('\n');
  };

  WB.resolve = () => {
    const R = { ok: false };
    const cardPick = pick(SEL.card, c => {
      const list = c === '@leafDraggable' ? ST.leafDraggable() : isCss(c) ? qsa(document, c) : null;
      const real = list && outer(list.filter(notHeader));
      return real && real.length ? real : null;
    });
    if (!cardPick) return R;
    R.cardCand = cardPick.cand;
    R.findCards = root => outer((R.cardCand === '@leafDraggable' ? ST.leafDraggable(root) : qsa(root, R.cardCand)).filter(notHeader));
    R.cards = cardPick.value;
    const first = R.cards[0];

    const colPick = pick(SEL.column, c => {
      if (c === '@siblingsOfCard') return ST.siblingsOfCard(first);
      if (!isCss(c)) return null;
      const list = qsa(document, c);
      return list.length >= 2 && list.some(x => x.contains(first)) ? c : null;
    });
    R.colSig = colPick ? colPick.value : null;
    R.findColumns = () => R.colSig ? qsa(document, R.colSig) : [];

    const cols = R.findColumns();
    let root = cols.length ? cols[0].parentElement : first.parentElement;
    for (let i = 0; root && i < 10 && !cols.every(c => root.contains(c)); i++) root = root.parentElement;
    R.root = root || document.body;

    const surfaceFor = (c, card) => c === '@self' ? ST.self(card) : c === '@paintedDescendant' ? ST.paintedDescendant(card)
      : c === '@cardItself' ? ST.cardItself(card) : isCss(c) ? (card.matches(c) ? card : qs(card, c)) : null;
    const surfPick = pick(SEL.cardSurface, c => {
      for (const card of R.cards.slice(0, 20)) { const el = surfaceFor(c, card); if (el) return { card, el }; }
      return null;
    });
    R.sample = surfPick ? surfPick.value.card : first;
    if (surfPick) {
      R.surfaceCand = surfPick.cand;
      R.surfaceSig = surfPick.value.el === surfPick.value.card ? ':scope' : sigOf(surfPick.value.el);
    }
    R.surfaceOf = card => {
      if (!R.surfaceCand) return null;
      if (R.surfaceSig === ':scope') return card;
      if (isCss(R.surfaceCand)) return card.matches(R.surfaceCand) ? card : qs(card, R.surfaceCand);
      return (R.surfaceSig && qs(card, R.surfaceSig)) || ST.paintedDescendant(card);
    };
    R.ageOf = card => {
      if (R.ageSig) { const e = qs(card, R.ageSig); if (e && SEL.ageText.test(e.textContent || '')) return e; }
      const p = pick(SEL.cardAge, c => c === '@daysText' ? ST.daysText(card) : isCss(c) ? qs(card, c) : null);
      if (p && p.cand === '@daysText' && R.ageSig === undefined) R.ageSig = sigOf(p.value);
      return p ? p.value : null;
    };
    R.ageCard = R.cards.find(c => R.ageOf(c)) || null;
    R.countOf = col => {
      let e = R.countSig ? qs(col, R.countSig) : null;
      if (e && (!/^\s*\d{1,4}\s*$/.test(e.textContent || '') || e.closest('[draggable="true"]'))) e = null;
      if (!e) {
        const p = pick(SEL.columnCount, c => c === '@numberLeafOutsideCards' ? ST.numberLeafOutsideCards(col) : isCss(c) ? qs(col, c) : null);
        e = p ? p.value : null;
        if (p && p.cand === '@numberLeafOutsideCards' && R.countSig === undefined) R.countSig = sigOf(p.value);
      }
      const m = e && /(\d+)/.exec(e.textContent || '');
      return m ? +m[1] : null;
    };
    R.findTitle = () => { const p = pick(SEL.title, c => c === '@pageHeading' ? ST.pageHeading() : isCss(c) ? qs(document, c) : null); return p ? p.value : null; };
    R.findNav = () => { const p = pick(SEL.topNav, c => c === '@topBanner' ? ST.topBanner() : isCss(c) ? qs(document, c) : null); return p ? p.value : null; };
    R.ok = true;
    return R;
  };

  WB.tierOf = (days, th) => days == null ? 0 : days >= th[2] ? 3 : days >= th[1] ? 2 : days >= th[0] ? 1 : 0;

  WB.tagCard = (card, R, idx, th, probes) => {
    const surface = R.surfaceOf(card);
    if (!surface) return false;
    toggle(card, 'data-wb-card', true);
    toggle(surface, 'data-wb-surface', true);
    if (!surface.hasAttribute('data-wb-v')) surface.setAttribute('data-wb-v', String(idx % 3));
    if (probes.surfaceStatic) toggle(surface, 'data-wb-rel', true);
    if (probes.cardStatic && card !== surface) toggle(card, 'data-wb-rel', true);
    const age = R.ageOf(card);
    let days = null;
    if (age) {
      toggle(age, 'data-wb-age', true);
      const m = /(\d+)/.exec(age.textContent || '');
      days = m ? +m[1] : null;
    }
    const t = String(WB.tierOf(days, th));
    toggle(surface, 'data-wb-tier', true, t);
    toggle(card, 'data-wb-tier', true, t);
    return true;
  };

  WB.tagColumns = (R, cfg, probes, measure) => {
    const cols = R.findColumns();
    const heights = measure ? cols.map(c => c.offsetHeight) : null;
    cols.forEach((col, i) => {
      toggle(col, 'data-wb-col', true);
      if (probes.colStatic) toggle(col, 'data-wb-rel', true);
      let nx = col.nextElementSibling;
      while (nx && !(() => { try { return nx.matches(R.colSig); } catch { return false; } })()) nx = nx.nextElementSibling;
      const last = !nx;
      toggle(col, 'data-wb-last', last);
      const inDom = R.findCards(col).length;
      const count = R.countOf(col);
      const n = count != null ? count : inDom;
      toggle(col, 'data-wb-empty', inDom === 0 && n === 0);
      if (last) toggle(col, 'data-wb-done', true, String(Math.max(0, Math.min(n, cfg.treeMax))));
      if (heights) toggle(col, 'data-wb-tall', heights[i] >= cfg.tallColumnPx);
    });
    return cols.length;
  };

  WB.markClear = R => {
    const cols = R.findColumns();
    if (!cols.length) return 0;
    let n = 0;
    const mark = el => { if (!el.hasAttribute('data-wb-clear') && WB.paints(el)) { el.setAttribute('data-wb-clear', ''); n++; } };
    for (const col of cols) {
      const card = R.findCards(col)[0];
      if (card) for (let p = card.parentElement; p && p !== col; p = p.parentElement) if (!p.hasAttribute('data-wb-surface') && !p.hasAttribute('data-wb-card')) mark(p);
    }
    for (let p = cols[0].parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) mark(p);
    return n;
  };

  WB.tagSingle = (el, name, probesStatic) => {
    if (!el) return;
    toggle(el, name, true);
    if (probesStatic) toggle(el, 'data-wb-rel', true);
  };
})();
