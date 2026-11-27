const DEFAULT_SHORTCUT = {
  code: 'KeyR',
  key: 'R',
  altKey: true,
  ctrlKey: false,
  shiftKey: false,
  metaKey: false,
  label: 'Alt + R'
};

const MODIFIER_CODES = new Set([
  'AltLeft', 'AltRight',
  'ControlLeft', 'ControlRight',
  'ShiftLeft', 'ShiftRight',
  'MetaLeft', 'MetaRight'
]);

const shortcutDisplay = document.getElementById('shortcutDisplay');
const recordBtn = document.getElementById('recordBtn');
const resetShortcutBtn = document.getElementById('resetShortcutBtn');
const saveToast = document.getElementById('saveToast');
const animRadios = document.querySelectorAll('input[name="animation"]');
const previewToggleBtn = document.getElementById('previewToggleBtn');
const previewText = document.getElementById('previewText');
const rememberPerSiteToggle = document.getElementById('rememberPerSiteToggle');
const savedSitesCount = document.getElementById('savedSitesCount');
const clearSitesBtn = document.getElementById('clearSitesBtn');

let isRecording = false;
let currentAnimation = 'slide';
let previewIsRtl = false;
let toastTimer = null;

function showSavedToast() {
  saveToast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    saveToast.classList.add('hidden');
  }, 1800);
}

function formatKeyName(code, key) {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('F') && /^F\d+$/.test(code)) return code;
  if (code === 'Space') return 'Space';
  return key && key.length === 1 ? key.toUpperCase() : code;
}

function buildShortcutLabel(event) {
  const parts = [];
  if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Meta');
  parts.push(formatKeyName(event.code, event.key));
  return parts.join(' + ');
}

function stopRecording() {
  isRecording = false;
  shortcutDisplay.classList.remove('recording');
  recordBtn.textContent = 'تغییر میانبر';
}

function startRecording() {
  isRecording = true;
  shortcutDisplay.classList.add('recording');
  shortcutDisplay.textContent = 'کلید ترکیبی را فشار دهید...';
  recordBtn.textContent = 'در انتظار کلید...';
}

recordBtn.addEventListener('click', () => {
  if (isRecording) {
    stopRecording();
    chrome.storage.sync.get(['shortcut'], (data) => {
      shortcutDisplay.textContent = data.shortcut?.label || DEFAULT_SHORTCUT.label;
    });
  } else {
    startRecording();
  }
});

document.addEventListener('keydown', async (event) => {
  if (!isRecording) return;

  event.preventDefault();
  event.stopPropagation();

  if (event.code === 'Escape') {
    stopRecording();
    const data = await chrome.storage.sync.get(['shortcut']);
    shortcutDisplay.textContent = data.shortcut?.label || DEFAULT_SHORTCUT.label;
    return;
  }

  if (MODIFIER_CODES.has(event.code)) {
    return;
  }

  const hasModifier = event.ctrlKey || event.altKey || event.shiftKey || event.metaKey;
  const isFunctionKey = /^F\d+$/.test(event.code);

  if (!hasModifier && !isFunctionKey) {
    shortcutDisplay.textContent = 'حداقل یک کلید ترکیبی (Ctrl/Alt/Shift) اضافه کنید';
    return;
  }

  const newShortcut = {
    code: event.code,
    key: formatKeyName(event.code, event.key),
    altKey: Boolean(event.altKey),
    ctrlKey: Boolean(event.ctrlKey),
    shiftKey: Boolean(event.shiftKey),
    metaKey: Boolean(event.metaKey),
    label: buildShortcutLabel(event)
  };

  await chrome.storage.sync.set({ shortcut: newShortcut });
  shortcutDisplay.textContent = newShortcut.label;
  stopRecording();
  showSavedToast();
});

resetShortcutBtn.addEventListener('click', async () => {
  stopRecording();
  await chrome.storage.sync.set({ shortcut: DEFAULT_SHORTCUT });
  shortcutDisplay.textContent = DEFAULT_SHORTCUT.label;
  showSavedToast();
});

animRadios.forEach((radio) => {
  radio.addEventListener('change', async () => {
    currentAnimation = radio.value;
    await chrome.storage.sync.set({ animation: currentAnimation });
    showSavedToast();
    triggerPreview();
  });
});

function triggerPreview() {
  previewIsRtl = !previewIsRtl;
  previewText.classList.remove(
    'is-rtl',
    'is-ltr',
    'anim-fade',
    'anim-slide-rtl',
    'anim-slide-ltr',
    'anim-blur',
    'anim-scale'
  );

  void previewText.offsetWidth;

  previewText.classList.add(previewIsRtl ? 'is-rtl' : 'is-ltr');

  if (currentAnimation === 'fade') {
    previewText.classList.add('anim-fade');
  } else if (currentAnimation === 'slide') {
    previewText.classList.add(previewIsRtl ? 'anim-slide-rtl' : 'anim-slide-ltr');
  } else if (currentAnimation === 'blur') {
    previewText.classList.add('anim-blur');
  } else if (currentAnimation === 'scale') {
    previewText.classList.add('anim-scale');
  }
}

previewToggleBtn.addEventListener('click', triggerPreview);

rememberPerSiteToggle.addEventListener('change', async () => {
  await chrome.storage.sync.set({ rememberPerSite: rememberPerSiteToggle.checked });
  showSavedToast();
});

function updateSavedCount(enabledSites) {
  const count = enabledSites ? Object.keys(enabledSites).length : 0;
  savedSitesCount.textContent = `${count.toLocaleString('fa-IR')} وب‌سایت ذخیره شده است.`;
}

clearSitesBtn.addEventListener('click', async () => {
  await chrome.storage.sync.set({ enabledSites: {} });
  updateSavedCount({});
  showSavedToast();
});

async function initOptions() {
  const data = await chrome.storage.sync.get([
    'shortcut',
    'animation',
    'rememberPerSite',
    'enabledSites'
  ]);

  shortcutDisplay.textContent = data.shortcut?.label || DEFAULT_SHORTCUT.label;

  currentAnimation = data.animation || 'slide';
  animRadios.forEach((radio) => {
    radio.checked = radio.value === currentAnimation;
  });

  rememberPerSiteToggle.checked = data.rememberPerSite !== undefined ? Boolean(data.rememberPerSite) : true;
  updateSavedCount(data.enabledSites);
}

initOptions();
