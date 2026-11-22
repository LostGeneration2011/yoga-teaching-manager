
import { useEffect, useMemo, useState } from "react"
import {
  Bell,
  BellOff,
  CalendarDays,
  Clock3,
  MapPin,
  ShieldCheck,
  ShieldAlert,
  LoaderCircle,
} from "lucide-react"
import { useSchedule } from "../../schedule/hooks/useSchedule"
import {
  getPushSubscriptionStatus,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
} from "../../../lib/push"

const reminderOptions = [
  { label: "Tắt nhắc lịch", value: 0 },
  { label: "Trước 5 phút", value: 5 },
  { label: "Trước 10 phút", value: 10 },
  { label: "Trước 15 phút", value: 15 },
  { label: "Trước 30 phút", value: 30 },
  { label: "Trước 1 giờ", value: 60 },
  { label: "Trước 1 ngày", value: 1440 },
]

type NotificationStatus =
  | NotificationPermission
  | "unsupported"
  | "insecure"

function getNotificationStatus(): NotificationStatus {
  if (!window.isSecureContext) return "insecure"

  if (!("Notification" in window)) return "unsupported"

  return Notification.permission
}

function getTodayKey() {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, "0")
  const day = String(today.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

function formatSessionDate(date: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`))
}

function getPermissionDescription(status: NotificationStatus) {
  switch (status) {
    case "granted":
      return "Trình duyệt đã cho phép ứng dụng gửi thông báo."

    case "denied":
      return "Quyền thông báo đang bị từ chối. Bạn cần thay đổi trong cài đặt trình duyệt."

    case "unsupported":
      return "Trình duyệt này không hỗ trợ Notification API."

    case "insecure":
      return "Website cần chạy trên HTTPS hoặc localhost để sử dụng thông báo."

    default:
      return "Bạn chưa cấp quyền thông báo cho ứng dụng."
  }
}

export default function RemindersPage() {
  const {
    sessions,
    loading,
    error,
    updateReminder: saveReminder,
  } = useSchedule()

  const [notificationPermission, setNotificationPermission] =
    useState<NotificationStatus>(getNotificationStatus)

  const [isPushSubscribed, setIsPushSubscribed] = useState(false)
  const [isPushLoading, setIsPushLoading] = useState(true)
  const [notificationMessage, setNotificationMessage] = useState("")

  const [savingSessionId, setSavingSessionId] = useState<string | null>(
    null,
  )

  // Kiểm tra trạng thái Push khi mở trang.
  useEffect(() => {
    let cancelled = false

    async function checkPushStatus() {
      try {
        const status = await getPushSubscriptionStatus()

        if (cancelled) return

        if (!status.supported) {
          setNotificationPermission("unsupported")
          setIsPushSubscribed(false)
          return
        }

        setNotificationPermission(status.permission)
        setIsPushSubscribed(status.subscribed)
      } catch (err) {
        console.error("Lỗi kiểm tra Push Subscription:", err)

        if (!cancelled) {
          setNotificationMessage(
            "Không thể kiểm tra trạng thái thiết bị nhận thông báo.",
          )
        }
      } finally {
        if (!cancelled) {
          setIsPushLoading(false)
        }
      }
    }

    void checkPushStatus()

    return () => {
      cancelled = true
    }
  }, [])

  const todayKey = getTodayKey()

  const upcomingSessions = useMemo(() => {
    return sessions
      .filter(
        (session) =>
          session.date >= todayKey &&
          session.status === "scheduled",
      )
      .sort((a, b) => {
        const dateCompare = a.date.localeCompare(b.date)
        return dateCompare || a.startTime.localeCompare(b.startTime)
      })
  }, [sessions, todayKey])

  const enabledCount = upcomingSessions.filter(
    (session) => session.reminderMinutes > 0,
  ).length

  // Cấp quyền và đăng ký thiết bị nhận Push.
  async function enablePushNotifications() {
    if (isPushLoading) return

    if (!window.isSecureContext) {
      setNotificationMessage(
        "Thông báo cần website chạy trên HTTPS hoặc localhost.",
      )
      return
    }

    if (!("Notification" in window)) {
      setNotificationPermission("unsupported")
      setNotificationMessage(
        "Trình duyệt này không hỗ trợ thông báo.",
      )
      return
    }

    // iPhone/iPad cần chạy ứng dụng từ Màn hình chính.
    const isIOS =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1)

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true

    if (isIOS && !isStandalone) {
      setNotificationMessage(
        "Hãy thêm ứng dụng vào Màn hình chính, sau đó mở ứng dụng từ biểu tượng vừa tạo để bật thông báo.",
      )
      return
    }

    setIsPushLoading(true)
    setNotificationMessage("")

    try {
      let permission = Notification.permission

      if (permission !== "granted") {
        permission = await Notification.requestPermission()
      }

      setNotificationPermission(permission)

      if (permission !== "granted") {
        if (permission === "denied") {
          setNotificationMessage(
            "Bạn đã từ chối thông báo. Hãy thay đổi quyền trong cài đặt trình duyệt.",
          )
        } else {
          setNotificationMessage(
            "Bạn chưa cấp quyền thông báo.",
          )
        }

        return
      }

      await subscribeToPushNotifications()

      setIsPushSubscribed(true)

      setNotificationMessage(
        "Đã đăng ký thiết bị nhận thông báo và lưu vào tài khoản.",
      )
    } catch (err) {
      console.error("Lỗi đăng ký Push:", err)

      setNotificationMessage(
        err instanceof Error
          ? err.message
          : "Không thể bật thông báo. Vui lòng thử lại.",
      )
    } finally {
      setIsPushLoading(false)
    }
  }

  // Hủy đăng ký Push trên thiết bị.
  async function disablePushNotifications() {
    if (isPushLoading) return

    setIsPushLoading(true)
    setNotificationMessage("")

    try {
      await unsubscribeFromPushNotifications()

      setIsPushSubscribed(false)

      setNotificationMessage(
        "Đã hủy đăng ký nhận thông báo trên thiết bị này.",
      )
    } catch (err) {
      console.error("Lỗi hủy Push:", err)

      setNotificationMessage(
        err instanceof Error
          ? err.message
          : "Không thể tắt thông báo. Vui lòng thử lại.",
      )
    } finally {
      setIsPushLoading(false)
    }
  }

  async function updateReminder(
    sessionId: string,
    minutes: number,
  ) {
    if (savingSessionId) return

    setSavingSessionId(sessionId)

    try {
      await saveReminder(sessionId, minutes)
    } catch (err) {
      console.error("Lỗi cập nhật nhắc lịch:", err)

      alert(
        err instanceof Error
          ? `Không thể cập nhật nhắc lịch: ${err.message}`
          : "Không thể cập nhật nhắc lịch. Vui lòng thử lại.",
      )
    } finally {
      setSavingSessionId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-60 items-center justify-center">
        <p className="text-sm text-muted-foreground">
          Đang tải danh sách nhắc lịch...
        </p>
      </div>
    )
  }

  return (
    <div className="reminders-page space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Nhắc lịch
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Quản lý thời gian nhắc trước mỗi buổi dạy.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          Không thể tải lịch dạy: {error}
        </div>
      )}

      {/* Push Notification */}
      <section className="rounded-xl border bg-card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-3 text-primary">
              {isPushSubscribed ? (
                <ShieldCheck size={21} />
              ) : (
                <ShieldAlert size={21} />
              )}
            </div>

            <div>
              <h2 className="font-semibold">
                Thông báo trên thiết bị
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                {getPermissionDescription(notificationPermission)}
              </p>

              <p className="mt-1 text-sm font-medium">
                {isPushSubscribed
                  ? "Thiết bị đã đăng ký nhận Push Notification."
                  : "Thiết bị chưa đăng ký nhận Push Notification."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={
              isPushSubscribed
                ? disablePushNotifications
                : enablePushNotifications
            }
            disabled={
              isPushLoading ||
              notificationPermission === "unsupported" ||
              notificationPermission === "insecure"
            }
            className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPushLoading ? (
              <>
                <LoaderCircle size={16} className="animate-spin" />
                Đang xử lý...
              </>
            ) : isPushSubscribed ? (
              <>
                <BellOff size={16} />
                Tắt thông báo
              </>
            ) : (
              <>
                <Bell size={16} />
                Bật thông báo
              </>
            )}
          </button>
        </div>

        {notificationMessage && (
          <p
            role="status"
            className="mt-4 rounded-lg bg-primary/5 p-3 text-sm text-muted-foreground"
          >
            {notificationMessage}
          </p>
        )}
      </section>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-3 text-primary">
              <CalendarDays size={21} />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Buổi dạy sắp tới
              </p>

              <p className="text-2xl font-bold">
                {upcomingSessions.length}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-3 text-primary">
              <Bell size={21} />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Đã thiết lập nhắc lịch
              </p>

              <p className="text-2xl font-bold">
                {enabledCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Reminder list */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">
            Danh sách nhắc lịch
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Chọn thời gian muốn được nhắc cho từng buổi dạy.
          </p>
        </div>

        {upcomingSessions.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card px-5 py-12 text-center">
            <CalendarDays
              size={32}
              className="mx-auto mb-3 text-muted-foreground"
            />

            <p className="font-medium">
              Chưa có buổi dạy sắp tới
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Các buổi dạy đã tạo trong Lịch dạy sẽ xuất hiện ở đây.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {upcomingSessions.map((session) => {
              const isReminderEnabled =
                session.reminderMinutes > 0

              const isSaving = savingSessionId === session.id

              return (
                <article
                  key={session.id}
                  className="rounded-xl border bg-card p-4 sm:p-5"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        {isReminderEnabled ? (
                          <Bell
                            size={17}
                            className="shrink-0 text-primary"
                          />
                        ) : (
                          <BellOff
                            size={17}
                            className="shrink-0 text-muted-foreground"
                          />
                        )}

                        <h3 className="truncate font-semibold">
                          {session.className}
                        </h3>
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <CalendarDays size={15} />
                          {formatSessionDate(session.date)}
                        </span>

                        <span className="flex items-center gap-1.5">
                          <Clock3 size={15} />
                          {session.startTime} - {session.endTime}
                        </span>

                        <span className="flex items-center gap-1.5">
                          <MapPin size={15} />
                          {session.location || "Chưa có địa điểm"}
                        </span>
                      </div>
                    </div>

                    <div className="w-full sm:w-48">
                      <label
                        htmlFor={`reminder-${session.id}`}
                        className="mb-2 block text-xs font-medium text-muted-foreground"
                      >
                        Thời gian nhắc
                      </label>

                      <select
                        id={`reminder-${session.id}`}
                        value={session.reminderMinutes}
                        disabled={isSaving}
                        onChange={(event) =>
                          updateReminder(
                            session.id,
                            Number(event.target.value),
                          )
                        }
                        className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                      >
                        {reminderOptions.map((option) => (
                          <option
                            key={option.value}
                            value={option.value}
                          >
                            {option.label}
                          </option>
                        ))}
                      </select>

                      {isSaving && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Đang lưu...
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 border-t pt-3">
                    <p className="text-xs text-muted-foreground">
                      {isReminderEnabled
                        ? `Đã thiết lập nhắc trước ${
                            session.reminderMinutes >= 1440
                              ? "1 ngày"
                              : session.reminderMinutes >= 60
                                ? `${session.reminderMinutes / 60} giờ`
                                : `${session.reminderMinutes} phút`
                          }.`
                        : "Đang tắt nhắc lịch cho buổi dạy này."}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
