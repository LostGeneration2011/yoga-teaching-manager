
import {
  
  useEffect,
  useMemo,
  useState,
} from "react"

import {
  CalendarDays,
  Database,
  RefreshCw,
  Trash2,
  ShieldCheck,
} from "lucide-react"
import { supabase } from "../../../lib/supabase"

/* Types */

type SessionRow = {
  id: string
  class_name: string
  session_date: string
  start_time: string
  end_time: string
  status: string
  location: string | null
}

type DeleteResult = {
  matched?: number
  deleted?: number
  protected?: number
  deleted_ids?: string[]
}

/* Helpers */

function getTodayKey(): string {
  const date = new Date()

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

function formatDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString("vi-VN")
}

/*
 * So sánh thời gian theo múi giờ Việt Nam.
 * Không phụ thuộc múi giờ cấu hình trên máy tính.
 */
function canDeleteSession(session: SessionRow): boolean {
  const sessionStart = new Date(
    `${session.session_date}T${session.start_time.slice(0, 8)}+07:00`
  ).getTime()

  return Number.isFinite(sessionStart) && sessionStart < Date.now()
}

/* Main component */

export default function DataManagementPage() {
  const today = getTodayKey()

  const [rows, setRows] = useState<SessionRow[]>([])

  const [from, setFrom] = useState(
    `${today.slice(0, 7)}-01`
  )

  const [to, setTo] = useState(today)

  const [selected, setSelected] = useState<string[]>([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const [confirmMode, setConfirmMode] = useState<
    "selected" | "range" | null
  >(null)

  /* Load sessions */

 
async function loadSessions() {
  setRefreshing(true)
  setError("")

  const { data, error } = await supabase
    .from("teaching_sessions")
    .select(
      "id,class_name,session_date,start_time,end_time,status,location"
    )
    .order("session_date", { ascending: false })
    .order("start_time", { ascending: false })

  if (error) {
    setError(error.message)
  } else {
    setRows((data ?? []) as SessionRow[])
  }

  setLoading(false)
  setRefreshing(false)
}

  /*
   * Fetch trong callback bất đồng bộ.
   * Không gọi loadSessions() trực tiếp trong thân effect,
   * tránh lỗi react-hooks/set-state-in-effect.
   */

  useEffect(() => {
    let active = true

    async function fetchSessions() {
      const { data, error } = await supabase
        .from("teaching_sessions")
        .select(
          "id,class_name,session_date,start_time,end_time,status,location"
        )
        .order("session_date", { ascending: false })
        .order("start_time", { ascending: false })

      if (!active) return

      if (error) {
        setError(error.message)
      } else {
        setRows((data ?? []) as SessionRow[])
      }

      setLoading(false)
    }

    void fetchSessions()

    return () => {
      active = false
    }
  }, [])

  /* Filter by date range */

  const rangeRows = useMemo(() => {
    return rows.filter(
      (session) =>
        session.session_date >= from &&
        session.session_date <= to
    )
  }, [rows, from, to])

  /* Separate deletable and protected sessions */

  const eligibleRows = useMemo(() => {
    return rangeRows.filter(canDeleteSession)
  }, [rangeRows])

  const protectedRows = useMemo(() => {
    return rangeRows.filter(
      (session) => !canDeleteSession(session)
    )
  }, [rangeRows])

  /*
   * Only keep selected IDs that are currently eligible.
   * Prevent stale selections when date range changes.
   */

  const selectedEligibleIds = useMemo(() => {
    const eligibleIds = new Set(
      eligibleRows.map((session) => session.id)
    )

    return selected.filter((id) => eligibleIds.has(id))
  }, [selected, eligibleRows])

  const allSelected =
    eligibleRows.length > 0 &&
    selectedEligibleIds.length === eligibleRows.length

  /* Selection */

  function toggleSession(id: string) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    )
  }

  function toggleAll() {
    if (allSelected) {
      setSelected([])
    } else {
      setSelected(
        eligibleRows.map((session) => session.id)
      )
    }
  }

  /* Delete sessions */

  async function executeDelete() {
    if (!confirmMode) return

    if (
      confirmMode === "range" &&
      eligibleRows.length === 0
    ) {
      setError("Không có buổi dạy nào đủ điều kiện xóa.")
      setConfirmMode(null)
      return
    }

    if (
      confirmMode === "selected" &&
      selectedEligibleIds.length === 0
    ) {
      setError("Vui lòng chọn ít nhất một buổi dạy đủ điều kiện.")
      setConfirmMode(null)
      return
    }

    setBusy(true)
    setError("")
    setNotice("")

    const args =
      confirmMode === "selected"
        ? {
            p_start_date: null,
            p_end_date: null,
            p_session_ids: selectedEligibleIds,
          }
        : {
            p_start_date: from,
            p_end_date: to,
            p_session_ids: null,
          }

    const { data, error } = await supabase.rpc(
      "delete_past_teaching_sessions",
      args
    )

    setBusy(false)
    setConfirmMode(null)

    if (error) {
      setError(error.message)
      return
    }

    const result = (data ?? {}) as DeleteResult

    const deletedCount = result.deleted ?? 0
    const protectedCount = result.protected ?? 0

    setNotice(
      `Đã xóa ${deletedCount} buổi dạy. ${protectedCount} buổi được bảo vệ và không bị xóa.`
    )

    setSelected([])

    await loadSessions()
  }

  /* Confirmation content */

  const deleteCount =
    confirmMode === "selected"
      ? selectedEligibleIds.length
      : eligibleRows.length

  /* Render */

  return (
    <div className="space-y-6">

      {/* Header */}

      <section>
        <p className="mb-2 text-sm font-medium text-[#8064A8]">
          BẢO TRÌ DỮ LIỆU
        </p>

        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Quản lý dữ liệu
        </h2>

        <p className="mt-2 text-sm text-gray-500">
          Quản lý lịch sử buổi dạy và dọn dữ liệu cũ.
        </p>
      </section>

      {/* Safety information */}

      <section className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
        <ShieldCheck
          size={21}
          className="mt-0.5 shrink-0"
        />

        <div>
          <h3 className="text-sm font-semibold">
            Cơ chế bảo vệ dữ liệu
          </h3>

          <p className="mt-1 text-xs leading-relaxed">
            Chỉ buổi dạy đã qua giờ bắt đầu mới đủ điều kiện xóa.
            Buổi dạy hôm nay chưa đến giờ và tất cả lịch tương lai
            được bảo vệ. Database cũng kiểm tra điều kiện này,
            không chỉ dựa vào giao diện.
          </p>
        </div>
      </section>

      {/* Feedback */}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {notice}
        </div>
      )}

      {/* Date range */}

      <section className="space-y-5 rounded-2xl border border-[#EEEAF2] bg-white p-5 sm:p-6">

        <div className="flex items-center gap-2">
          <CalendarDays
            size={19}
            className="text-[#8064A8]"
          />

          <h3 className="font-semibold text-gray-800">
            Chọn khoảng thời gian
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-gray-600">
              Từ ngày
            </span>

            <input
              type="date"
              value={from}
              max={to}
              onChange={(event) => {
                setFrom(event.target.value)
                setSelected([])
              }}
              className="w-full rounded-xl border border-[#E8E2EF] bg-white px-3 py-2.5 text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-gray-600">
              Đến ngày
            </span>

            <input
              type="date"
              value={to}
              min={from}
              onChange={(event) => {
                setTo(event.target.value)
                setSelected([])
              }}
              className="w-full rounded-xl border border-[#E8E2EF] bg-white px-3 py-2.5 text-sm"
            />
          </label>

        </div>

        {/* Statistics */}

        <div className="grid grid-cols-3 gap-3">

          <MiniStat
            label="Tổng buổi"
            value={rangeRows.length}
            tone="gray"
          />

          <MiniStat
            label="Đủ điều kiện"
            value={eligibleRows.length}
            tone="green"
          />

          <MiniStat
            label="Được bảo vệ"
            value={protectedRows.length}
            tone="amber"
          />

        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center">

          <p className="text-xs leading-relaxed text-gray-500">
            Khoảng ngày đã chọn có {rangeRows.length} buổi dạy.
            Chỉ {eligibleRows.length} buổi có thể xóa.
          </p>

          <button
            type="button"
            onClick={() => {
              setSelected([])
              setConfirmMode("range")
            }}
            disabled={
              loading ||
              busy ||
              eligibleRows.length === 0
            }
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 size={16} />
            Xóa buổi đã kết thúc
          </button>

        </div>
      </section>

      {/* Session list */}

      <section className="rounded-2xl border border-[#EEEAF2] bg-white p-5 sm:p-6">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <div>
            <h3 className="font-semibold text-gray-800">
              Danh sách buổi dạy
            </h3>

            <p className="mt-1 text-xs text-gray-400">
              Chọn riêng từng buổi cần xóa.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadSessions()}
            disabled={refreshing || loading}
            aria-label="Tải lại danh sách"
            className="rounded-lg border border-gray-200 p-2 text-gray-500 transition hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
          </button>

        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-gray-400">
            Đang tải danh sách buổi dạy...
          </div>
        ) : rangeRows.length === 0 ? (
          <div className="py-12 text-center">
            <Database
              size={28}
              className="mx-auto text-gray-300"
            />

            <p className="mt-3 text-sm font-medium text-gray-600">
              Không có buổi dạy trong khoảng thời gian này.
            </p>

            <p className="mt-1 text-xs text-gray-400">
              Thử chọn khoảng ngày khác.
            </p>
          </div>
        ) : (
          <>
            {/* Select all */}

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">

              <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  disabled={eligibleRows.length === 0}
                  className="h-4 w-4 accent-[#8064A8]"
                />

                Chọn tất cả buổi đủ điều kiện
              </label>

              <span className="text-xs text-gray-400">
                Đã chọn {selectedEligibleIds.length} buổi
              </span>

            </div>

            {/* Sessions */}

            <div className="space-y-2">

              {rangeRows.map((session) => {
                const eligible = canDeleteSession(session)
                const checked = selectedEligibleIds.includes(
                  session.id
                )

                return (
                  <label
                    key={session.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                      eligible
                        ? "border-gray-100 hover:border-[#DCD0EA]"
                        : "cursor-not-allowed border-gray-100 bg-gray-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!eligible}
                      onChange={() => toggleSession(session.id)}
                      className="mt-1 h-4 w-4 accent-[#8064A8]"
                    />

                    <div className="min-w-0 flex-1">

                      <div className="flex flex-wrap items-center gap-2">

                        <span className="text-sm font-semibold text-gray-800">
                          {session.class_name}
                        </span>

                        <span
                          className={`rounded-full px-2 py-1 text-[10px] font-medium ${
                            eligible
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {eligible
                            ? "Đủ điều kiện xóa"
                            : "Được bảo vệ"}
                        </span>

                      </div>

                      <p className="mt-1 text-xs text-gray-500">
                        {formatDate(session.session_date)}
                        {" · "}
                        {session.start_time.slice(0, 5)}
                        {" – "}
                        {session.end_time.slice(0, 5)}
                      </p>

                      {session.location && (
                        <p className="mt-1 text-xs text-gray-400">
                          {session.location}
                        </p>
                      )}

                    </div>
                  </label>
                )
              })}

            </div>

            {/* Delete selected */}

            <div className="mt-5 flex flex-col justify-between gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center">

              <p className="text-xs text-gray-500">
                {selectedEligibleIds.length > 0
                  ? `Đã chọn ${selectedEligibleIds.length} buổi dạy.`
                  : "Chưa chọn buổi dạy nào."}
              </p>

              <button
                type="button"
                onClick={() => setConfirmMode("selected")}
                disabled={
                  busy ||
                  selectedEligibleIds.length === 0
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={16} />
                Xóa đã chọn
              </button>

            </div>
          </>
        )}
      </section>

      {/* Confirmation dialog */}

      {confirmMode && (
        <div className="fixed inset-0 z-80 flex items-center justify-center bg-black/40 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >

            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <Trash2 size={21} />
            </div>

            <h3
              id="delete-dialog-title"
              className="text-lg font-semibold text-gray-900"
            >
              Xác nhận xóa lịch dạy
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              Bạn đang chuẩn bị xóa {deleteCount} buổi dạy.

              {" "}Thao tác này không thể hoàn tác.
              Các khoản thu nhập liên quan vẫn được giữ lại.
            </p>

            <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
              Lịch hôm nay chưa đến giờ và lịch tương lai vẫn được
              database bảo vệ, kể cả khi có thay đổi trạng thái.
            </div>

            <div className="mt-6 flex justify-end gap-2">

              <button
                type="button"
                onClick={() => setConfirmMode(null)}
                disabled={busy}
                className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-600 disabled:opacity-50"
              >
                Hủy
              </button>

              <button
                type="button"
                onClick={() => void executeDelete()}
                disabled={busy}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? "Đang xử lý..." : "Xác nhận xóa"}
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  )
}

/* Small statistic */

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: "gray" | "green" | "amber"
}) {
  const styles = {
    gray: "bg-gray-50 text-gray-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
  }

  return (
    <div className={`rounded-xl p-3 ${styles[tone]}`}>
      <p className="text-xl font-bold">{value}</p>
      <p className="mt-1 text-[11px]">{label}</p>
    </div>
  )
}
