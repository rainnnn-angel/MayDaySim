/* 背景生成、聊天室手機鎖屏通知與 Test 本機診斷，不快取網頁檔案 */

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

// Test 測試室專用。只保存類別、時間和結果，獨立於遊戲存檔。
function chatKind(id) {
  return id === 'group_mayday' ? '群聊' : id === 'room_test' ? 'Test' : '私訊';
}

function testLog(action, entry) {
  return new Promise(function (resolve, reject) {
    const open = indexedDB.open('mayday_push_test_' + self.registration.scope, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('log');
    open.onerror = () => reject(open.error);
    open.onsuccess = function () {
      const db = open.result;
      const tx = db.transaction('log', action === 'read' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('log');
      const read = store.get('recent');
      let result;
      tx.onabort = () => { try { db.close(); } catch (e) {} reject(tx.error); };
      tx.oncomplete = () => { try { db.close(); } catch (e) {} resolve(result); };
      read.onsuccess = function () {
        result = read.result || { until: 0, rows: [] };
        if (result.stability?.expires <= Date.now()) delete result.stability;
        if (action === 'read') return;
        if (action === 'clear') {
          result.rows = [];
        } else {
          if (action === 'start' && entry.testId && result.stability?.id !== entry.testId) {
            result.stability = { id: entry.testId, received: {}, expires: entry.at + 86400000 };
          }
          const isCurrent = entry.number && result.stability?.id === entry.testId;
          if (isCurrent) {
            // 只認這一輪實際抵達的編號，重送同一條也只算一次。
            result.stability.received[entry.number] ||= entry.at;
          }
          if (action === 'start') result.until = entry.at + 10 * 60 * 1000;
          if (action !== 'failed' && entry.at >= result.until) {
            if (isCurrent) store.put(result, 'recent');
            else result = null;
            return;
          }
          result.rows.unshift(entry);
          result.rows.length = Math.min(result.rows.length, 40);
        }
        store.put(result, 'recent');
      };
    };
  }).catch(() => ({ error: true }));
}

self.addEventListener('message', function (event) {
  const msg = event.data;
  if (!msg || msg.type !== 'mayday-test-log' || !event.source ||
      !event.source.url.startsWith(self.registration.scope)) return;
  if (msg.action === 'check-ready' && event.ports[0]) {
    event.waitUntil(testLog('read').then(log => event.ports[0].postMessage(!log.error)));
    return;
  }
  const labels = { start: '已排程', failed: '排程失敗', pull: '已領回訊息' };
  if (!['read', 'clear', 'start', 'failed', 'pull'].includes(msg.action)) return;
  const entry = { at: Date.now(), kind: chatKind(msg.roomId), text: labels[msg.action] };
  if (msg.action === 'start' && /^[a-f0-9-]{36}$/.test(msg.testId)) {
    entry.testId = msg.testId;
    entry.text = '穩定性測試已排程';
  }
  event.waitUntil(testLog(msg.action, entry).then(function (log) {
    if (log) event.source.postMessage({ type: 'mayday-test-log-result', log });
  }));
});

self.addEventListener('push', function (event) {
  let title = '新回合寫好了';
  let body = '點這裏回來閲讀';
  let icon = './assets/app-icon-192.png?v=3';
  let tag = 'mayday-sim-turn-ready';
  let url = './index.html';
  let type = 'story';
  let roomId = '';
  let probe = null;
  let count = 1;

  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && parsed.type === 'chat') {
        type = 'chat';
        roomId = typeof parsed.roomId === 'string' ? parsed.roomId.trim() : '';
        if (roomId === 'room_test') probe = /^stability-([a-f0-9-]{36})-([1-5])$/.exec(parsed.tag || '');
        title = (typeof parsed.title === 'string' && parsed.title.trim()) ? parsed.title.trim() : '五月天聊天室';
        body = (typeof parsed.body === 'string' && parsed.body.trim()) ? parsed.body.trim() : '傳來一則新訊息';
        if (typeof parsed.icon === 'string' && parsed.icon.trim()) icon = parsed.icon.trim();
        const rawCount = Number(parsed.count);
        if (Number.isFinite(rawCount) && rawCount >= 1) count = Math.min(20, Math.round(rawCount));
        // 每次收到的聊天室通知都獨立保留，包含未帶編號的舊版測試推播。
        tag = 'mayday-chat-' + (self.crypto?.randomUUID?.() || (Date.now() + '-' + Math.random()));
        url = roomId
          ? ('./index.html?room=' + encodeURIComponent(roomId) + '#chat')
          : './index.html#chat';
      } else if (parsed) {
        if (typeof parsed.title === 'string' && parsed.title.trim()) title = parsed.title.trim();
        if (typeof parsed.body === 'string' && parsed.body.trim()) body = parsed.body.trim();
      }
    }
  } catch (e) { /* 0-byte push or plain wake-up ping uses default text */ }

  const at = Date.now();
  const show = self.registration.showNotification(title, {
    body: body,
    icon: icon,
    badge: './assets/notify-badge.png?v=4',
    tag: tag,
    renotify: true,
    data: { url: url, type: type, roomId: roomId, count: count }
  });
  const tasks = [show.catch(() => {})];
  if (type === 'chat') {
    const kind = probe ? 'Test ' + probe[2] + '/5' : chatKind(roomId);
    const received = testLog('add', {
      at, kind, text: '收到推播', ...(probe ? { testId: probe[1], number: Number(probe[2]) } : {})
    });
    const outcome = show.then(() => ({ at: Date.now(), kind, text: '顯示要求已接受' }), function (err) {
      const reasons = {
        NotAllowedError: '未允許通知', TypeError: '請檢查通知權限或格式',
        AbortError: '請求中斷', InvalidStateError: '通知程式未就緒', DataCloneError: '通知資料格式錯誤'
      };
      const reason = self.Notification?.permission === 'denied' ? '通知權限已關閉'
        : err && Object.hasOwn(reasons, err.name) ? reasons[err.name] : '其他錯誤';
      return { at: Date.now(), kind, text: '顯示失敗・' + reason };
    });
    tasks.push(Promise.all([received, outcome]).then(async function ([log, entry]) {
      let current = null;
      if (entry.text === '顯示要求已接受') {
        try {
          current = await self.registration.getNotifications();
        } catch (e) { current = null; }
        if (roomId !== 'room_test' && self.navigator && typeof self.navigator.setAppBadge === 'function') {
          const total = current
            ? current.reduce(function (sum, n) {
                return sum + (n.data?.type === 'chat' && n.data.roomId !== 'room_test' ? (Number(n.data.count) || 1) : 0);
              }, 0)
            : count;
          self.navigator.setAppBadge(Math.max(count, total)).catch(() => {});
        }
      }
      if (!log || log.error) return;
      if (entry.text === '顯示要求已接受') {
        if (current) {
          const roomCount = current.filter(n => n.data?.type === 'chat' && n.data.roomId === roomId).length;
          entry.text += '，瀏覽器保留本房 ' + roomCount + ' 則';
        } else {
          entry.text += '，無法查詢保留數';
        }
      }
      return testLog('add', entry).then(async function (updated) {
        if (!updated) return;
        const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        clients.forEach(c => {
          try { c.postMessage({ type: 'mayday-test-log-result', log: updated }); } catch (e) { /* ignore */ }
        });
      });
    }).catch(() => {}));
    if (!probe) {
      tasks.push(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
          list.forEach(function (c) {
            if (c && typeof c.postMessage === 'function') {
              try { c.postMessage({ type: 'mayday-chat-push-received', roomId: roomId }); } catch (e) { /* ignore */ }
            }
          });
        }).catch(() => {})
      );
    }
  }
  event.waitUntil(Promise.all(tasks));
});

self.addEventListener('pushsubscriptionchange', function (event) {
  event.waitUntil((async function () {
    try {
      const opts = event.oldSubscription && event.oldSubscription.options
        ? event.oldSubscription.options
        : null;
      if (opts && opts.applicationServerKey && self.registration && self.registration.pushManager) {
        await self.registration.pushManager.subscribe(opts);
      }
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      list.forEach(function (c) {
        if (c && typeof c.postMessage === 'function') {
          try { c.postMessage({ type: 'mayday-push-sub-changed' }); } catch (e) { /* ignore */ }
        }
      });
    } catch (e) { /* 將於下次開啟遊戲時重新核對並同步 */ }
  })());
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const notifData = (event.notification && event.notification.data) || {};
  const targetUrl = new URL(notifData.url || './index.html', self.registration.scope).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url && client.url.indexOf(self.registration.scope) === 0 && 'focus' in client) {
          if (notifData.type === 'chat' && typeof client.postMessage === 'function') {
            try {
              client.postMessage({ type: 'mayday-open-chat', roomId: notifData.roomId || '' });
            } catch (e) { /* ignore */ }
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
