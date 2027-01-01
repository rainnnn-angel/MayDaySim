/* 五月紀事｜正式版匿名設備活躍統計（僅於正式站啟用；內測站、本機、?test 與開發者模式自動略過） */
(function () {
  'use strict';
  if (location.hostname !== 'rainnnn-angel.github.io') return;
  if (/(?:\?|&)test(?:=|&|$)/i.test(location.search || '')) return;

  var ENDPOINT = 'https://mayday-sim-publisher.angelinakamhappy.workers.dev/api/ping';
  var DEVICE_KEY = 'mayday_sim_device_id_v1';
  var DEV_MODE_KEY = 'mayday_sim_dev_mode_v1';
  var HEARTBEAT_MS = 10 * 60 * 1000;
  var MIN_SAME_MODE_GAP_MS = 2 * 60 * 1000;

  function isDevModeOn() {
    try { return localStorage.getItem(DEV_MODE_KEY) === '1'; } catch (e) { return false; }
  }

  function randomId() {
    try {
      if (window.crypto && typeof crypto.getRandomValues === 'function') {
        var bytes = new Uint8Array(12);
        crypto.getRandomValues(bytes);
        var hex = '';
        for (var i = 0; i < bytes.length; i++) {
          hex += bytes[i].toString(16).padStart(2, '0');
        }
        return 'dev_' + hex;
      }
    } catch (e) {}
    return 'dev_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function getDeviceId() {
    try {
      var existing = localStorage.getItem(DEVICE_KEY);
      if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
      var next = randomId();
      localStorage.setItem(DEVICE_KEY, next);
      return next;
    } catch (e) {
      return '';
    }
  }

  function detectMode() {
    try {
      var chatHost = document.getElementById('chat-host');
      if (chatHost && !chatHost.classList.contains('is-hidden')) return 'chat';
      if ((location.hash || '').toLowerCase().indexOf('#chat') === 0) return 'chat';
    } catch (e) {}
    return 'story';
  }

  var deviceId = getDeviceId();
  if (!deviceId) return;

  var lastSentAt = 0;
  var lastSentMode = '';
  var modeTimer = null;

  function sendPing(force) {
    if (document.visibilityState === 'hidden') return;
    if (isDevModeOn()) return;
    var mode = detectMode();
    var now = Date.now();
    if (!force && mode === lastSentMode && now - lastSentAt < MIN_SAME_MODE_GAP_MS) return;
    lastSentAt = now;
    lastSentMode = mode;
    try {
      fetch(ENDPOINT, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ deviceId: deviceId, mode: mode })
      }).catch(function () {});
    } catch (e) {}
  }

  function scheduleModeCheck() {
    if (modeTimer) clearTimeout(modeTimer);
    modeTimer = setTimeout(function () {
      modeTimer = null;
      sendPing(false);
    }, 1500);
  }

  setTimeout(function () { sendPing(true); }, 1500);

  window.addEventListener('hashchange', scheduleModeCheck);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') sendPing(false);
  });

  // 觀察主線與聊天室切換（#chat-host 顯示/隱藏）
  try {
    var chatHost = document.getElementById('chat-host');
    if (chatHost && typeof MutationObserver === 'function') {
      new MutationObserver(scheduleModeCheck).observe(chatHost, {
        attributes: true,
        attributeFilter: ['class']
      });
    }
  } catch (e) {}

  setInterval(function () {
    if (document.visibilityState === 'visible') sendPing(true);
  }, HEARTBEAT_MS);
})();
