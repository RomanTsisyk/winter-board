(async () => {
  const D = globalThis.WB.CONFIG.defaults;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const load = async () => {
    const { wb } = await chrome.storage.local.get('wb');
    return { ...D, ...(wb || {}), features: { ...D.features, ...((wb && wb.features) || {}) }, thresholds: (wb && wb.thresholds) || D.thresholds.slice() };
  };
  let s = await load();
  const save = async () => { await chrome.storage.local.set({ wb: s }); render(); };

  function render() {
    $('#enabled').checked = !!s.enabled;
    document.body.classList.toggle('off', !s.enabled);
    $$('[data-f]').forEach(i => { i.checked = !!s.features[i.dataset.f]; });
    $$('[data-t]').forEach(i => { i.value = s.thresholds[+i.dataset.t]; });
    $('#until').value = s.until || '';
    const end = s.until ? new Date(s.until + 'T23:59:59') : null;
    const expired = end && !isNaN(end) && Date.now() > end.getTime();
    $('#state').textContent = !s.enabled ? 'Off.' : expired ? 'Turned off by date: ' + s.until : 'On for Jira board pages.';
  }

  $('#enabled').addEventListener('change', e => { s.enabled = e.target.checked; save(); });
  $$('[data-f]').forEach(i => i.addEventListener('change', () => { s.features = { ...s.features, [i.dataset.f]: i.checked }; save(); }));
  $$('[data-t]').forEach(i => i.addEventListener('change', () => {
    const t = s.thresholds.slice(); const v = Math.max(1, Math.min(999, parseInt(i.value, 10) || D.thresholds[+i.dataset.t]));
    t[+i.dataset.t] = v; t.sort((a, b) => a - b); s.thresholds = t; save();
  }));
  $('#until').addEventListener('change', e => { s.until = e.target.value || ''; save(); });
  render();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const st = tab && await chrome.tabs.sendMessage(tab.id, { type: 'wb-status' });
    if (!st) throw new Error('no status');
    const lines = [
      `Board page: ${st.boardUrl ? 'yes' : 'no'} · cards: ${st.cards} · columns: ${st.columns}`,
      `Theme: ${st.theme || '—'} · font: ${st.font}`,
      ...Object.entries(st.features).map(([k, v]) => `${k}: ${v}`),
      `Scans: ${st.scan.count} · avg ${st.scan.avgMs} ms · max ${st.scan.maxMs} ms`
    ];
    $('#status').textContent = lines.join('\n');
  } catch {
    $('#status').textContent = 'This tab is not a Jira page on atlassian.net, or it has not been reloaded since the extension was installed.';
  }
})();
