importScripts('config.js');
const DEFAULTS = globalThis.WB.CONFIG.defaults;

async function getSettings() {
  const { wb } = await chrome.storage.local.get('wb');
  return { ...DEFAULTS, ...(wb || {}), features: { ...DEFAULTS.features, ...((wb && wb.features) || {}) } };
}

async function updateBadge() {
  const s = await getSettings();
  await chrome.action.setBadgeBackgroundColor({ color: '#626F86' });
  await chrome.action.setBadgeText({ text: s.enabled ? '' : 'off' });
}

chrome.runtime.onInstalled.addListener(async () => {
  const { wb } = await chrome.storage.local.get('wb');
  if (!wb) await chrome.storage.local.set({ wb: DEFAULTS });
  await updateBadge();
});
chrome.runtime.onStartup.addListener(updateBadge);

chrome.commands.onCommand.addListener(async command => {
  if (command !== 'toggle-winter') return;
  const s = await getSettings();
  await chrome.storage.local.set({ wb: { ...s, enabled: !s.enabled } });
});

chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.wb) updateBadge(); });
