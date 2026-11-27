const rtlToggle = document.getElementById('rtlToggle');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const siteHost = document.getElementById('siteHost');
const restrictedNotice = document.getElementById('restrictedNotice');
const animButtons = document.querySelectorAll('.anim-chip');
const shortcutBadge = document.getElementById('shortcutBadge');
const openOptionsBtn = document.getElementById('openOptionsBtn');
const changeShortcutBtn = document.getElementById('changeShortcutBtn');

let activeTabId = null;

function setUiState(enabled) {
  rtlToggle.checked = Boolean(enabled);
  if (enabled) {
    statusDot.classList.add('active');
    statusText.textContent = 'راست‌چین فعال است';
  } else {
    statusDot.classList.remove('active');
    statusText.textContent = 'غیرفعال';
  }
}

function setSelectedAnimation(animName) {
  animButtons.forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.anim === animName);
  });
}

function isRestrictedUrl(url) {
  if (!url) return false;
  return (
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('edge://') ||
    url.startsWith('about:') ||
    url.startsWith('view-source:') ||
    url.startsWith('https://chrome.google.com/webstore') ||
    url.startsWith('https://chromewebstore.google.com')
  );
}

async function ensureContentScript(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, { type: 'IRAN_RRTL_GET_STATUS' });
  } catch {
    await chrome.scripting.insertCSS({
      target: { tabId },
      files: ['content/content.css']
    });
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content/content.js']
    });
    await new Promise((resolve) => setTimeout(resolve, 40));
    return await chrome.tabs.sendMessage(tabId, { type: 'IRAN_RRTL_GET_STATUS' });
  }
}

async function initPopup() {
  const settings = await chrome.storage.sync.get(['animation', 'shortcut']);
  setSelectedAnimation(settings.animation || 'slide');
  if (settings.shortcut?.label) {
    shortcutBadge.textContent = settings.shortcut.label;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;

  activeTabId = tab.id;
  const tabUrl = tab.url || tab.pendingUrl || '';

  try {
    const parsedUrl = new URL(tabUrl);
    siteHost.textContent = parsedUrl.hostname || 'صفحه جاری';
  } catch {
    siteHost.textContent = 'صفحه جاری';
  }

  if (isRestrictedUrl(tabUrl)) {
    rtlToggle.disabled = true;
    restrictedNotice.classList.remove('hidden');
    setUiState(false);
    return;
  }

  restrictedNotice.classList.add('hidden');
  rtlToggle.disabled = false;

  try {
    const response = await ensureContentScript(activeTabId);
    setUiState(Boolean(response?.enabled));
  } catch {
    // Keep toggle enabled on normal pages so user can still trigger injection on click
    setUiState(false);
  }
}

rtlToggle.addEventListener('change', async () => {
  if (!activeTabId) return;
  const targetState = rtlToggle.checked;

  try {
    await ensureContentScript(activeTabId);
    const response = await chrome.tabs.sendMessage(activeTabId, {
      type: 'IRAN_RRTL_TOGGLE',
      enabled: targetState
    });
    setUiState(Boolean(response?.enabled));
  } catch {
    setUiState(false);
  }
});

animButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const selected = btn.dataset.anim;
    setSelectedAnimation(selected);
    await chrome.storage.sync.set({ animation: selected });
  });
});

function openOptions() {
  if (chrome.runtime.openOptionsPage) {
    chrome.runtime.openOptionsPage();
  } else {
    window.open(chrome.runtime.getURL('options/options.html'));
  }
}

openOptionsBtn.addEventListener('click', openOptions);
changeShortcutBtn.addEventListener('click', openOptions);

initPopup();
