import { useEffect, useMemo, useState } from "react"
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns"
import { vi } from "date-fns/locale"
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Clock3,
  MapPin,
  X,
} from "lucide-react"

import { useClasses } from "../../classes/hooks/useClasses"
import { useSchedule } from "../hooks/useSchedule"
import type { TeachingSession } from "../types/schedule"

type ViewMode = "day" | "week" | "month"

function getTodayDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

type DisplayStatus = "done" | "today" | "inProgress" | "upcoming" | "cancelled"

function getDisplayStatus(
  session: TeachingSession,
  today: string,
  currentTime: Date,
): DisplayStatus {
  // Trạng thái hủy luôn được ưu tiên, không phụ thuộc ngày.
  if (session.status === "cancelled") return "cancelled"

  // Buổi đã được xác nhận hoàn thành vẫn luôn hiển thị Done.
  if (session.status === "completed") return "done"

  // Buổi scheduled trong quá khứ chỉ được hiển thị là Done.
  // Đây là trạng thái tính toán trên giao diện, không ghi vào Supabase.
  if (session.date < today) return "done"
  if (session.date > today) return "upcoming"

  // Trong ngày hiện tại: trước giờ học là Today, đang học là In Progress,
  // sau giờ kết thúc là Done.
  const [startHour, startMinute] = session.startTime.split(":").map(Number)
  const [endHour, endMinute] = session.endTime.split(":").map(Number)
  const startMinutes = startHour * 60 + startMinute
  const endMinutes = endHour * 60 + endMinute
  const nowMinutes = currentTime.getHours() * 60 + currentTime.getMinutes()

  if (nowMinutes >= endMinutes) return "done"
  if (nowMinutes >= startMinutes) return "inProgress"

  return "today"
}

const displayStatusStyles: Record<
  DisplayStatus,
  { label: string; badge: string; marker: string }
> = {
  done: {
    label: "Done",
    badge: "bg-[#DCFCE7] !text-[#166534]",
    marker: "✓",
  },
  today: {
    label: "Today",
    badge: "bg-[#DBEAFE] !text-[#1D4ED8]",
    marker: "●",
  },
  inProgress: {
    label: "In Progress",
    badge: "bg-[#FEF3C7] !text-[#92400E]",
    marker: "◉",
  },
  upcoming: {
    label: "Upcoming",
    badge: "bg-[#E2E8F0] !text-[#334155]",
    marker: "○",
  },
  cancelled: {
    label: "Cancelled",
    badge: "bg-[#FEE2E2] !text-[#B91C1C]",
    marker: "×",
  },
}

type TimePeriod = "morning" | "afternoon" | "evening"

function getTimePeriod(time: string): TimePeriod {
  const hour = Number(time.split(":")[0])

  if (hour >= 5 && hour < 12) return "morning"
  if (hour >= 12 && hour < 18) return "afternoon"
  return "evening"
}

const periodStyles: Record<
  TimePeriod,
  {
    label: string
    card: string
    border: string
    time: string
    badge: string
    title: string
    location: string
    outline: string
  }
> = {
  morning: {
    label: "SÁNG",
    card: "bg-[#FFF4C2]",
    border: "border-l-[#D69E00]",
    time: "!text-[#713F12]",
    badge: "bg-[#FDE68A] text-[#713F12]",
    title: "!text-[#422006]",
    location: "!text-[#854D0E]",
    outline: "border-[#E7BD4A]",
  },
  afternoon: {
    label: "CHIỀU",
    card: "bg-[#FFE3D1]",
    border: "border-l-[#EA580C]",
    time: "!text-[#9A3412]",
    badge: "bg-[#FDBA74] text-[#7C2D12]",
    title: "!text-[#431407]",
    location: "!text-[#9A3412]",
    outline: "border-[#F29A68]",
  },
  evening: {
    label: "TỐI",
    card: "bg-[#EDE2FF]",
    border: "border-l-[#7C3AED]",
    time: "!text-[#5B21B6]",
    badge: "bg-[#D8B4FE] text-[#4C1D95]",
    title: "!text-[#2E1065]",
    location: "!text-[#6B21A8]",
    outline: "border-[#B794F4]",
  },
}

