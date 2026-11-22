
import { supabase } from './supabase'

export interface PushSubscriptionStatus {
  supported: boolean
  permission: NotificationPermission | 'unsupported'
  subscribed: boolean
}

/**
 * Chuyển VAPID Public Key từ Base64 URL sang Uint8Array.
 */
function urlBase64ToUint8Array(
  base64String: string,
): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)

  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/')

  const rawData = window.atob(base64)
  const output = new Uint8Array(new ArrayBuffer(rawData.length))

  for (let i = 0; i < rawData.length; i++) {
    output[i] = rawData.charCodeAt(i)
  }

  return output
}

/**
 * Kiểm tra trình duyệt, quyền thông báo và trạng thái đăng ký Push.
 */
export async function getPushSubscriptionStatus(): Promise<PushSubscriptionStatus> {
  const supported =
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window

  if (!supported) {
    return {
      supported: false,
      permission: 'unsupported',
      subscribed: false,
    }
  }

  const permission = Notification.permission

  if (permission !== 'granted') {
    return {
      supported: true,
      permission,
      subscribed: false,
    }
  }

  const registration = await navigator.serviceWorker.getRegistration()

  if (!registration) {
    return {
      supported: true,
      permission,
      subscribed: false,
    }
  }

  const subscription = await registration.pushManager.getSubscription()

  return {
    supported: true,
    permission,
    subscribed: subscription !== null,
  }
}

/**
 * Đăng ký thiết bị nhận Web Push và lưu subscription vào Supabase.
 */
export async function subscribeToPushNotifications(): Promise<void> {
  if (!('serviceWorker' in navigator)) {
    throw new Error('Trình duyệt không hỗ trợ Service Worker.')
  }

  if (!('PushManager' in window)) {
    throw new Error('Trình duyệt không hỗ trợ Push Notification.')
  }

  if (!('Notification' in window)) {
    throw new Error('Trình duyệt không hỗ trợ Notification API.')
  }

  if (Notification.permission !== 'granted') {
    throw new Error('Bạn cần cấp quyền thông báo trước.')
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY

  if (!vapidPublicKey) {
    throw new Error('Thiếu VAPID Public Key trong file .env.local.')
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    throw new Error('Không tìm thấy tài khoản đăng nhập.')
  }

  const registration = await navigator.serviceWorker.ready

  let subscription = await registration.pushManager.getSubscription()

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    })
  }

  const subscriptionData = subscription.toJSON()
  const p256dh = subscriptionData.keys?.p256dh
  const auth = subscriptionData.keys?.auth

  if (!p256dh || !auth) {
    throw new Error('Không thể lấy thông tin mã hóa của Push Subscription.')
  }

  const { error: saveError } = await supabase
    .from('push_subscriptions')
    .upsert(
      {
        user_id: user.id,
        endpoint: subscription.endpoint,
        p256dh,
        auth,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'endpoint',
      },
    )

  if (saveError) {
    throw new Error(`Không thể lưu thiết bị: ${saveError.message}`)
  }
}

/**
 * Hủy đăng ký nhận Push trên thiết bị và xóa dữ liệu trong Supabase.
 */
export async function unsubscribeFromPushNotifications(): Promise<void> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('Trình duyệt không hỗ trợ Push Notification.')
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    throw new Error('Không tìm thấy tài khoản đăng nhập.')
  }

  const registration = await navigator.serviceWorker.getRegistration()

  if (!registration) {
    return
  }

  const subscription = await registration.pushManager.getSubscription()

  if (!subscription) {
    return
  }

  // Hủy đăng ký trên trình duyệt.
  const unsubscribed = await subscription.unsubscribe()

  if (!unsubscribed) {
    throw new Error('Không thể hủy đăng ký Push trên thiết bị.')
  }

  // Xóa subscription tương ứng của tài khoản trong Supabase.
  const { error: deleteError } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', user.id)
    .eq('endpoint', subscription.endpoint)

  if (deleteError) {
    throw new Error(
      `Đã hủy trên thiết bị nhưng không thể xóa dữ liệu Supabase: ${deleteError.message}`,
    )
  }
}
