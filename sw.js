/* 背景生成完成時的手機通知（僅負責顯示通知與點開回遊戲，不快取網頁檔案） */

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', function (event) {
  let title = '新一回合已經寫好了';
  let body = '點這裡回來閱讀';
  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed.title === 'string' && parsed.title.trim()) title = parsed.title.trim();
      if (parsed && typeof parsed.body === 'string' && parsed.body.trim()) body = parsed.body.trim();
    }
  } catch (e) { /* 0-byte push or plain wake-up ping uses default text */ }

  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      icon: './assets/app-icon-192.png',
      badge: './assets/app-icon-192.png',
      tag: 'mayday-sim-turn-ready',
      renotify: true,
      data: { url: './index.html' }
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl = new URL((event.notification && event.notification.data && event.notification.data.url) || './index.html', self.registration.scope).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url && client.url.indexOf(self.registration.scope) === 0 && 'focus' in client) {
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
