/* 背景生成與聊天室手機鎖屏通知（僅負責顯示通知與點開回遊戲，不快取網頁檔案） */

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', function (event) {
  let title = '新回合寫好了';
  let body = '點這裏回來閲讀';
  let icon = './assets/app-icon-192.png?v=3';
  let tag = 'mayday-sim-turn-ready';
  let url = './index.html';
  let type = 'story';
  let roomId = '';

  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && parsed.type === 'chat') {
        type = 'chat';
        roomId = typeof parsed.roomId === 'string' ? parsed.roomId.trim() : '';
        title = (typeof parsed.title === 'string' && parsed.title.trim()) ? parsed.title.trim() : '五月天聊天室';
        body = (typeof parsed.body === 'string' && parsed.body.trim()) ? parsed.body.trim() : '傳來一則新訊息';
        if (typeof parsed.icon === 'string' && parsed.icon.trim()) icon = parsed.icon.trim();
        tag = (typeof parsed.tag === 'string' && parsed.tag.trim())
          ? parsed.tag.trim()
          : (roomId ? ('mayday-chat-' + roomId) : 'mayday-chat-msg');
        url = roomId
          ? ('./index.html?room=' + encodeURIComponent(roomId) + '#chat')
          : './index.html#chat';
      } else if (parsed) {
        if (typeof parsed.title === 'string' && parsed.title.trim()) title = parsed.title.trim();
        if (typeof parsed.body === 'string' && parsed.body.trim()) body = parsed.body.trim();
      }
    }
  } catch (e) { /* 0-byte push or plain wake-up ping uses default text */ }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body: body,
        icon: icon,
        badge: './assets/notify-badge.png?v=4',
        tag: tag,
        renotify: true,
        data: { url: url, type: type, roomId: roomId }
      }),
      type === 'chat'
        ? self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
            list.forEach(function (c) {
              if (c && typeof c.postMessage === 'function') {
                try { c.postMessage({ type: 'mayday-chat-push-received', roomId: roomId }); } catch (e) { /* ignore */ }
              }
            });
          })
        : Promise.resolve()
    ])
  );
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
