
import { useMemo, useState } from "react"
import {
  Bell,
  BellOff,
  CalendarDays,
  Clock3,
  MapPin,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react"
import { useSchedule } from "../../schedule/hooks/useSchedule"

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
  const { sessions, setSessions } = useSchedule()

  const [notificationPermission, setNotificationPermission] =
    useState<NotificationStatus>(getNotificationStatus)

  const [notificationMessage, setNotificationMessage] = useState("")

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

  async function requestNotificationPermission() {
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

    // Kiểm tra thiết bị iPhone/iPad.
    const isIOS =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1)

    // Kiểm tra ứng dụng đã được cài vào màn hình chính.
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true

    if (isIOS && !isStandalone) {
      setNotificationMessage(
        "Hãy thêm ứng dụng vào Màn hình chính, sau đó mở ứng dụng từ biểu tượng vừa tạo để cấp quyền thông báo.",
      )
      return
    }

    try {
      const permission = await Notification.requestPermission()

      setNotificationPermission(permission)

      if (permission === "granted") {
        setNotificationMessage(
          "Đã cấp quyền thông báo cho trình duyệt.",
        )
      } else if (permission === "denied") {
        setNotificationMessage(
          "Bạn đã từ chối thông báo. Hãy thay đổi quyền trong cài đặt trình duyệt.",
        )
      } else {
        setNotificationMessage(
          "Bạn chưa cấp quyền thông báo.",
        )
      }
    } catch (error) {
      console.error("Notification permission error:", error)

      setNotificationMessage(
        "Không thể yêu cầu quyền thông báo. Hãy thử lại trên trình duyệt hỗ trợ.",
      )
    }
  }

  function updateReminder(sessionId: string, minutes: number) {
    setSessions((currentSessions) =>
      currentSessions.map((session) =>
        session.id === sessionId
          ? {
              ...session,
              reminderMinutes: minutes,
              updatedAt: new Date().toISOString(),
            }
          : session,
      ),
    )
  }

  return (
    <div className="reminders-page space-y-6">
      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Nhắc lịch
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Quản lý thời gian nhắc trước mỗi buổi dạy.
        </p>
      </div>

      {/* Notification permission */}
      <section className="rounded-xl border bg-card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-3 text-primary">
              {notificationPermission === "granted" ? (
                <ShieldCheck size={21} />
              ) : (
                <ShieldAlert size={21} />
              )}
            </div>

            <div>
              <h2 className="font-semibold">
                Quyền thông báo
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                {getPermissionDescription(notificationPermission)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={requestNotificationPermission}
            disabled={
              notificationPermission === "granted" ||
              notificationPermission === "denied" ||
              notificationPermission === "unsupported" ||
              notificationPermission === "insecure"
            }
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {notificationPermission === "granted"
              ? "Đã cấp quyền"
              : notificationPermission === "denied"
                ? "Đã từ chối"
                : notificationPermission === "unsupported"
                  ? "Không hỗ trợ"
                  : notificationPermission === "insecure"
                    ? "Cần HTTPS"
                    : "Cho phép thông báo"}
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
                        onChange={(event) =>
                          updateReminder(
                            session.id,
                            Number(event.target.value),
                          )
                        }
                        className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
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
