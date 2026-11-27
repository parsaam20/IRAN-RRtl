(() => {
  if (typeof window.__iranRrtlCleanup === 'function') {
    try {
      window.__iranRrtlCleanup();
    } catch {
      // Ignore cleanup errors from invalidated context
    }
  }

  const DEFAULT_SHORTCUT = {
    code: 'KeyR',
    key: 'R',
    altKey: true,
    ctrlKey: false,
    shiftKey: false,
    metaKey: false,
    label: 'Alt + R'
  };

  const TEXT_BLOCK_TAGS = new Set([
    'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
    'LI', 'BLOCKQUOTE', 'DT', 'DD', 'FIGCAPTION',
    'CAPTION', 'SUMMARY', 'TD', 'TH', 'LABEL',
    'TEXTAREA'
  ]);

  const IGNORED_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'PATH',
    'CANVAS', 'VIDEO', 'AUDIO', 'IFRAME', 'OBJECT',
    'EMBED', 'PRE', 'CODE', 'KBD', 'SAMP', 'VAR',
    'MATH', 'IMG', 'BR', 'HR'
  ]);

  const ANIMATION_CLASSES = [
    'iran-rrtl-anim-fade',
    'iran-rrtl-anim-slide-rtl',
    'iran-rrtl-anim-slide-ltr',
    'iran-rrtl-anim-blur',
    'iran-rrtl-anim-scale'
  ];

  let isRtlActive = document.documentElement.classList.contains('iran-rrtl-active');
  let currentAnimation = 'slide';
  let currentShortcut = { ...DEFAULT_SHORTCUT };
  let rememberPerSite = true;
  let observer = null;
  let animCleanupTimer = null;

  function getHostname() {
    try {
      return window.location.hostname || '';
    } catch {
      return '';
    }
  }

  function hasDirectNonEmptyText(el) {
    for (let i = 0; i < el.childNodes.length; i++) {
      const node = el.childNodes[i];
      if (node.nodeType === Node.TEXT_NODE && node.nodeValue && node.nodeValue.trim().length > 0) {
        return true;
      }
    }
    return false;
  }

  function isInsideIgnored(el) {
    let curr = el;
    while (curr && curr.nodeType === Node.ELEMENT_NODE) {
      if (IGNORED_TAGS.has(curr.tagName)) return true;
      curr = curr.parentElement;
    }
    return false;
  }

  function isLayoutOnlyContainer(el) {
    const tag = el.tagName;
    if (tag === 'NAV' || tag === 'HEADER' || tag === 'FOOTER' || tag === 'ASIDE') {
      return !hasDirectNonEmptyText(el);
    }
    const style = window.getComputedStyle(el);
    const display = style.display;
    if (
      (display === 'flex' || display === 'inline-flex' || display === 'grid' || display === 'inline-grid') &&
      !hasDirectNonEmptyText(el)
    ) {
      return true;
    }
    return false;
  }

  function shouldTargetElement(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    if (IGNORED_TAGS.has(el.tagName)) return false;
    if (isInsideIgnored(el)) return false;

    if (el.tagName === 'INPUT') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      return ['text', 'search', 'email', 'url', 'tel'].includes(type);
    }

    if (el.isContentEditable) {
      return true;
    }

    if (TEXT_BLOCK_TAGS.has(el.tagName)) {
      return el.textContent && el.textContent.trim().length > 0;
    }

    if ((el.tagName === 'DIV' || el.tagName === 'SPAN' || el.tagName === 'ARTICLE' || el.tagName === 'SECTION') &&
        !isLayoutOnlyContainer(el) &&
        hasDirectNonEmptyText(el)) {
      return true;
    }

    return false;
  }

  function scanAndMarkTargets(root = document.body) {
    if (!root) return [];
    const newlyMarked = [];

    if (shouldTargetElement(root) && root.getAttribute('data-iran-rrtl-target') !== 'true') {
      root.setAttribute('data-iran-rrtl-target', 'true');
      newlyMarked.push(root);
    }

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_ELEMENT,
      {
        acceptNode(node) {
          if (IGNORED_TAGS.has(node.tagName)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let current = walker.nextNode();
    while (current) {
      if (shouldTargetElement(current)) {
        if (current.getAttribute('data-iran-rrtl-target') !== 'true') {
          current.setAttribute('data-iran-rrtl-target', 'true');
          newlyMarked.push(current);
        }
      }
      current = walker.nextNode();
    }

    return newlyMarked;
  }

  function getAnimationClass(animName, goingRtl) {
    switch (animName) {
      case 'fade':
        return 'iran-rrtl-anim-fade';
      case 'slide':
        return goingRtl ? 'iran-rrtl-anim-slide-rtl' : 'iran-rrtl-anim-slide-ltr';
      case 'blur':
        return 'iran-rrtl-anim-blur';
      case 'scale':
        return 'iran-rrtl-anim-scale';
      case 'none':
      default:
        return null;
    }
  }

  function playTransitionAnimation(goingRtl) {
    const animClass = getAnimationClass(currentAnimation, goingRtl);
    const targets = document.querySelectorAll('[data-iran-rrtl-target="true"]');

    if (animCleanupTimer) {
      clearTimeout(animCleanupTimer);
      animCleanupTimer = null;
    }

    targets.forEach((el) => {
      el.classList.remove(...ANIMATION_CLASSES);
    });

    if (!animClass) return;

    void document.documentElement.offsetWidth;

    targets.forEach((el) => {
      el.classList.add(animClass);
    });

    animCleanupTimer = setTimeout(() => {
      targets.forEach((el) => {
        el.classList.remove(animClass);
      });
    }, 380);
  }

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver((mutations) => {
      if (!isRtlActive) return;
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            scanAndMarkTargets(node);
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function notifyBackground(enabled) {
    try {
      chrome.runtime.sendMessage({
        type: 'IRAN_RRTL_STATE_CHANGED',
        enabled
      });
    } catch {
      // Ignore if extension context is invalidated
    }
  }

  async function saveSitePreference(enabled) {
    if (!rememberPerSite) return;
    const host = getHostname();
    if (!host) return;

    try {
      const data = await chrome.storage.sync.get(['enabledSites']);
      const enabledSites = data.enabledSites || {};
      if (enabled) {
        enabledSites[host] = true;
      } else {
        delete enabledSites[host];
      }
      await chrome.storage.sync.set({ enabledSites });
    } catch {
      // Ignore storage errors
    }
  }

  function applyRtlState(enable, animate = true) {
    isRtlActive = enable;

    if (enable) {
      scanAndMarkTargets(document.body);
      document.documentElement.classList.add('iran-rrtl-active');
      startObserver();
    } else {
      document.documentElement.classList.remove('iran-rrtl-active');
      stopObserver();
    }

    if (animate) {
      playTransitionAnimation(enable);
    }

    notifyBackground(enable);
  }

  function toggleRtl(persist = true) {
    const nextState = !isRtlActive;
    applyRtlState(nextState, true);
    if (persist) {
      saveSitePreference(nextState);
    }
    return nextState;
  }

  function matchesShortcut(event, shortcut) {
    if (!shortcut || !shortcut.code) return false;
    return (
      event.code === shortcut.code &&
      Boolean(event.altKey) === Boolean(shortcut.altKey) &&
      Boolean(event.ctrlKey) === Boolean(shortcut.ctrlKey) &&
      Boolean(event.shiftKey) === Boolean(shortcut.shiftKey) &&
      Boolean(event.metaKey) === Boolean(shortcut.metaKey)
    );
  }

  function handleKeyDown(event) {
    if (event.repeat) return;
    if (matchesShortcut(event, currentShortcut)) {
      event.preventDefault();
      event.stopPropagation();
      toggleRtl(true);
    }
  }

  function handleRuntimeMessage(message, _sender, sendResponse) {
    if (!message || !message.type) return;

    if (message.type === 'IRAN_RRTL_GET_STATUS') {
      sendResponse({
        enabled: isRtlActive,
        animation: currentAnimation,
        shortcut: currentShortcut,
        hostname: getHostname()
      });
      return true;
    }

    if (message.type === 'IRAN_RRTL_TOGGLE') {
      const next = message.enabled !== undefined ? Boolean(message.enabled) : !isRtlActive;
      applyRtlState(next, true);
      saveSitePreference(next);
      sendResponse({ enabled: isRtlActive });
      return true;
    }
  }

  function handleStorageChange(changes, areaName) {
    if (areaName !== 'sync') return;
    if (changes.animation?.newValue) {
      currentAnimation = changes.animation.newValue;
    }
    if (changes.shortcut?.newValue) {
      currentShortcut = changes.shortcut.newValue;
    }
    if (changes.rememberPerSite?.newValue !== undefined) {
      rememberPerSite = Boolean(changes.rememberPerSite.newValue);
    }
  }

  document.addEventListener('keydown', handleKeyDown, true);
  chrome.runtime.onMessage.addListener(handleRuntimeMessage);
  chrome.storage.onChanged.addListener(handleStorageChange);

  window.__iranRrtlCleanup = () => {
    stopObserver();
    if (animCleanupTimer) {
      clearTimeout(animCleanupTimer);
      animCleanupTimer = null;
    }
    document.removeEventListener('keydown', handleKeyDown, true);
    try {
      chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
      chrome.storage.onChanged.removeListener(handleStorageChange);
    } catch {
      // Ignore if old extension context is invalidated
    }
  };

  async function init() {
    try {
      const data = await chrome.storage.sync.get([
        'animation',
        'shortcut',
        'rememberPerSite',
        'enabledSites'
      ]);

      if (data.animation) currentAnimation = data.animation;
      if (data.shortcut) currentShortcut = data.shortcut;
      if (data.rememberPerSite !== undefined) {
        rememberPerSite = Boolean(data.rememberPerSite);
      }

      const host = getHostname();
      if (rememberPerSite && host && data.enabledSites && data.enabledSites[host]) {
        applyRtlState(true, false);
      } else {
        notifyBackground(isRtlActive);
      }
    } catch {
      // Fallback to defaults
    }
  }

  init();
})();
