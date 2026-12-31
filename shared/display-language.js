(function () {
  const storageKey = 'mayday_sim_display_language_v1';
  const labels = ['aria-label', 'aria-description', 'alt', 'placeholder', 'label', 'data-tooltip'];
  const skip = 'script, style, noscript, template, [contenteditable]:not([contenteditable="false"])';
  const originals = new WeakMap();
  const root = document.documentElement;
  const MAX_CACHE = 2000;
  const cacheToSimp = new Map();
  const cacheToTrad = new Map();

  let toSimplified = null;
  let toTraditional = null;
  let simplified = false;
  let loaded = Boolean(window.OpenCC?.Converter);
  let loading = false;
  let loadFailed = false;
  let observing = false;

  function getToSimplified() {
    if (!toSimplified && window.OpenCC?.Converter) {
      toSimplified = window.OpenCC.Converter({ from: 'tw', to: 'cn' });
    }
    return toSimplified;
  }

  function getToTraditional() {
    if (!toTraditional && window.OpenCC?.Converter) {
      toTraditional = window.OpenCC.Converter({ from: 'cn', to: 'tw' });
    }
    return toTraditional;
  }

  function simplify(text) {
    const fn = getToSimplified();
    if (!fn) return text;
    if (text.length <= 200 && cacheToSimp.has(text)) return cacheToSimp.get(text);
    // 瑪莎的本名和名字簡稱保留「昇」，例如「蔡昇晏」。
    const out = fn(text).replaceAll('升晏', '昇晏');
    if (text.length <= 200) {
      if (cacheToSimp.size >= MAX_CACHE) cacheToSimp.clear();
      cacheToSimp.set(text, out);
    }
    return out;
  }

  function traditionalize(text) {
    const fn = getToTraditional();
    if (!fn) return text;
    if (text.length <= 200 && cacheToTrad.has(text)) return cacheToTrad.get(text);
    // 保留專輯名稱、瑪莎本名、音樂用語，以及修正繁體原文被簡轉繁字典誤改的詞。
    const out = fn(text)
      .replaceAll('後青春期的詩', '后青春期的詩')
      .replaceAll('和絃', '和弦')
      .replaceAll('升晏', '昇晏')
      .replaceAll('懷唸', '懷念');
    if (text.length <= 200) {
      if (cacheToTrad.size >= MAX_CACHE) cacheToTrad.clear();
      cacheToTrad.set(text, out);
    }
    return out;
  }

  function convertText(text) {
    if (!/\p{Script=Han}/u.test(text)) return text;
    return simplified ? simplify(text) : traditionalize(text);
  }

  function originalText(node) {
    if (!node) return '';
    const saved = originals.get(node);
    return saved && node.nodeValue === saved.shown ? saved.original : node.nodeValue;
  }

  function convertNode(node) {
    const saved = originals.get(node);
    if (saved && saved.simplified === simplified && node.nodeValue === saved.shown) return;

    const original = saved && node.nodeValue === saved.shown ? saved.original : node.nodeValue;
    const shown = convertText(original);
    if (node.nodeValue !== shown) node.nodeValue = shown;
    if (shown !== original) originals.set(node, { original, shown, simplified });
    else originals.delete(node);
  }

  function convertBranch(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      // 表單內的原文與選項送出的值是遊戲資料。
      if (!node.parentElement?.matches('textarea, option:not([value])')) convertNode(node);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(skip)) return;

    labels.forEach(function (name) {
      const attr = node.getAttributeNode(name);
      if (attr) convertNode(attr);
    });
    for (const child of node.childNodes) convertBranch(child);
  }

  const observer = new MutationObserver(function (mutations) {
    // 避免把我們自己改的字再次當成畫面更新。
    observer.disconnect();
    observing = false;
    try {
      for (const mutation of mutations) {
        const target = mutation.target;
        const element = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
        if (!element?.isConnected || element.closest(skip)) continue;
        if (mutation.type === 'attributes') {
          const attr = element.getAttributeNode(mutation.attributeName);
          if (attr) convertNode(attr);
        } else if (mutation.type === 'characterData') {
          convertBranch(target);
        } else {
          for (const node of mutation.addedNodes) {
            if (node.isConnected) convertBranch(node);
          }
        }
      }
    } finally {
      observePage();
    }
  });

  function observePage() {
    if (observing) return;
    observing = true;
    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: labels
    });
  }

  function applyNow() {
    if (!loaded) return;
    observer.disconnect();
    observing = false;
    root.lang = simplified ? 'zh-Hans' : 'zh-TW';
    convertBranch(root);
    if (simplified ? getToSimplified() : getToTraditional()) observePage();
  }

  function ensureOpenCCLoaded() {
    if (loaded) {
      applyNow();
      return;
    }
    if (loading || loadFailed) return;
    loading = true;
    const script = document.createElement('script');
    script.src = 'vendor/opencc-full.js';
    script.async = true;
    script.onload = function () {
      loading = false;
      loaded = Boolean(window.OpenCC?.Converter);
      if (loaded) applyNow();
      else loadFailed = true;
    };
    script.onerror = function () {
      loading = false;
      loadFailed = true;
    };
    (document.head || document.documentElement).appendChild(script);
  }

  function setSimplified(value) {
    const next = Boolean(value);
    simplified = next;
    root.lang = simplified ? 'zh-Hans' : 'zh-TW';
    if (loaded) applyNow();
    else ensureOpenCCLoaded();
  }

  function toggle() {
    setSimplified(!simplified);
    try { localStorage.setItem(storageKey, simplified ? 'zh-Hans' : 'zh-TW'); }
    catch (e) { /* 關閉瀏覽器儲存時，仍可切換目前這頁。 */ }
    return Boolean(simplified);
  }

  let stored = '';
  try { stored = localStorage.getItem(storageKey); } catch (e) { /* 預設繁體。 */ }
  // 單獨開啟的聊天頁由主頁傳帶設定，讓直接開檔時也能套用。
  const linkedLanguage = new URLSearchParams(location.search).get('display-language');
  simplified = (linkedLanguage || stored) === 'zh-Hans';
  root.lang = simplified ? 'zh-Hans' : 'zh-TW';

  // 不在開機瞬間卡住首頁：簡體模式於頁面就緒後立刻背景載入，繁體模式等首頁畫完再背景載入。
  function scheduleLoad() {
    if (simplified) {
      ensureOpenCCLoaded();
    } else if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(ensureOpenCCLoaded, { timeout: 1500 });
    } else {
      setTimeout(ensureOpenCCLoaded, 400);
    }
  }
  if (document.readyState === 'complete') scheduleLoad();
  else window.addEventListener('load', scheduleLoad, { once: true });

  window.MaydayLanguage = {
    get available() { return !loadFailed; },
    isSimplified: function () { return Boolean(simplified); },
    simplify,
    traditionalize,
    originalText,
    toggle
  };
})();
