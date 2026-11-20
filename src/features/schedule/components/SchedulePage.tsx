
import { useMemo, useState } from "react"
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
//   Pencil,
//   Trash2,
  X,
} from "lucide-react"

import { useClasses } from "../../classes/hooks/useClasses"
import { useSchedule } from "../hooks/useSchedule"
import type { TeachingSession } from "../types/schedule"

type ViewMode = "day" | "week" | "month"

const today = format(new Date(), "yyyy-MM-dd")

// const formatCurrency = (amount: number) =>
//   new Intl.NumberFormat("vi-VN", {
//     style: "currency",
//     currency: "VND",
//     maximumFractionDigits: 0,
//   }).format(amount)

export default function SchedulePage() {
  const { classes } = useClasses()
  const { sessions, setSessions } = useSchedule()

  const [view, setView] = useState<ViewMode>("week")
  const [selectedDate, setSelectedDate] = useState(today)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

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

  const changeDate = (direction: number) => {
    const next =
      view === "day"
        ? addDays(selected, direction)
        : view === "week"
          ? addWeeks(selected, direction)
          : addMonths(selected, direction)

    setSelectedDate(format(next, "yyyy-MM-dd"))
  }

  const openNewForm = (date = selectedDate) => {
    setEditingId(null)
    setForm({
      classId: classes.find((item) => item.status === "active")?.id ?? "",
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

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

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
      if (session.id === editingId || session.date !== form.date) {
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

    const now = new Date().toISOString()

    if (editingId) {
      setSessions((previous) =>
        previous.map((session) =>
          session.id === editingId
            ? {
                ...session,
                classId: selectedClass.id,
                className: selectedClass.name,
                location: selectedClass.location,
                date: form.date,
                startTime: form.startTime,
                endTime: form.endTime,
                reminderMinutes: form.reminderMinutes,
                notes: form.notes,
                updatedAt: now,
              }
            : session,
        ),
      )
    } else {
      const newSession: TeachingSession = {
        id: crypto.randomUUID(),
        classId: selectedClass.id,
        className: selectedClass.name,
        location: selectedClass.location,
        date: form.date,
        startTime: form.startTime,
        endTime: form.endTime,
        reminderMinutes: form.reminderMinutes,
        status: "scheduled",
        notes: form.notes,
        createdAt: now,
        updatedAt: now,
      }

      setSessions((previous) => [...previous, newSession])
    }

    setIsFormOpen(false)
  }

  const deleteSession = (id: string) => {
    if (!window.confirm("Bạn có chắc muốn xóa buổi dạy này?")) {
      return
    }

    setSessions((previous) =>
      previous.filter((session) => session.id !== id),
    )
  }

  const getSessionsForDate = (date: Date) =>
    sessions
      .filter((session) => session.date === format(date, "yyyy-MM-dd"))
      .sort((a, b) => a.startTime.localeCompare(b.startTime))

  const heading =
    view === "day"
      ? format(selected, "EEEE, dd/MM/yyyy", { locale: vi })
      : format(selected, "MMMM yyyy", { locale: vi })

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
          onClick={() => openNewForm()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#8064A8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#705593]"
        >
          <Plus size={18} />
          Thêm buổi dạy
        </button>
      </section>

      <section className="rounded-2xl border border-[#EEEAF2] bg-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <button
              onClick={() => changeDate(-1)}
              className="rounded-lg border p-2 hover:bg-gray-50"
              aria-label="Khoảng thời gian trước"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              onClick={() => setSelectedDate(today)}
              className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-gray-50"
            >
              Hôm nay
            </button>

            <button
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
                    {daySessions.slice(0, 2).map((session) => (
                      <div
                        key={session.id}
                        className="truncate rounded bg-purple-100 px-1 py-1 text-[9px] text-purple-700 sm:text-[10px]"
                      >
                        {session.startTime} {session.className}
                      </div>
                    ))}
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
              view === "day" ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-4 lg:grid-cols-7"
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
                    {daySessions.map((session) => (
                      <div
                        key={session.id}
                        className="rounded-lg border border-purple-100 bg-white p-2"
                      >
                        <p className="text-xs font-bold text-[#8064A8]">
                          {session.startTime} - {session.endTime}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-gray-800">
                          {session.className}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-gray-400">
                          {session.location}
                        </p>

                        <div className="mt-2 flex gap-3">
                          <button
                            onClick={() => openEditForm(session)}
                            className="text-xs text-blue-600"
                          >
                            Sửa
                          </button>
                          <button
                            onClick={() => deleteSession(session.id)}
                            className="text-xs text-red-500"
                          >
                            Xóa
                          </button>
                        </div>
                      </div>
                    ))}

                    {daySessions.length === 0 && (
                      <p className="py-3 text-center text-xs text-gray-300">
                        Chưa có lịch
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => openNewForm(dateKey)}
                    className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-gray-200 py-2 text-xs text-gray-500 hover:border-purple-300 hover:text-[#8064A8]"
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
            {classes.filter((item) => item.status === "active").length}
          </p>
        </div>
      </section>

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
                {classes
                  .filter((item) => item.status === "active")
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} - {item.location}
                    </option>
                  ))}
              </select>
              {classes.filter((item) => item.status === "active").length === 0 && (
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
                className="flex-1 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={classes.filter((item) => item.status === "active").length === 0}
                className="flex-1 rounded-xl bg-[#8064A8] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {editingId ? "Lưu thay đổi" : "Tạo buổi dạy"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
