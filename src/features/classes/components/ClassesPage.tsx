import { useMemo, useState } from "react"
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Users,
  MapPin,
  Clock3,
  Wallet,
  BookOpen,
  X,
} from "lucide-react"
import type { YogaClass, ClassType, ClassStatus } from "../types/class"
import { useClasses } from "../hooks/useClasses"

const typeLabels: Record<ClassType, string> = {
  community: "Cộng đồng",
  private: "Cá nhân",
  online: "Trực tuyến",
}

const statusLabels: Record<ClassStatus, string> = {
  active: "Đang hoạt động",
  paused: "Tạm ngưng",
  completed: "Đã kết thúc",
}

const statusColors: Record<ClassStatus, string> = {
  active: "bg-emerald-100 text-emerald-700",
  paused: "bg-amber-100 text-amber-700",
  completed: "bg-gray-100 text-gray-600",
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount)

const initialForm = {
  name: "",
  type: "community" as ClassType,
  location: "",
  duration: 60,
  pricePerSession: 150000,
  startDate: new Date().toLocaleDateString("en-CA"),
  status: "active" as ClassStatus,
  notes: "",
}

export default function ClassesPage() {
  const { classes, setClasses } = useClasses()
  const [search, setSearch] = useState("")
  const [typeFilter, setTypeFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingClassId, setEditingClassId] = useState<string | null>(null)
  const [pendingDeleteClass, setPendingDeleteClass] = useState<YogaClass | null>(null)
  const [form, setForm] = useState(initialForm)

  const filteredClasses = useMemo(() => {
    return classes.filter((item) => {
      const keyword = search.trim().toLowerCase()

      const matchesSearch =
        item.name.toLowerCase().includes(keyword) ||
        item.location.toLowerCase().includes(keyword)

      const matchesType =
        typeFilter === "all" || item.type === typeFilter

      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter

      return matchesSearch && matchesType && matchesStatus
    })
  }, [classes, search, typeFilter, statusFilter])

  const openAddClass = () => {
    setEditingClassId(null)
    setForm(initialForm)
    setIsFormOpen(true)
  }

  const handleEditClass = (item: YogaClass) => {
    setEditingClassId(item.id)
    setForm({
      name: item.name,
      type: item.type,
      location: item.location,
      duration: item.duration,
      pricePerSession: item.pricePerSession,
      startDate: item.startDate,
      status: item.status,
      notes: item.notes,
    })
    setIsFormOpen(true)
  }

  const handleSubmitClass = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const now = new Date().toISOString()

    if (editingClassId) {
      setClasses((current) =>
        current.map((item) =>
          item.id === editingClassId
            ? { ...item, ...form, updatedAt: now }
            : item,
        ),
      )
    } else {
      const newClass: YogaClass = {
        id: crypto.randomUUID(),
        ...form,
        createdAt: now,
        updatedAt: now,
      }

      setClasses((current) => [newClass, ...current])
    }

    setForm(initialForm)
    setEditingClassId(null)
    setIsFormOpen(false)
  }

  const handleDeleteClass = () => {
    if (!pendingDeleteClass) return

    setClasses((current) =>
      current.filter((item) => item.id !== pendingDeleteClass.id),
    )

    setPendingDeleteClass(null)
  }
  const activeCount = classes.filter(
    (item) => item.status === "active",
  ).length

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-sm font-medium text-[#8064A8]">
            QUẢN LÝ GIẢNG DẠY
          </p>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Quản lý lớp học
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Theo dõi thông tin và quản lý các lớp Yoga của bạn.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddClass}
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#8064A8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#705593]"
        >
          <Plus size={18} />
          Thêm lớp học
        </button>
      </section>

      {/* Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Tổng số lớp"
          value={classes.length}
          icon={<BookOpen size={20} />}
        />
        <SummaryCard
          label="Đang hoạt động"
          value={activeCount}
          icon={<Users size={20} />}
        />
        <SummaryCard
          label="Đang tạm ngưng"
          value={classes.filter((item) => item.status === "paused").length}
          icon={<Clock3 size={20} />}
        />
      </section>

      {/* Search and filters */}
      <section className="rounded-2xl border border-[#EEEAF2] bg-white p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_190px_190px]">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo tên lớp hoặc địa điểm..."
              className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 text-sm outline-none transition focus:border-[#8064A8] focus:ring-2 focus:ring-[#8064A8]/10"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="h-11 rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[#8064A8]"
            aria-label="Lọc theo loại lớp"
          >
            <option value="all">Tất cả loại lớp</option>
            <option value="community">Cộng đồng</option>
            <option value="private">Cá nhân</option>
            <option value="online">Trực tuyến</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-11 rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[#8064A8]"
            aria-label="Lọc theo trạng thái"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="paused">Tạm ngưng</option>
            <option value="completed">Đã kết thúc</option>
          </select>
        </div>

        <div className="mt-4 text-xs text-gray-400">
          Hiển thị {filteredClasses.length} / {classes.length} lớp học
        </div>
      </section>

      {/* Class list */}
      {filteredClasses.length > 0 ? (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {filteredClasses.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-[#EEEAF2] bg-white p-5 transition hover:border-[#D8CBE7] hover:shadow-sm"
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1ECF7] text-[#8064A8]">
                  <BookOpen size={21} />
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${statusColors[item.status]}`}
                >
                  {statusLabels[item.status]}
                </span>
              </div>

              <h3 className="text-lg font-semibold text-gray-800">
                {item.name}
              </h3>

              <p className="mt-1 text-xs text-gray-400">
                {typeLabels[item.type]}
              </p>

              <div className="mt-5 space-y-3 border-t border-gray-100 pt-4">
                <InfoRow
                  icon={<MapPin size={16} />}
                  label={item.location}
                />
                <InfoRow
                  icon={<Clock3 size={16} />}
                  label={`${item.duration} phút / buổi`}
                />
                <InfoRow
                  icon={<Wallet size={16} />}
                  label={formatCurrency(item.pricePerSession)}
                />
              </div>

              {item.notes && (
                <p className="mt-4 rounded-lg bg-[#FAF8FC] p-3 text-xs leading-relaxed text-gray-500">
                  {item.notes}
                </p>
              )}
              <div className="mt-5 flex justify-end border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={() => handleEditClass(item)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#DCD3E6] px-3 py-2 text-sm font-medium text-[#8064A8] transition hover:bg-[#F8F5FB]"
                >
                  <Pencil size={15} />
                  Sửa
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDeleteClass(item)}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                >
                  <Trash2 size={15} />
                  Xóa
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCD3E6] bg-white p-8 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F1ECF7] text-[#8064A8]">
            <Search size={22} />
          </div>
          <h3 className="font-semibold">Không tìm thấy lớp học</h3>
          <p className="mt-2 text-sm text-gray-500">
            Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("")
              setTypeFilter("all")
              setStatusFilter("all")
            }}
            className="mt-4 text-sm font-semibold text-[#8064A8] hover:underline"
          >
            Xóa bộ lọc
          </button>
        </section>
      )}

      {pendingDeleteClass && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPendingDeleteClass(null)
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-class-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <Trash2 size={21} />
            </div>

            <h3 id="delete-class-title" className="text-lg font-bold text-gray-900">
              Xác nhận xóa lớp học
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              Bạn có chắc muốn xóa lớp
              {" "}
              <strong className="text-gray-800">
                {pendingDeleteClass.name}
              </strong>
              {" "}không? Thao tác này không thể hoàn tác.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setPendingDeleteClass(null)}
                className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-medium hover:bg-gray-50"
              >
                Hủy
              </button>

              <button
                type="button"
                onClick={handleDeleteClass}
                className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Add class modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsFormOpen(false)
            }
          }}
        >
          <div className="my-auto w-full max-w-xl rounded-2xl bg-white p-5 shadow-xl sm:p-7">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold">{editingClassId ? "Sửa lớp học" : "Thêm lớp học"}</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Nhập thông tin lớp Yoga mới.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
                aria-label="Đóng biểu mẫu"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitClass} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Tên lớp học *
                </label>
                <input
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder="Ví dụ: Power Yoga"
                  className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[#8064A8]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Loại lớp *
                  </label>
                  <select
                    value={form.type}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        type: event.target.value as ClassType,
                      })
                    }
                    className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
                  >
                    <option value="community">Cộng đồng</option>
                    <option value="private">Cá nhân</option>
                    <option value="online">Trực tuyến</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Trạng thái
                  </label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target.value as ClassStatus,
                      })
                    }
                    className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
                  >
                    <option value="active">Đang hoạt động</option>
                    <option value="paused">Tạm ngưng</option>
                    <option value="completed">Đã kết thúc</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Địa điểm *
                </label>
                <input
                  required
                  maxLength={150}
                  value={form.location}
                  onChange={(event) =>
                    setForm({ ...form, location: event.target.value })
                  }
                  placeholder="Tên studio hoặc địa điểm dạy"
                  className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[#8064A8]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Thời lượng (phút) *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    max="480"
                    value={form.duration}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        duration: Number(event.target.value),
                      })
                    }
                    className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Học phí mỗi buổi (VNĐ) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="1000"
                    value={form.pricePerSession}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        pricePerSession: Number(event.target.value),
                      })
                    }
                    className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Ngày bắt đầu *
                </label>
                <input
                  required
                  type="date"
                  value={form.startDate}
                  onChange={(event) =>
                    setForm({ ...form, startDate: event.target.value })
                  }
                  className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Ghi chú
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={form.notes}
                  onChange={(event) =>
                    setForm({ ...form, notes: event.target.value })
                  }
                  placeholder="Thông tin bổ sung về lớp học..."
                  className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#8064A8]"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-medium hover:bg-gray-50"
                >
                  Hủy
                </button>

                <button
                  type="submit"
                  className="rounded-xl bg-[#8064A8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#705593]"
                >
                  {editingClassId ? "Lưu thay đổi" : "Lưu lớp học"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function SummaryCard({
  label,
  value,
  icon,
}: {
  label: string
  value: number
  icon: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-[#EEEAF2] bg-white p-5">
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="mt-2 text-2xl font-bold">{value}</p>
      </div>
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1ECF7] text-[#8064A8]">
        {icon}
      </div>
    </div>
  )
}

function InfoRow({
  icon,
  label,
}: {
  icon: React.ReactNode
  label: string
}) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">
      <span className="shrink-0 text-[#8064A8]">{icon}</span>
      <span className="min-w-0 break-words">{label}</span>
    </div>
  )
}
