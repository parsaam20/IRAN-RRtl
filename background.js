const DEFAULT_SETTINGS = {
  shortcut: {
    code: 'KeyR',
    key: 'R',
    altKey: true,
    ctrlKey: false,
    shiftKey: false,
    metaKey: false,
    label: 'Alt + R'
  },
  animation: 'slide',
  rememberPerSite: true,
  enabledSites: {}
};

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get(Object.keys(DEFAULT_SETTINGS));
  const toSet = {};

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    if (existing[key] === undefined) {
      toSet[key] = value;
    }
  }

  if (Object.keys(toSet).length > 0) {
    await chrome.storage.sync.set(toSet);
  }
});

function updateBadge(tabId, isEnabled) {
  if (!tabId) return;

  if (isEnabled) {
    chrome.action.setBadgeText({ tabId, text: 'RTL' });
    chrome.action.setBadgeBackgroundColor({ tabId, color: '#2563EB' });
  } else {
    chrome.action.setBadgeText({ tabId, text: '' });
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'IRAN_RRTL_STATE_CHANGED') {
    const tabId = message.tabId ?? sender.tab?.id;
    updateBadge(tabId, Boolean(message.enabled));
    sendResponse({ ok: true });
  }
});
