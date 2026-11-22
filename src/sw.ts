
/// <reference lib="webworker" />

import { clientsClaim } from "workbox-core"
import { precacheAndRoute } from "workbox-precaching"

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{
    url: string
    revision: string | null
  }>
}

// Cache các tài nguyên được Vite PWA tạo ra.
precacheAndRoute(self.__WB_MANIFEST)

// Kích hoạt Service Worker mới và kiểm soát các trang đang mở.
self.skipWaiting()
clientsClaim()

// Nhận Push từ máy chủ.
self.addEventListener("push", (event: PushEvent) => {
  type PushData = {
  title?: string
  body?: string
  url?: string
  icon?: string
  tag?: string
}

let data: PushData

try {
  data = event.data?.json() ?? {}
} catch {
  data = {
    title: "Yoga Teaching Manager",
    body: event.data?.text() ?? "Bạn có một thông báo mới.",
  }
}

  const title = data.title || "Nhắc lịch dạy Yoga"

  const options: NotificationOptions = {
    body: data.body || "Bạn có một buổi dạy sắp tới.",
    icon: data.icon || "/pwa-192x192.png",
    badge: "/pwa-192x192.png",
    tag: data.tag || "yoga-teaching-reminder",
    data: {
      url: data.url || "/",
    },
  }

  event.waitUntil(
    self.registration.showNotification(title, options),
  )
})

// Xử lý khi người dùng nhấn vào thông báo.
self.addEventListener(
  "notificationclick",
  (event: NotificationEvent) => {
    event.notification.close()

    const targetUrl = new URL(
      event.notification.data?.url || "/",
      self.location.origin,
    ).href

    event.waitUntil(
      self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      }).then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            return client.navigate(targetUrl).then(() => client.focus())
          }
        }

        return self.clients.openWindow(targetUrl)
      }),
    )
  },
)
