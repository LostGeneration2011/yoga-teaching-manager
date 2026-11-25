
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react"

import type { FormEvent, ReactNode } from "react"

import {
  Plus,
  CheckCircle2,
  Clock3,
  TrendingUp,
  RefreshCw,
  AlertTriangle,
} from "lucide-react"

import { supabase } from "../../../lib/supabase"

/* Types */

type IncomeStatus = "pending" | "received" | "cancelled"

type IncomeSource = "session" | "manual"

type IncomeRecord = {
  id: string
  session_id: string | null
  class_name_snapshot: string
  session_date: string
  amount: number
  status: IncomeStatus
  source: IncomeSource
  received_at: string | null
  notes: string | null
  needs_amount_review: boolean
}

/* Helpers */

function getTodayKey(): string {
  const date = new Date()

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString("vi-VN")
}

/* Main component */

export default function IncomePage() {
  const [rows, setRows] = useState<IncomeRecord[]>([])

  const [month, setMonth] = useState(
    getTodayKey().slice(0, 7)
  )

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [showManualForm, setShowManualForm] = useState(false)

  const [name, setName] = useState("")
  const [date, setDate] = useState(getTodayKey())
  const [amount, setAmount] = useState("")
  const [notes, setNotes] = useState("")

  const [saving, setSaving] = useState(false)
  const [processingId, setProcessingId] = useState<string | null>(null)

  /* Load income records */

  const loadIncome = useCallback(async () => {
    setRefreshing(true)
    setError("")

    const { data, error } = await supabase
      .from("income_records")
      .select(
        "id,session_id,class_name_snapshot,session_date,amount,status,source,received_at,notes,needs_amount_review"
      )
      .order("session_date", { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setRows((data ?? []) as IncomeRecord[])
    }

    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => {
    let active = true

    async function fetchIncome() {
      const { data, error } = await supabase
        .from("income_records")
        .select(
          "id,session_id,class_name_snapshot,session_date,amount,status,source,received_at,notes,needs_amount_review"
        )
        .order("session_date", { ascending: false })

      if (!active) return

      if (error) {
        setError(error.message)
      } else {
        setRows((data ?? []) as IncomeRecord[])
      }

      setLoading(false)
    }

    void fetchIncome()

    return () => {
      active = false
    }
  }, [])

  /* Filter by month */

  const visibleRows = useMemo(() => {
    return rows.filter((record) =>
      record.session_date.startsWith(month)
    )
  }, [rows, month])

  /* Calculate totals */

  const receivedRows = visibleRows.filter(
    (record) => record.status === "received"
  )

  const pendingRows = visibleRows.filter(
    (record) => record.status === "pending"
  )

  const cancelledRows = visibleRows.filter(
    (record) => record.status === "cancelled"
  )

  const receivedTotal = receivedRows.reduce(
    (total, record) => total + Number(record.amount),
    0
  )

  const pendingTotal = pendingRows.reduce(
    (total, record) => total + Number(record.amount),
    0
  )

  const totalIncome = receivedTotal + pendingTotal

  const reviewCount = visibleRows.filter(
    (record) => record.needs_amount_review
  ).length

  /* Confirm received income */

  async function confirmReceived(id: string) {
    setProcessingId(id)
    setError("")
    setSuccess("")

    const { error } = await supabase
      .from("income_records")
      .update({
        status: "received",
        received_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("status", "pending")

    setProcessingId(null)

    if (error) {
      setError(error.message)
      return
    }

    setSuccess("Đã xác nhận khoản thu.")
    await loadIncome()
  }

  /* Add manual income */

  async function addManualIncome(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError("")
    setSuccess("")

    const value = Number(amount)

    if (!name.trim()) {
      setError("Vui lòng nhập tên khoản thu.")
      return
    }

    if (!date) {
      setError("Vui lòng chọn ngày nhận.")
      return
    }

    if (!Number.isFinite(value) || value <= 0) {
      setError("Số tiền phải lớn hơn 0.")
      return
    }

    setSaving(true)

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setError("Phiên đăng nhập đã hết hạn.")
      setSaving(false)
      return
    }

    const { error } = await supabase
      .from("income_records")
      .insert({
        user_id: user.id,
        class_name_snapshot: name.trim(),
        session_date: date,
        amount: value,
        status: "received",
        source: "manual",
        received_at: new Date().toISOString(),
        notes: notes.trim() || null,
        needs_amount_review: false,
      })

    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }

    setName("")
    setDate(getTodayKey())
    setAmount("")
    setNotes("")
    setShowManualForm(false)

    setSuccess("Đã thêm khoản thu thành công.")

    await loadIncome()
  }

  /* Render */

  return (
    <div className="space-y-6">

      {/* Header */}

      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-sm font-medium text-[#8064A8]">
            QUẢN LÝ TÀI CHÍNH
          </p>

          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Thu nhập
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Theo dõi khoản thu dự kiến và tiền thực nhận.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Chọn tháng"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="rounded-xl border border-[#E8E2EF] bg-white px-3 py-2.5 text-sm"
          />

          <button
            type="button"
            onClick={() => setShowManualForm((value) => !value)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#8064A8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#705593]"
          >
            <Plus size={17} />
            Thêm khoản thu
          </button>
        </div>
      </section>

      {/* Feedback */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {success}
        </div>
      )}

      {/* Summary cards */}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

        <SummaryCard
          title="Đã nhận"
          value={formatCurrency(receivedTotal)}
          description={`${receivedRows.length} khoản đã nhận`}
          icon={<CheckCircle2 size={20} />}
          tone="green"
        />

        <SummaryCard
          title="Dự kiến"
          value={formatCurrency(pendingTotal)}
          description={`${pendingRows.length} khoản chưa nhận`}
          icon={<Clock3 size={20} />}
          tone="purple"
        />

        <SummaryCard
          title="Tổng thu nhập"
          value={formatCurrency(totalIncome)}
          description="Đã nhận + dự kiến"
          icon={<TrendingUp size={20} />}
          tone="blue"
        />

      </section>

      {/* Manual income form */}

      {showManualForm && (
        <form
          onSubmit={addManualIncome}
          className="space-y-5 rounded-2xl border border-[#EEEAF2] bg-white p-5 sm:p-6"
        >
          <div>
            <h3 className="font-semibold text-gray-800">
              Thêm khoản thu thủ công
            </h3>

            <p className="mt-1 text-xs text-gray-400">
              Dùng cho workshop, dạy riêng hoặc các khoản thu khác.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

            <FormField label="Tên khoản thu">
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ví dụ: Dạy workshop"
                className="income-input"
              />
            </FormField>

            <FormField label="Ngày nhận">
              <input
                required
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="income-input"
              />
            </FormField>

            <FormField label="Số tiền (VNĐ)">
              <input
                required
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="500000"
                className="income-input"
              />
            </FormField>

            <FormField label="Ghi chú">
              <input
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Không bắt buộc"
                className="income-input"
              />
            </FormField>

          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#8064A8] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "Lưu khoản thu"}
            </button>

            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm text-gray-600"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {/* Historical amount warning */}

      {reviewCount > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle size={19} className="mt-0.5 shrink-0" />

          <div>
            <p className="text-sm font-semibold">
              Có {reviewCount} khoản thu cần kiểm tra số tiền
            </p>

            <p className="mt-1 text-xs leading-relaxed">
              Một số khoản thu lịch sử được ước tính từ giá lớp hiện tại.
              Hãy đối chiếu lại trước khi sử dụng làm báo cáo chính thức.
            </p>
          </div>
        </div>
      )}

      {/* Income records */}

      <section className="rounded-2xl border border-[#EEEAF2] bg-white p-5 sm:p-6">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-800">
              Chi tiết thu nhập
            </h3>

            <p className="mt-1 text-xs text-gray-400">
              Tháng {month}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-500">
              {visibleRows.length} khoản
            </span>

            <button
              type="button"
              onClick={() => void loadIncome()}
              disabled={refreshing}
              aria-label="Tải lại dữ liệu"
              className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-gray-400">
            Đang tải dữ liệu thu nhập...
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="py-12 text-center">
            <WalletEmpty />

            <p className="mt-3 text-sm font-medium text-gray-600">
              Chưa có khoản thu nào trong tháng này.
            </p>

            <p className="mt-1 text-xs text-gray-400">
              Các khoản thu từ lịch dạy sẽ xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <div className="space-y-3">

            {visibleRows.map((record) => (
              <IncomeItem
                key={record.id}
                record={record}
                processing={processingId === record.id}
                onConfirm={() => void confirmReceived(record.id)}
              />
            ))}

          </div>
        )}

        {!loading && cancelledRows.length > 0 && (
          <p className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-400">
            Có {cancelledRows.length} khoản thu đã hủy, không tính vào tổng thu nhập.
          </p>
        )}

      </section>
    </div>
  )
}

/* Income item */

function IncomeItem({
  record,
  processing,
  onConfirm,
}: {
  record: IncomeRecord
  processing: boolean
  onConfirm: () => void
}) {
  const statusStyles: Record<IncomeStatus, string> = {
    received: "bg-emerald-50 text-emerald-700",
    pending: "bg-amber-50 text-amber-700",
    cancelled: "bg-gray-100 text-gray-500",
  }

  const statusLabels: Record<IncomeStatus, string> = {
    received: "Đã nhận",
    pending: "Dự kiến",
    cancelled: "Đã hủy",
  }

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-gray-100 p-4 sm:flex-row sm:items-center">

      <div className="min-w-0 flex-1">

        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-semibold text-gray-800">
            {record.class_name_snapshot || "Khoản thu"}
          </h4>

          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusStyles[record.status]}`}
          >
            {statusLabels[record.status]}
          </span>

          {record.source === "manual" && (
            <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[11px] text-sky-700">
              Thủ công
            </span>
          )}

          {!record.session_id && record.source === "session" && (
            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] text-gray-600">
              Buổi dạy đã xóa
            </span>
          )}
        </div>

        <p className="mt-1 text-xs text-gray-400">
          {formatDate(record.session_date)}
          {record.notes ? ` · ${record.notes}` : ""}
        </p>

        {record.needs_amount_review && (
          <p className="mt-2 text-xs font-medium text-amber-700">
            Số tiền lịch sử cần kiểm tra lại.
          </p>
        )}

      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">

        <strong className="text-base text-gray-800">
          {formatCurrency(Number(record.amount))}
        </strong>

        {record.status === "pending" && (
          <button
            type="button"
            onClick={onConfirm}
            disabled={processing}
            className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
          >
            {processing ? "Đang xử lý..." : "Xác nhận đã nhận"}
          </button>
        )}

      </div>
    </article>
  )
}

/* Summary card */

function SummaryCard({
  title,
  value,
  description,
  icon,
  tone,
}: {
  title: string
  value: string
  description: string
  icon: ReactNode
  tone: "green" | "purple" | "blue"
}) {
  const tones = {
    green: "bg-emerald-50 text-emerald-700",
    purple: "bg-violet-50 text-violet-700",
    blue: "bg-sky-50 text-sky-700",
  }

  return (
    <div className="rounded-2xl border border-[#EEEAF2] bg-white p-5">

      <div className="mb-5 flex items-center justify-between gap-2">
        <p className="text-sm text-gray-500">
          {title}
        </p>

        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}
        >
          {icon}
        </span>
      </div>

      <p className="break-words text-xl font-bold tracking-tight text-gray-800">
        {value}
      </p>

      <p className="mt-1 text-xs text-gray-400">
        {description}
      </p>

    </div>
  )
}

/* Form field */

function FormField({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-gray-600">
        {label}
      </span>

      {children}
    </label>
  )
}

/* Empty state icon */

function WalletEmpty() {
  return (
    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-violet-500">
      <TrendingUp size={23} />
    </div>
  )
}