export default function SchedulePage() {
  const { classes } = useClasses()

  const {
    sessions,
    loading,
    error,
    addSession,
    copySessions,
    updateSession,
    deleteSession: removeSession,
  } = useSchedule()

  const today = getTodayDate()
  const [currentTime, setCurrentTime] = useState(() => new Date())

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setCurrentTime(new Date())
    }, 60_000)

    return () => window.clearInterval(intervalId)
  }, [])

  const [view, setView] = useState<ViewMode>("week")
  const [selectedDate, setSelectedDate] = useState(today)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [copyDialogOpen, setCopyDialogOpen] = useState(false)
  const [copyingWeek, setCopyingWeek] = useState(false)
  const [pendingWeekDate, setPendingWeekDate] = useState<string | null>(null)

  const [form, setForm] = useState({
    classId: "",
    date: today,
    startTime: "06:00",
    endTime: "07:00",
    reminderMinutes: 30,
    notes: "",
  })

  const selected = useMemo(
    () => new Date(`${selectedDate}T12:00:00`),
    [selectedDate],
  )

  const visibleDates = useMemo(() => {
    if (view === "day") return [selected]

    if (view === "week") {
      const start = startOfWeek(selected, { weekStartsOn: 1 })

      return Array.from({ length: 7 }, (_, index) =>
        addDays(start, index),
      )
    }

    const start = startOfWeek(startOfMonth(selected), {
      weekStartsOn: 1,
    })

    const end = endOfWeek(endOfMonth(selected), {
      weekStartsOn: 1,
    })

    const dates: Date[] = []
    let current = start

    while (current <= end) {
      dates.push(current)
      current = addDays(current, 1)
    }

    return dates
  }, [selected, view])

  const copyPlan = useMemo(() => {
    if (!pendingWeekDate) {
      return { sourceCount: 0, copyable: [] as Omit<TeachingSession, "id" | "createdAt" | "updatedAt">[], skippedCount: 0 }
    }

    const targetWeekStart = startOfWeek(
      new Date(`${pendingWeekDate}T12:00:00`),
      { weekStartsOn: 1 },
    )
    const sourceWeekStart = addDays(targetWeekStart, -7)
    const sourceStart = format(sourceWeekStart, "yyyy-MM-dd")
    const sourceEnd = format(addDays(sourceWeekStart, 6), "yyyy-MM-dd")

    // Buổi completed vẫn được dùng làm mẫu vì có thể là lớp cố định.
    // Chỉ bỏ qua buổi đã hủy.
    const sourceSessions = sessions
      .filter(
        (session) =>
          session.date >= sourceStart &&
          session.date <= sourceEnd &&
          session.status !== "cancelled",
      )
      .sort((a, b) =>
        a.date.localeCompare(b.date) ||
        a.startTime.localeCompare(b.startTime),
      )

    const targetStart = format(targetWeekStart, "yyyy-MM-dd")
    const targetEnd = format(addDays(targetWeekStart, 6), "yyyy-MM-dd")
    const occupied = sessions.filter(
      (session) =>
        session.date >= targetStart &&
        session.date <= targetEnd &&
        session.status !== "cancelled",
    )

    const copyable: Omit<
      TeachingSession,
      "id" | "createdAt" | "updatedAt"
    >[] = []
    const planned = [...occupied]

    for (const session of sourceSessions) {
      const targetDate = format(
        addDays(new Date(`${session.date}T12:00:00`), 7),
        "yyyy-MM-dd",
      )
      const hasConflict = planned.some(
        (existing) =>
          existing.date === targetDate &&
          existing.status !== "cancelled" &&
          session.startTime < existing.endTime &&
          session.endTime > existing.startTime,
      )

      if (hasConflict) continue

      const newSession: Omit<
        TeachingSession,
        "id" | "createdAt" | "updatedAt"
      > = {
        classId: session.classId,
        className: session.className,
        location: session.location,
        date: targetDate,
        startTime: session.startTime,
        endTime: session.endTime,
        reminderMinutes: session.reminderMinutes,
        status: "scheduled",
        notes: session.notes,
      }

      copyable.push(newSession)
      planned.push({ ...session, ...newSession, id: `planned-${copyable.length}` })
    }

    return {
      sourceCount: sourceSessions.length,
      copyable,
      skippedCount: sourceSessions.length - copyable.length,
    }
  }, [pendingWeekDate, sessions])

  const changeDate = (direction: number) => {
    const next =
      view === "day"
        ? addDays(selected, direction)
        : view === "week"
          ? addWeeks(selected, direction)
          : addMonths(selected, direction)

    const nextDate = format(next, "yyyy-MM-dd")

    // Khi chuyển sang tuần kế tiếp, hỏi có muốn tạo lại lịch từ tuần ngay trước đó.
    if (view === "week" && direction > 0) {
      setPendingWeekDate(nextDate)
      setCopyDialogOpen(true)
      return
    }

    setSelectedDate(nextDate)
  }

  const closeCopyDialog = () => {
    if (copyingWeek) return
    setCopyDialogOpen(false)
    setPendingWeekDate(null)
  }

  const handleCopyPreviousWeek = async () => {
    if (!pendingWeekDate || copyingWeek || copyPlan.copyable.length === 0) return

    setCopyingWeek(true)
    try {
      const created = await copySessions(copyPlan.copyable)
      setSelectedDate(pendingWeekDate)
      setCopyDialogOpen(false)
      setPendingWeekDate(null)

      const skippedMessage = copyPlan.skippedCount > 0
        ? ` Bỏ qua ${copyPlan.skippedCount} buổi do trùng hoặc chồng giờ.`
        : ""
      alert(`Đã tạo ${created.length} buổi từ lịch tuần trước.${skippedMessage}`)
    } catch (err) {
      console.error("Lỗi sao chép lịch tuần trước:", err)
      alert(
        err instanceof Error
          ? `Không thể sao chép lịch: ${err.message}`
          : "Không thể sao chép lịch. Vui lòng thử lại.",
      )
    } finally {
      setCopyingWeek(false)
    }
  }

  const openNewForm = (date = selectedDate) => {
    setEditingId(null)

    setForm({
      classId:
        classes.find((item) => item.status === "active")?.id ?? "",
      date,
      startTime: "06:00",
      endTime: "07:00",
      reminderMinutes: 30,
      notes: "",
    })

    setIsFormOpen(true)
  }

  const openEditForm = (session: TeachingSession) => {
    setEditingId(session.id)

    setForm({
      classId: session.classId,
      date: session.date,
      startTime: session.startTime,
      endTime: session.endTime,
      reminderMinutes: session.reminderMinutes,
      notes: session.notes,
    })

    setIsFormOpen(true)
  }

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    if (saving) return

    const selectedClass = classes.find(
      (item) => item.id === form.classId,
    )

    if (!selectedClass) {
      alert("Vui lòng chọn lớp học.")
      return
    }

    if (form.endTime <= form.startTime) {
      alert("Giờ kết thúc phải sau giờ bắt đầu.")
      return
    }

    const hasOverlap = sessions.some((session) => {
      if (
        session.id === editingId ||
        session.date !== form.date ||
        session.status === "cancelled"
      ) {
        return false
      }

      return (
        form.startTime < session.endTime &&
        form.endTime > session.startTime
      )
    })

    if (hasOverlap) {
      alert("Khung giờ này bị trùng với một buổi dạy khác.")
      return
    }

    const existingSession = sessions.find(
      (session) => session.id === editingId,
    )

    const sessionData: Omit<
      TeachingSession,
      "id" | "createdAt" | "updatedAt"
    > = {
      classId: selectedClass.id,
      className: selectedClass.name,
      location: selectedClass.location,
      date: form.date,
      startTime: form.startTime,
      endTime: form.endTime,
      reminderMinutes: form.reminderMinutes,
      status: existingSession?.status ?? "scheduled",
      notes: form.notes.trim(),
    }

    setSaving(true)

    try {
      if (editingId) {
        await updateSession(editingId, sessionData)
      } else {
        await addSession(sessionData)
      }

      setIsFormOpen(false)
      setEditingId(null)
    } catch (err) {
      console.error("Lỗi lưu lịch dạy:", err)

      alert(
        err instanceof Error
          ? `Không thể lưu lịch dạy: ${err.message}`
          : "Không thể lưu lịch dạy. Vui lòng thử lại.",
      )
    } finally {
      setSaving(false)
    }
  }

  const deleteSession = async (id: string) => {
    if (!window.confirm("Bạn có chắc muốn xóa buổi dạy này?")) {
      return
    }

    try {
      await removeSession(id)
    } catch (err) {
      console.error("Lỗi xóa lịch dạy:", err)

      alert(
        err instanceof Error
          ? `Không thể xóa lịch dạy: ${err.message}`
          : "Không thể xóa lịch dạy. Vui lòng thử lại.",
      )
    }
  }

  const getSessionsForDate = (date: Date) =>
    sessions
      .filter(
        (session) =>
          session.date === format(date, "yyyy-MM-dd"),
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime))

  const heading =
    view === "day"
      ? format(selected, "EEEE, dd/MM/yyyy", { locale: vi })
      : format(selected, "MMMM yyyy", { locale: vi })

  const activeClasses = classes.filter(
    (item) => item.status === "active",
  )

  if (loading) {
    return (
      <div className="flex min-h-60 items-center justify-center">
        <p className="text-sm text-gray-500">
          Đang tải lịch dạy...
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-1 text-sm text-[#8064A8]">
            QUẢN LÝ GIẢNG DẠY
          </p>

          <h2 className="text-2xl font-bold text-gray-900">
            Lịch dạy
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Theo dõi và quản lý các buổi dạy Yoga
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNewForm()}
          disabled={activeClasses.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#8064A8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#705593] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={18} />
          Thêm buổi dạy
        </button>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          Không thể tải lịch dạy: {error}
        </div>
      )}

      {activeClasses.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Bạn cần có ít nhất một lớp học đang hoạt động trước khi tạo lịch dạy.
        </div>
      )}

      <section className="rounded-2xl border border-[#EEEAF2] bg-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeDate(-1)}
              className="rounded-lg border p-2 hover:bg-gray-50"
              aria-label="Khoảng thời gian trước"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-gray-50"
            >
              Hôm nay
            </button>

            <button
              type="button"
              onClick={() => changeDate(1)}
              className="rounded-lg border p-2 hover:bg-gray-50"
              aria-label="Khoảng thời gian tiếp theo"
            >
              <ChevronRight size={18} />
            </button>

            <span className="ml-2 font-semibold capitalize">
              {heading}
            </span>
          </div>

          <div className="flex rounded-xl bg-gray-100 p-1">
            {(["day", "week", "month"] as const).map((item) => (
              <button
                type="button"
                key={item}
                onClick={() => setView(item)}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  view === item
                    ? "bg-white text-[#8064A8] shadow-sm"
                    : "text-gray-500"
                }`}
              >
                {item === "day"
                  ? "Ngày"
                  : item === "week"
                    ? "Tuần"
                    : "Tháng"}
              </button>
            ))}
          </div>
        </div>

        {view === "month" ? (
          <div className="mt-6 grid grid-cols-7 gap-1 sm:gap-2">
            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map(
              (day) => (
                <div
                  key={day}
                  className="py-2 text-center text-xs font-semibold text-gray-400"
                >
                  {day}
                </div>
              ),
            )}

            {visibleDates.map((date) => {
              const dateKey = format(date, "yyyy-MM-dd")
              const daySessions = getSessionsForDate(date)
              const isSelected = dateKey === selectedDate

              return (
                <button
                  type="button"
                  key={dateKey}
                  onClick={() => {
                    setSelectedDate(dateKey)
                    setView("day")
                  }}
                  className={`min-h-20 rounded-xl border p-2 text-left transition sm:min-h-24 ${
                    isSelected
                      ? "border-[#8064A8] bg-purple-50"
                      : "border-gray-100 hover:border-purple-200"
                  } ${
                    !isSameMonth(date, selected)
                      ? "opacity-40"
                      : ""
                  }`}
                >
                  <span
                    className={`text-xs font-semibold ${
                      isSameDay(date, new Date(`${today}T12:00:00`))
                        ? "text-[#8064A8]"
                        : "text-gray-600"
                    }`}
                  >
                    {format(date, "d")}
                  </span>

                  <div className="mt-1 space-y-1">
                    {daySessions.slice(0, 2).map((session) => {
                      const displayStatus = getDisplayStatus(session, today, currentTime)
                      const statusStyle = displayStatusStyles[displayStatus]

                      return (
                        <div
                          key={session.id}
                          title={`${statusStyle.label} · ${session.className}`}
                          className={`truncate rounded px-1 py-1 text-[9px] font-semibold sm:text-[10px] ${
                            periodStyles[getTimePeriod(session.startTime)].badge
                          } ${
                            displayStatus === "cancelled"
                              ? "line-through opacity-70"
                              : ""
                          }`}
                        >
                          <span aria-hidden="true">{statusStyle.marker} </span>
                          {session.startTime} {session.className}
                        </div>
                      )
                    })}

                    {daySessions.length > 2 && (
                      <p className="text-[9px] text-gray-400">
                        +{daySessions.length - 2} buổi
                      </p>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        ) : (
          <div
            className={`mt-6 grid gap-3 ${
              view === "day"
                ? "grid-cols-1"
                : "grid-cols-2 sm:grid-cols-4 lg:grid-cols-7"
            }`}
          >
            {visibleDates.map((date) => {
              const dateKey = format(date, "yyyy-MM-dd")
              const daySessions = getSessionsForDate(date)

              return (
                <div
                  key={dateKey}
                  className={`min-h-40 rounded-xl border p-3 ${
                    dateKey === selectedDate
                      ? "border-[#8064A8] bg-purple-50/50"
                      : "border-gray-100"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedDate(dateKey)}
                    className="mb-3 flex w-full items-center justify-between"
                  >
                    <span className="text-xs font-semibold text-gray-500">
                      {format(date, "EEEE", { locale: vi })}
                    </span>

                    <span className="text-sm font-bold text-gray-800">
                      {format(date, "dd/MM")}
                    </span>
                  </button>

                  <div className="space-y-2">
                    {daySessions.map((session) => {
                      const period = periodStyles[getTimePeriod(session.startTime)]
                      const displayStatus = getDisplayStatus(session, today, currentTime)
                      const isCancelled = displayStatus === "cancelled"

                      return (
                        <div
                          key={session.id}
                          className={`rounded-lg border border-l-[5px] ${period.outline} ${period.border} ${period.card} p-2 shadow-sm ${
                            isCancelled ? "opacity-75" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className={`text-xs font-bold ${period.time}`}>
                              {session.startTime} - {session.endTime}
                            </p>

                            <div className="flex flex-wrap items-center justify-end gap-1">
                              <span
                                className={`rounded px-2 py-0.5 text-[9px] font-semibold ${period.badge}`}
                              >
                                {period.label}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 text-[9px] font-bold ${displayStatusStyles[displayStatus].badge}`}
                                title="Trạng thái hiển thị theo ngày, không thay đổi dữ liệu thu nhập hoặc điểm danh"
                              >
                                {displayStatusStyles[displayStatus].label}
                              </span>
                            </div>
                          </div>

                          <p
                            className={`mt-1 text-sm font-bold ${period.title} ${
                              isCancelled ? "line-through" : ""
                            }`}
                          >
                            {session.className}
                          </p>

                          <p className={`mt-1 truncate text-[11px] font-medium ${period.location}`}>
                            {session.location}
                          </p>

                          <div className="mt-2 flex gap-3">
                            <button
                              type="button"
                              onClick={() => openEditForm(session)}
                              className="text-xs text-blue-600"
                            >
                              Sửa
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteSession(session.id)}
                              className="text-xs text-red-500"
                            >
                              Xóa
                            </button>
                          </div>
                        </div>
                      )
                    })}

                    {daySessions.length === 0 && (
                      <p className="py-3 text-center text-xs text-gray-300">
                        Chưa có lịch
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openNewForm(dateKey)}
                    disabled={activeClasses.length === 0}
                    className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-gray-200 py-2 text-xs text-gray-500 hover:border-purple-300 hover:text-[#8064A8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus size={13} />
                    Thêm lịch
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#EEEAF2] bg-white p-4">
          <CalendarDays className="mb-3 text-[#8064A8]" size={21} />
          <p className="text-xs text-gray-400">Tổng buổi dạy</p>
          <p className="mt-1 text-2xl font-bold">
            {sessions.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EEEAF2] bg-white p-4">
          <Clock3 className="mb-3 text-[#8064A8]" size={21} />
          <p className="text-xs text-gray-400">Buổi dạy hôm nay</p>
          <p className="mt-1 text-2xl font-bold">
            {sessions.filter((session) => session.date === today).length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EEEAF2] bg-white p-4">
          <MapPin className="mb-3 text-[#8064A8]" size={21} />
          <p className="text-xs text-gray-400">Lớp đang hoạt động</p>
          <p className="mt-1 text-2xl font-bold">
            {activeClasses.length}
          </p>
        </div>
      </section>

      {copyDialogOpen && pendingWeekDate && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="copy-week-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="copy-week-title" className="text-lg font-bold text-gray-900">
                  Áp dụng lịch tuần trước?
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  Tạo lại các buổi dạy theo cùng thứ và khung giờ cho tuần mới.
                </p>
              </div>
              <button
                type="button"
                onClick={closeCopyDialog}
                disabled={copyingWeek}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 disabled:opacity-50"
                aria-label="Đóng hộp thoại"
              >
                <X size={20} />
              </button>
            </div>

            <div className="rounded-xl bg-purple-50 p-4 text-sm text-purple-900">
              {copyPlan.sourceCount === 0 ? (
                <p>Tuần trước không có buổi dạy hợp lệ để áp dụng.</p>
              ) : (
                <>
                  <p>
                    Có <strong>{copyPlan.sourceCount}</strong> buổi từ tuần trước.
                  </p>
                  <p className="mt-1">
                    Có thể tạo: <strong>{copyPlan.copyable.length}</strong> buổi
                    {copyPlan.skippedCount > 0 && (
                      <> · Bỏ qua: <strong>{copyPlan.skippedCount}</strong> buổi do trùng hoặc chồng giờ</>
                    )}
                  </p>
                </>
              )}
            </div>

            <p className="text-xs leading-5 text-gray-500">
              Lịch đã hoàn thành vẫn được dùng làm mẫu. Lịch đã hủy không được sao chép. Lịch mới có trạng thái Chưa diễn ra, kèm nhắc nhở và bản ghi thu nhập riêng.
            </p>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  if (copyingWeek) return
                  setSelectedDate(pendingWeekDate)
                  closeCopyDialog()
                }}
                disabled={copyingWeek}
                className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 disabled:opacity-50"
              >
                Chỉ chuyển tuần
              </button>
              <button
                type="button"
                onClick={handleCopyPreviousWeek}
                disabled={copyingWeek || copyPlan.copyable.length === 0}
                className="rounded-xl bg-[#8064A8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#705593] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {copyingWeek ? "Đang tạo lịch..." : "Tạo lại lịch tuần trước"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmit}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editingId ? "Chỉnh sửa buổi dạy" : "Thêm buổi dạy"}
              </h3>

              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
                aria-label="Đóng biểu mẫu"
              >
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Lớp học
              </label>

              <select
                required
                value={form.classId}
                onChange={(event) =>
                  setForm({ ...form, classId: event.target.value })
                }
                className="w-full rounded-xl border border-gray-200 p-3 text-sm"
              >
                <option value="">Chọn lớp học</option>

                {activeClasses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} - {item.location}
                  </option>
                ))}
              </select>

              {activeClasses.length === 0 && (
                <p className="mt-1 text-xs text-red-500">
                  Bạn cần tạo lớp học đang hoạt động trước.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Ngày dạy
              </label>

              <input
                type="date"
                required
                value={form.date}
                onChange={(event) =>
                  setForm({ ...form, date: event.target.value })
                }
                className="w-full rounded-xl border border-gray-200 p-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Giờ bắt đầu
                </label>

                <input
                  type="time"
                  required
                  value={form.startTime}
                  onChange={(event) =>
                    setForm({ ...form, startTime: event.target.value })
                  }
                  className="w-full rounded-xl border border-gray-200 p-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Giờ kết thúc
                </label>

                <input
                  type="time"
                  required
                  value={form.endTime}
                  onChange={(event) =>
                    setForm({ ...form, endTime: event.target.value })
                  }
                  className="w-full rounded-xl border border-gray-200 p-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Nhắc trước
              </label>

              <select
                value={form.reminderMinutes}
                onChange={(event) =>
                  setForm({
                    ...form,
                    reminderMinutes: Number(event.target.value),
                  })
                }
                className="w-full rounded-xl border border-gray-200 p-3 text-sm"
              >
                <option value={0}>Không nhắc</option>
                <option value={5}>5 phút</option>
                <option value={15}>15 phút</option>
                <option value={30}>30 phút</option>
                <option value={60}>1 giờ</option>
                <option value={1440}>1 ngày</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Ghi chú
              </label>

              <textarea
                rows={3}
                value={form.notes}
                onChange={(event) =>
                  setForm({ ...form, notes: event.target.value })
                }
                className="w-full rounded-xl border border-gray-200 p-3 text-sm"
                placeholder="Ghi chú thêm về buổi dạy..."
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                disabled={saving}
                className="flex-1 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 disabled:opacity-50"
              >
                Hủy
              </button>

              <button
                type="submit"
                disabled={saving || activeClasses.length === 0}
                className="flex-1 rounded-xl bg-[#8064A8] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving
                  ? "Đang lưu..."
                  : editingId
                    ? "Lưu thay đổi"
                    : "Tạo buổi dạy"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}