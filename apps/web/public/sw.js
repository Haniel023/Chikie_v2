// Chikie Service Worker — handles background push notifications
self.addEventListener('push', (event) => {
  let data = { title: 'New message', body: '', roomId: '' };
  try { data = event.data?.json() ?? data; } catch {}

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.roomId || 'chikie-msg',   // group by room
      renotify: true,
      data: { roomId: data.roomId },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const roomId = event.notification.data?.roomId;
  const url = roomId ? `/?room=${roomId}` : '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const existing = list.find((c) => c.url.includes(self.location.origin));
      if (existing) {
        existing.focus();
        existing.postMessage({ type: 'OPEN_ROOM', roomId });
      } else {
        clients.openWindow(url);
      }
    })
  );
});
