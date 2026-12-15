// 공부 알림 받기 (앱의 오프라인 도우미에 붙여서 실행된다)
self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch {
    d = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(d.title || '달콩이 일본어 코치', {
      body: d.body || '오늘 공부할 시간이에요!',
      icon: 'pwa-192x192.png',
      badge: 'pwa-192x192.png',
      tag: 'dalkong-reminder',
      data: { url: d.url || './' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || './'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus()
      return self.clients.openWindow(url)
    }),
  )
})
