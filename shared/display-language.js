(function () {
  const storageKey = 'mayday_sim_display_language_v1';
  // 用台灣正體與簡體雙向字典，保留「訊息」「影片」等台灣用語。
  const toSimplified = window.OpenCC?.Converter({ from: 'tw', to: 'cn' });
  const toTraditional = window.OpenCC?.Converter({ from: 'cn', to: 'tw' });
  const labels = ['aria-label', 'aria-description', 'alt', 'placeholder', 'label', 'data-tooltip'];
  const skip = 'script, style, noscript, template, [contenteditable]:not([contenteditable="false"])';
  const originals = new WeakMap();
  const root = document.documentElement;
  let simplified = null;

  function simplify(text) {
    // 瑪莎的本名和名字簡稱保留「昇」，例如「蔡昇晏」。
    return toSimplified ? toSimplified(text).replaceAll('升晏', '昇晏') : text;
  }

  function traditionalize(text) {
    // 保留專輯名稱、瑪莎本名、音樂用語，以及修正繁體原文被簡轉繁字典誤改的詞。
    return toTraditional
      ? toTraditional(text)
          .replaceAll('後青春期的詩', '后青春期的詩')
          .replaceAll('和絃', '和弦')
          .replaceAll('升晏', '昇晏')
          .replaceAll('懷唸', '懷念')
      : text;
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
    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: labels
    });
  }

  const hasConverter = Boolean(toSimplified || toTraditional);

  function setSimplified(value) {
    const next = Boolean(value);
    if (!hasConverter || next === simplified) return;
    observer.disconnect();
    simplified = next;
    root.lang = simplified ? 'zh-Hans' : 'zh-TW';
    convertBranch(root);
    if (simplified ? toSimplified : toTraditional) observePage();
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
  setSimplified((linkedLanguage || stored) === 'zh-Hans');

  window.MaydayLanguage = {
    available: Boolean(toSimplified),
    isSimplified: function () { return Boolean(simplified); },
    simplify,
    traditionalize,
    originalText,
    toggle
  };
})();
