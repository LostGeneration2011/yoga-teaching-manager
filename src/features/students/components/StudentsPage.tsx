
import { useCallback, useEffect, useMemo, useState } from "react"
import type { FormEvent, ReactNode } from "react"
import {
  Search,
  Plus,
  UserRound,
  UserCheck,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  Clock3,
  Phone,
  Users,
  CheckCircle2,
  AlertCircle,
  CalendarCheck,
  BookOpen,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from "lucide-react"

import { supabase } from "../../../lib/supabase"

type StudentStatus = "active" | "paused"
type Tab = "students" | "checkin" | "packages"
type RenewMode = "same" | "new"

interface Student {
  id: string
  user_id: string
  full_name: string
  phone: string
  notes: string
  status: StudentStatus
  created_at: string
  updated_at: string
}

interface StudentPackage {
  id: string
  user_id: string
  student_id: string
  class_name: string
  notes: string
  total_sessions: number
  used_sessions: number
  created_at: string
  updated_at: string
}

interface Checkin {
  id: string
  user_id: string
  student_id: string
  package_id: string
  checked_in_at: string
  notes: string
}

interface StudentForm {
  full_name: string
  phone: string
  notes: string
  status: StudentStatus
}

interface PackageForm {
  class_name: string
  notes: string
  total_sessions: string
}

const inputClass =
  "w-full rounded-xl border border-[#E7E1EC] bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#8064A8] focus:ring-2 focus:ring-[#8064A8]/10"

const labelClass =
  "mb-1.5 block text-xs font-semibold text-gray-600"

const emptyStudentForm: StudentForm = {
  full_name: "",
  phone: "",
  notes: "",
  status: "active",
}

const emptyPackageForm: PackageForm = {
  class_name: "",
  notes: "",
  total_sessions: "",
}

function getTodayKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value))
}

function getRemaining(pkg: StudentPackage) {
  return Math.max(0, pkg.total_sessions - pkg.used_sessions)
}

export default function StudentsPage() {
  const [tab, setTab] = useState<Tab>("students")

  const [students, setStudents] = useState<Student[]>([])
  const [packages, setPackages] = useState<StudentPackage[]>([])
  const [checkins, setCheckins] = useState<Checkin[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [search, setSearch] = useState("")

  const [studentModal, setStudentModal] = useState(false)
  const [packageModal, setPackageModal] = useState(false)
  const [adjustModal, setAdjustModal] = useState(false)

  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [packageStudent, setPackageStudent] = useState<Student | null>(null)
  const [renewMode, setRenewMode] = useState<RenewMode>("same")
  const [adjustPackage, setAdjustPackage] = useState<StudentPackage | null>(null)

  const [studentForm, setStudentForm] =
    useState<StudentForm>({ ...emptyStudentForm })

  const [packageForm, setPackageForm] =
    useState<PackageForm>({ ...emptyPackageForm })

  const [adjustRemaining, setAdjustRemaining] = useState("")
  const [adjustReason, setAdjustReason] = useState("")

  const [checkinNotes, setCheckinNotes] = useState("")
  const [expandedHistoryStudents, setExpandedHistoryStudents] =
    useState<Set<string>>(() => new Set())

  const loadData = useCallback(async () => {
    

    try {
      const [studentsResult, packagesResult, checkinsResult] =
        await Promise.all([
          supabase
            .from("students")
            .select("*")
            .order("created_at", { ascending: false }),

          supabase
            .from("student_packages")
            .select("*")
            .order("created_at", { ascending: false }),

          supabase
            .from("student_checkins")
            .select("*")
            .order("checked_in_at", { ascending: false })
            .limit(100),
        ])

      if (studentsResult.error) throw studentsResult.error
      if (packagesResult.error) throw packagesResult.error
      if (checkinsResult.error) throw checkinsResult.error

      setStudents((studentsResult.data ?? []) as Student[])
      setPackages((packagesResult.data ?? []) as StudentPackage[])
      setCheckins((checkinsResult.data ?? []) as Checkin[])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể tải dữ liệu học viên."
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadData()
    }, 0)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [loadData])

  const filteredStudents = useMemo(() => {
    const keyword = search.trim().toLowerCase()

    if (!keyword) return students

    return students.filter((student) =>
      `${student.full_name} ${student.phone}`
        .toLowerCase()
        .includes(keyword)
    )
  }, [students, search])

  const groupedCheckinHistory = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    const groups = new Map<string, Checkin[]>()

    for (const checkin of checkins) {
      const current = groups.get(checkin.student_id) ?? []
      current.push(checkin)
      groups.set(checkin.student_id, current)
    }

    return Array.from(groups.entries())
      .map(([studentId, items]) => {
        const student = students.find((item) => item.id === studentId)
        const latestCheckin = items[0]
        const latestPackage = packages.find(
          (item) => item.id === latestCheckin.package_id
        )

        return {
          studentId,
          student,
          items,
          latestCheckin,
          latestPackage,
        }
      })
      .filter(({ student }) =>
        !keyword ||
        `${student?.full_name ?? ""} ${student?.phone ?? ""}`
          .toLowerCase()
          .includes(keyword)
      )
      .sort(
        (a, b) =>
          new Date(b.latestCheckin.checked_in_at).getTime() -
          new Date(a.latestCheckin.checked_in_at).getTime()
      )
  }, [checkins, students, packages, search])

  function toggleHistoryStudent(studentId: string) {
    setExpandedHistoryStudents((current) => {
      const next = new Set(current)
      if (next.has(studentId)) next.delete(studentId)
      else next.add(studentId)
      return next
    })
  }

  const activeCount = students.filter(
    (student) => student.status === "active"
  ).length

  const todayCount = checkins.filter(
    (checkin) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(checkin.checked_in_at)) === getTodayKey()
  ).length

  function getStudentPackage(studentId: string) {
    return packages.find((pkg) => pkg.student_id === studentId) ?? null
  }

  function openNewStudent() {
    setEditingStudent(null)
    setStudentForm({ ...emptyStudentForm })
    setStudentModal(true)
    setError("")
  }

  function openEditStudent(student: Student) {
    setEditingStudent(student)

    setStudentForm({
      full_name: student.full_name,
      phone: student.phone ?? "",
      notes: student.notes ?? "",
      status: student.status,
    })

    setStudentModal(true)
    setError("")
  }

  async function saveStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const fullName = studentForm.full_name.trim()

    if (!fullName) {
      setError("Vui lòng nhập họ và tên học viên.")
      return
    }

    setSaving(true)
    setError("")

    try {
      if (editingStudent) {
        const { error: updateError } = await supabase
          .from("students")
          .update({
            full_name: fullName,
            phone: studentForm.phone.trim(),
            notes: studentForm.notes.trim(),
            status: studentForm.status,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingStudent.id)

        if (updateError) throw updateError

        setNotice("Đã cập nhật thông tin học viên.")
      } else {
        const { data: authData, error: authError } =
          await supabase.auth.getUser()

        if (authError) throw authError

        const user = authData.user

        if (!user) {
          throw new Error("Phiên đăng nhập không hợp lệ.")
        }

        const { error: insertError } = await supabase
          .from("students")
          .insert({
            user_id: user.id,
            full_name: fullName,
            phone: studentForm.phone.trim(),
            notes: studentForm.notes.trim(),
            status: studentForm.status,
          })

        if (insertError) throw insertError

        setNotice("Đã thêm học viên mới.")
      }

      setStudentModal(false)
      await loadData()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể lưu thông tin học viên."
      )
    } finally {
      setSaving(false)
    }
  }

  async function deleteStudent(student: Student) {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa học viên "${student.full_name}"?\n\nToàn bộ gói/lớp, Check-in và lịch sử điều chỉnh của học viên này cũng sẽ bị xóa. Thao tác không thể hoàn tác.`
    )

    if (!confirmed) return

    setError("")
    setSaving(true)

    try {
      const { error: deleteError } = await supabase
        .from("students")
        .delete()
        .eq("id", student.id)

      if (deleteError) throw deleteError

      setNotice("Đã xóa học viên và dữ liệu liên quan.")
      await loadData()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể xóa học viên."
      )
    } finally {
      setSaving(false)
    }
  }

  function openPackage(student: Student) {
    const currentPackage = getStudentPackage(student.id)

    setPackageStudent(student)
    setRenewMode("same")

    if (currentPackage) {
      setPackageForm({
        class_name: currentPackage.class_name,
        notes: currentPackage.notes,
        total_sessions: "",
      })
    } else {
      setPackageForm({ ...emptyPackageForm })
    }

    setPackageModal(true)
    setError("")
  }

  async function savePackage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!packageStudent) return

    const totalSessions = Number(packageForm.total_sessions)

    if (!Number.isInteger(totalSessions) || totalSessions < 1) {
      setError("Số buổi mới phải là số nguyên lớn hơn 0.")
      return
    }

    const currentPackage = getStudentPackage(packageStudent.id)

    setSaving(true)
    setError("")

    try {
      if (currentPackage) {
        const { error: renewError } = await supabase.rpc(
          "renew_student_package",
          {
            p_student_id: packageStudent.id,
            p_mode: renewMode,
            p_total_sessions: totalSessions,
            p_class_name:
              renewMode === "new"
                ? packageForm.class_name.trim()
                : null,
            p_notes:
              renewMode === "new"
                ? packageForm.notes.trim()
                : null,
          }
        )

        if (renewError) throw renewError

        setNotice(
          renewMode === "same"
            ? "Đã Renew. Thông tin lớp và ghi chú được giữ lại; lịch sử gói cũ đã được xóa."
            : "Đã Renew hoàn toàn mới. Lịch sử gói cũ đã được xóa."
        )
      } else {
        if (!packageForm.class_name.trim()) {
          throw new Error("Vui lòng nhập tên gói/lớp.")
        }

        const { data: authData, error: authError } =
          await supabase.auth.getUser()

        if (authError) throw authError

        const user = authData.user

        if (!user) {
          throw new Error("Phiên đăng nhập không hợp lệ.")
        }

        const { error: insertError } = await supabase
          .from("student_packages")
          .insert({
            user_id: user.id,
            student_id: packageStudent.id,
            class_name: packageForm.class_name.trim(),
            notes: packageForm.notes.trim(),
            total_sessions: totalSessions,
            used_sessions: 0,
          })

        if (insertError) throw insertError

        setNotice("Đã tạo thông tin gói/lớp đầu tiên cho học viên.")
      }

      setPackageModal(false)
      await loadData()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể tạo hoặc Renew gói/lớp."
      )
    } finally {
      setSaving(false)
    }
  }

  async function submitCheckin(studentId: string) {
    const student = students.find((item) => item.id === studentId)

    if (!student || student.status !== "active") {
      setError("Học viên không ở trạng thái hoạt động.")
      return
    }

    const currentPackage = getStudentPackage(studentId)

    if (!currentPackage) {
      setError("Học viên chưa có thông tin gói/lớp.")
      return
    }

    if (getRemaining(currentPackage) <= 0) {
      setError("Học viên đã sử dụng hết số buổi.")
      return
    }

    setSaving(true)
    setError("")
    setNotice("")

    try {
      const { error: checkinError } = await supabase.rpc(
        "checkin_student",
        {
          p_student_id: studentId,
          p_notes: checkinNotes.trim(),
        }
      )

      if (checkinError) throw checkinError

      setNotice(
        `Check-in thành công cho ${student.full_name}. Hệ thống đã ghi thời gian và trừ 1 buổi.`
      )

      setCheckinNotes("")
      await loadData()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Check-in không thành công."
      )
    } finally {
      setSaving(false)
    }
  }


  async function undoCheckin(checkin: Checkin, studentName: string) {
    const confirmed = window.confirm(
      `Bạn có chắc muốn hoàn tác lượt Check-in của "${studentName}" lúc ${formatDateTime(checkin.checked_in_at)}?\n\nHệ thống sẽ xóa lượt ghi nhận này, giảm số buổi đã sử dụng 1 và hoàn lại 1 buổi.`
    )

    if (!confirmed) return

    const reason = window.prompt(
      "Lý do hoàn tác (không bắt buộc):",
      "Bấm nhầm Check-in"
    )

    if (reason === null) return

    setSaving(true)
    setError("")
    setNotice("")

    try {
      const { error: undoError } = await supabase.rpc(
        "undo_student_checkin",
        {
          p_checkin_id: checkin.id,
          p_reason: reason.trim(),
        }
      )

      if (undoError) throw undoError

      setNotice(`Đã hoàn tác lượt Check-in của ${studentName} và hoàn lại 1 buổi.`)
      await loadData()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể hoàn tác lượt Check-in."
      )
    } finally {
      setSaving(false)
    }
  }

  function openAdjustment(pkg: StudentPackage) {
    setAdjustPackage(pkg)
    setAdjustRemaining(String(getRemaining(pkg)))
    setAdjustReason("")
    setAdjustModal(true)
    setError("")
  }

  async function saveAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!adjustPackage) return

    const newRemaining = Number(adjustRemaining)

    if (!Number.isInteger(newRemaining) || newRemaining < 0) {
      setError("Số buổi còn lại phải là số nguyên từ 0 trở lên.")
      return
    }

    setSaving(true)
    setError("")

    try {
      const { error: adjustmentError } = await supabase.rpc(
        "adjust_student_remaining_sessions",
        {
          p_student_id: adjustPackage.student_id,
          p_new_remaining: newRemaining,
          p_reason: adjustReason.trim(),
        }
      )

      if (adjustmentError) throw adjustmentError

      setAdjustModal(false)
      setNotice("Đã cập nhật số buổi còn lại.")
      await loadData()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể điều chỉnh số buổi."
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center text-sm text-gray-500">
        Đang tải dữ liệu học viên...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span className="min-w-0 flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Đóng thông báo lỗi"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 size={17} className="shrink-0" />
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Đóng thông báo"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Thống kê */}
      <section className="grid gap-3 sm:grid-cols-3">
        <Metric
          icon={<Users size={19} />}
          label="Tổng học viên"
          value={String(students.length)}
        />

        <Metric
          icon={<UserRound size={19} />}
          label="Đang hoạt động"
          value={String(activeCount)}
        />

        <Metric
          icon={<UserCheck size={19} />}
          label="Check-in hôm nay"
          value={String(todayCount)}
        />
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap rounded-xl border border-[#E9E3EF] bg-white p-1">
          {(
            [
              { id: "students", label: "Học viên" },
              { id: "checkin", label: "Check-in" },
              { id: "packages", label: "Gói / Lớp" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                tab === item.id
                  ? "bg-[#8064A8] text-white"
                  : "text-gray-500 hover:bg-gray-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "students" && (
          <button
            type="button"
            onClick={openNewStudent}
            className="inline-flex items-center gap-2 rounded-xl bg-[#8064A8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#705593]"
          >
            <Plus size={17} />
            Thêm học viên
          </button>
        )}
      </div>

      {/* Danh sách học viên */}
      {tab === "students" && (
        <section className="space-y-4">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo tên hoặc số điện thoại..."
              className={`${inputClass} pl-10`}
            />
          </div>

          {filteredStudents.length === 0 ? (
            <Empty
              text={
                students.length === 0
                  ? "Chưa có học viên. Hãy thêm học viên đầu tiên."
                  : "Không tìm thấy học viên phù hợp."
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredStudents.map((student) => {
                const pkg = getStudentPackage(student.id)
                const remaining = pkg ? getRemaining(pkg) : 0

                return (
                  <article
                    key={student.id}
                    className="rounded-2xl border border-[#EEEAF2] bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F1ECF7] text-[#8064A8]">
                          <UserRound size={21} />
                        </div>

                        <div className="min-w-0">
                          <h3 className="truncate font-semibold text-gray-800">
                            {student.full_name}
                          </h3>

                          <p className="mt-0.5 text-xs text-gray-400">
                            {student.status === "active"
                              ? "Đang hoạt động"
                              : "Tạm dừng"}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          student.status === "active"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {student.status === "active"
                          ? "Hoạt động"
                          : "Tạm dừng"}
                      </span>
                    </div>

                    {student.phone && (
                      <p className="mt-4 flex items-center gap-2 text-sm text-gray-500">
                        <Phone size={14} />
                        {student.phone}
                      </p>
                    )}

                    {student.notes && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-gray-400">
                        {student.notes}
                      </p>
                    )}

                    <div className="mt-4 rounded-xl bg-[#FAF8FC] p-3">
                      {pkg ? (
                        <>
                          <p className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                            <BookOpen size={15} className="text-[#8064A8]" />
                            {pkg.class_name || "Chưa nhập tên lớp"}
                          </p>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-xs text-gray-500">
                              Đã dùng {pkg.used_sessions} /{" "}
                              {pkg.total_sessions} buổi
                            </span>

                            <span
                              className={`text-xs font-semibold ${
                                remaining > 0
                                  ? "text-[#8064A8]"
                                  : "text-red-600"
                              }`}
                            >
                              Còn {remaining} buổi
                            </span>
                          </div>

                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200">
                            <div
                              className="h-full rounded-full bg-[#8064A8] transition-all"
                              style={{
                                width: `${
                                  pkg.total_sessions > 0
                                    ? Math.min(
                                        100,
                                        (pkg.used_sessions /
                                          pkg.total_sessions) *
                                          100
                                      )
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-amber-700">
                          Chưa có thông tin gói/lớp.
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTab("checkin")
                          setSearch(student.full_name)
                          setError("")
                        }}
                        disabled={
                          student.status !== "active" ||
                          !pkg ||
                          remaining <= 0
                        }
                        className="rounded-lg bg-[#F1ECF7] px-3 py-2 text-xs font-semibold text-[#8064A8] transition hover:bg-[#E9E0F2] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Check-in
                      </button>

                      <button
                        type="button"
                        onClick={() => openPackage(student)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E7E1EC] px-3 py-2 text-xs font-semibold text-gray-600 transition hover:bg-gray-50"
                      >
                        <RefreshCw size={13} />
                        {pkg ? "Renew" : "Tạo gói/lớp"}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditStudent(student)}
                        className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100"
                        aria-label="Sửa học viên"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteStudent(student)}
                        disabled={saving}
                        className="rounded-lg p-2 text-red-500 transition hover:bg-red-50 disabled:opacity-40"
                        aria-label="Xóa học viên"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Check-in */}
      {tab === "checkin" && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#EEEAF2] bg-white p-5">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-xl bg-[#F1ECF7] p-2.5 text-[#8064A8]">
                <UserCheck size={20} />
              </div>

              <div>
                <h2 className="font-semibold text-gray-800">
                  Danh sách Check-in
                </h2>

                <p className="text-xs text-gray-500">
                  Chọn nút Check-in ngay trên từng học viên. Thời gian được ghi nhận tự động.
                </p>
              </div>
            </div>

            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm học viên theo tên hoặc số điện thoại..."
                className={`${inputClass} pl-10`}
              />
            </div>

            <label className={`${labelClass} mt-4`}>
              Ghi chú cho lượt Check-in (không bắt buộc)
            </label>

            <textarea
              rows={2}
              value={checkinNotes}
              onChange={(event) => setCheckinNotes(event.target.value)}
              className={inputClass}
              placeholder="Ghi chú này áp dụng cho lượt Check-in tiếp theo..."
            />

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-[#DCD3E6] p-3 text-xs text-gray-500">
              <Clock3 size={15} />
              Thời gian hiện tại:{" "}
              {new Date().toLocaleString("vi-VN", {
                timeZone: "Asia/Ho_Chi_Minh",
              })}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-gray-800">
                Học viên đang hoạt động
              </h3>
              <span className="text-xs text-gray-400">
                {students.filter((student) => student.status === "active").length} học viên
              </span>
            </div>

            {filteredStudents.filter((student) => student.status === "active").length === 0 ? (
              <Empty
                text={
                  students.filter((student) => student.status === "active").length === 0
                    ? "Chưa có học viên đang hoạt động."
                    : "Không tìm thấy học viên phù hợp."
                }
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredStudents
                  .filter((student) => student.status === "active")
                  .map((student) => {
                    const pkg = getStudentPackage(student.id)
                    const remaining = pkg ? getRemaining(pkg) : 0
                    const exhausted = Boolean(pkg) && remaining <= 0

                    return (
                      <article
                        key={student.id}
                        className="rounded-2xl border border-[#EEEAF2] bg-white p-4"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1ECF7] text-[#8064A8]">
                            <UserRound size={19} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <h4 className="truncate font-semibold text-gray-800">
                              {student.full_name}
                            </h4>
                            {student.phone && (
                              <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                                <Phone size={12} />
                                {student.phone}
                              </p>
                            )}
                          </div>
                        </div>

                        {pkg ? (
                          <div className="mt-4 rounded-xl bg-[#FAF8FC] p-3">
                            <p className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                              <BookOpen size={14} className="shrink-0 text-[#8064A8]" />
                              <span className="truncate">
                                {pkg.class_name || "Chưa nhập tên lớp"}
                              </span>
                            </p>

                            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                              <span className="text-gray-500">
                                Đã học {pkg.used_sessions}/{pkg.total_sessions}
                              </span>
                              <span
                                className={`font-semibold ${
                                  remaining > 0 ? "text-[#8064A8]" : "text-red-600"
                                }`}
                              >
                                Còn {remaining} buổi
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
                            Học viên chưa có gói/lớp.
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={saving || !pkg || exhausted}
                          onClick={() => void submitCheckin(student.id)}
                          className="mt-4 w-full rounded-xl bg-[#8064A8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#705593] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
                        >
                          {saving
                            ? "Đang ghi nhận..."
                            : !pkg
                              ? "Chưa có gói/lớp"
                              : exhausted
                                ? "Đã hết buổi"
                                : "Check-in"}
                        </button>
                      </article>
                    )
                  })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#EEEAF2] bg-white p-5">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-gray-800">
                  Lịch sử Check-in
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  100 lượt gần nhất của các gói hiện tại
                </p>
              </div>

              <CalendarCheck size={20} className="text-[#8064A8]" />
            </div>

            {groupedCheckinHistory.length === 0 ? (
              <Empty
                text={
                  checkins.length === 0
                    ? "Chưa có lượt Check-in nào."
                    : "Không tìm thấy lịch sử của học viên này."
                }
              />
            ) : (
              <div className="space-y-3">
                {groupedCheckinHistory.map((group) => {
                  const isExpanded = expandedHistoryStudents.has(
                    group.studentId
                  )

                  return (
                    <article
                      key={group.studentId}
                      className="overflow-hidden rounded-xl border border-[#EEEAF2] bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => toggleHistoryStudent(group.studentId)}
                        aria-expanded={isExpanded}
                        className="flex w-full items-center justify-between gap-3 p-3 text-left transition hover:bg-[#FAF8FC]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-gray-800">
                              {group.student?.full_name ?? "Học viên"}
                            </p>
                            <span className="rounded-full bg-[#F1ECF7] px-2 py-0.5 text-[11px] font-semibold text-[#8064A8]">
                              {group.items.length} lượt
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs text-gray-500">
                            {group.latestPackage?.class_name ?? "Gói/lớp"}
                            {" · Lần gần nhất: "}
                            {formatDateTime(group.latestCheckin.checked_in_at)}
                          </p>
                        </div>
                        {isExpanded ? (
                          <ChevronUp
                            size={18}
                            className="shrink-0 text-gray-400"
                          />
                        ) : (
                          <ChevronDown
                            size={18}
                            className="shrink-0 text-gray-400"
                          />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="border-t border-[#F0ECF3] px-3">
                          {group.items.map((checkin) => {
                            const pkg = packages.find(
                              (item) => item.id === checkin.package_id
                            )

                            return (
                              <div
                                key={checkin.id}
                                className="flex items-start justify-between gap-3 border-b border-[#F0ECF3] py-3 last:border-0"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium text-gray-800">
                                    {formatDateTime(checkin.checked_in_at)}
                                  </p>
                                  <p className="mt-1 text-xs text-gray-500">
                                    {pkg?.class_name ?? "Gói/lớp"}
                                  </p>
                                  {checkin.notes && (
                                    <p className="mt-1 whitespace-pre-wrap text-xs text-gray-400">
                                      {checkin.notes}
                                    </p>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  disabled={saving || !pkg}
                                  onClick={() =>
                                    void undoCheckin(
                                      checkin,
                                      group.student?.full_name ?? "Học viên"
                                    )
                                  }
                                  className="shrink-0 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  Hoàn tác
                                </button>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Danh sách gói/lớp */}
      {tab === "packages" && (
        <section className="overflow-hidden rounded-2xl border border-[#EEEAF2] bg-white">
          <div className="border-b border-[#F0ECF3] p-4">
            <h2 className="font-semibold text-gray-800">
              Thông tin gói / lớp hiện tại
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Tên lớp, ghi chú và số buổi do bạn tự nhập.
            </p>
          </div>

          {packages.length === 0 ? (
            <Empty text="Chưa có thông tin gói/lớp nào." />
          ) : (
            <div className="divide-y divide-[#F0ECF3]">
              {packages.map((pkg) => {
                const student = students.find(
                  (item) => item.id === pkg.student_id
                )

                const remaining = getRemaining(pkg)

                return (
                  <div
                    key={pkg.id}
                    className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-800">
                        {student?.full_name ?? "Học viên"}
                      </p>

                      <p className="mt-1 text-sm text-[#8064A8]">
                        {pkg.class_name || "Chưa nhập tên lớp"}
                      </p>

                      {pkg.notes && (
                        <p className="mt-1 whitespace-pre-wrap text-xs text-gray-400">
                          {pkg.notes}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-gray-500">
                        Đã dùng {pkg.used_sessions} /{" "}
                        {pkg.total_sessions} buổi
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`text-sm font-semibold ${
                          remaining > 0
                            ? "text-[#8064A8]"
                            : "text-red-600"
                        }`}
                      >
                        Còn {remaining} buổi
                      </span>

                      <button
                        type="button"
                        onClick={() => openAdjustment(pkg)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E1EC] px-3 py-2 text-xs font-semibold text-gray-600 transition hover:bg-gray-50"
                      >
                        <SlidersHorizontal size={14} />
                        Điều chỉnh buổi
                      </button>

                      {student && (
                        <button
                          type="button"
                          onClick={() => openPackage(student)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F1ECF7] px-3 py-2 text-xs font-semibold text-[#8064A8] transition hover:bg-[#E9E0F2]"
                        >
                          <RefreshCw size={14} />
                          Renew
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Modal học viên */}
      {studentModal && (
        <Modal
          title={editingStudent ? "Cập nhật học viên" : "Thêm học viên"}
          onClose={() => setStudentModal(false)}
        >
          <form onSubmit={(event) => void saveStudent(event)} className="space-y-4">
            <Field label="Họ và tên *">
              <input
                required
                autoFocus
                value={studentForm.full_name}
                onChange={(event) =>
                  setStudentForm({
                    ...studentForm,
                    full_name: event.target.value,
                  })
                }
                className={inputClass}
                placeholder="Nhập họ và tên"
              />
            </Field>

            <Field label="Số điện thoại">
              <input
                value={studentForm.phone}
                onChange={(event) =>
                  setStudentForm({
                    ...studentForm,
                    phone: event.target.value,
                  })
                }
                className={inputClass}
                placeholder="Nhập số điện thoại"
              />
            </Field>

            <Field label="Trạng thái">
              <select
                value={studentForm.status}
                onChange={(event) =>
                  setStudentForm({
                    ...studentForm,
                    status: event.target.value as StudentStatus,
                  })
                }
                className={inputClass}
              >
                <option value="active">Đang hoạt động</option>
                <option value="paused">Tạm dừng</option>
              </select>
            </Field>

            <Field label="Ghi chú học viên">
              <textarea
                rows={3}
                value={studentForm.notes}
                onChange={(event) =>
                  setStudentForm({
                    ...studentForm,
                    notes: event.target.value,
                  })
                }
                className={inputClass}
                placeholder="Thông tin bổ sung về học viên..."
              />
            </Field>

            <ModalActions
              onCancel={() => setStudentModal(false)}
              saving={saving}
              submitLabel={editingStudent ? "Lưu thay đổi" : "Thêm học viên"}
            />
          </form>
        </Modal>
      )}

      {/* Modal tạo gói hoặc Renew */}
      {packageModal && packageStudent && (
        <Modal
          title={
            getStudentPackage(packageStudent.id)
              ? `Renew: ${packageStudent.full_name}`
              : `Tạo gói/lớp: ${packageStudent.full_name}`
          }
          onClose={() => setPackageModal(false)}
        >
          <form onSubmit={(event) => void savePackage(event)} className="space-y-4">
            {getStudentPackage(packageStudent.id) && (
              <>
                <div className="rounded-xl border border-[#E7E1EC] p-3">
                  <p className="mb-3 text-sm font-semibold text-gray-800">
                    Chọn cách Renew
                  </p>

                  <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2 transition hover:bg-gray-50">
                    <input
                      type="radio"
                      name="renew-mode"
                      value="same"
                      checked={renewMode === "same"}
                      onChange={() => {
                        setRenewMode("same")

                        const current = getStudentPackage(packageStudent.id)

                        if (current) {
                          setPackageForm((form) => ({
                            ...form,
                            class_name: current.class_name,
                            notes: current.notes,
                          }))
                        }
                      }}
                      className="mt-1 accent-[#8064A8]"
                    />

                    <span>
                      <span className="block text-sm font-semibold text-gray-800">
                        Tạo như cũ
                      </span>

                      <span className="mt-1 block text-xs leading-relaxed text-gray-500">
                        Giữ nguyên tên gói/lớp và ghi chú hiện tại. Bạn chỉ nhập số buổi mới.
                      </span>
                    </span>
                  </label>

                  <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-lg p-2 transition hover:bg-gray-50">
                    <input
                      type="radio"
                      name="renew-mode"
                      value="new"
                      checked={renewMode === "new"}
                      onChange={() => {
                        setRenewMode("new")
                        setPackageForm({
                          ...emptyPackageForm,
                          total_sessions: packageForm.total_sessions,
                        })
                      }}
                      className="mt-1 accent-[#8064A8]"
                    />

                    <span>
                      <span className="block text-sm font-semibold text-gray-800">
                        Tạo mới hoàn toàn
                      </span>

                      <span className="mt-1 block text-xs leading-relaxed text-gray-500">
                        Nhập tên gói/lớp và ghi chú mới.
                      </span>
                    </span>
                  </label>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
                  Renew sẽ xóa toàn bộ Check-in và lịch sử điều chỉnh của gói cũ. Hồ sơ học viên vẫn được giữ nguyên. Số buổi đã dùng không được chuyển sang gói mới.
                </div>
              </>
            )}

            <Field label="Tên gói / lớp *">
              <input
                required
                disabled={
                  Boolean(getStudentPackage(packageStudent.id)) &&
                  renewMode === "same"
                }
                value={packageForm.class_name}
                onChange={(event) =>
                  setPackageForm({
                    ...packageForm,
                    class_name: event.target.value,
                  })
                }
                className={`${inputClass} disabled:bg-gray-100 disabled:text-gray-500`}
                placeholder="Bạn tự nhập tên lớp hoặc gói"
              />
            </Field>

            <Field label="Ghi chú">
              <textarea
                rows={3}
                disabled={
                  Boolean(getStudentPackage(packageStudent.id)) &&
                  renewMode === "same"
                }
                value={packageForm.notes}
                onChange={(event) =>
                  setPackageForm({
                    ...packageForm,
                    notes: event.target.value,
                  })
                }
                className={`${inputClass} disabled:bg-gray-100 disabled:text-gray-500`}
                placeholder="Ghi chú tùy ý..."
              />
            </Field>

            <Field label="Số buổi mới *">
              <input
                required
                type="number"
                min="1"
                step="1"
                value={packageForm.total_sessions}
                onChange={(event) =>
                  setPackageForm({
                    ...packageForm,
                    total_sessions: event.target.value,
                  })
                }
                className={inputClass}
                placeholder="Nhập tổng số buổi"
              />
            </Field>

            <ModalActions
              onCancel={() => setPackageModal(false)}
              saving={saving}
              submitLabel={
                getStudentPackage(packageStudent.id)
                  ? "Xác nhận Renew"
                  : "Tạo thông tin gói/lớp"
              }
            />
          </form>
        </Modal>
      )}

      {/* Modal điều chỉnh số buổi còn lại */}
      {adjustModal && adjustPackage && (
        <Modal
          title="Điều chỉnh số buổi còn lại"
          onClose={() => setAdjustModal(false)}
        >
          <form
            onSubmit={(event) => void saveAdjustment(event)}
            className="space-y-4"
          >
            <div className="rounded-xl bg-[#FAF8FC] p-3 text-sm">
              <p className="font-semibold text-gray-800">
                {students.find(
                  (student) => student.id === adjustPackage.student_id
                )?.full_name ?? "Học viên"}
              </p>

              <p className="mt-1 text-xs text-gray-500">
                {adjustPackage.class_name || "Chưa nhập tên lớp"}
              </p>

              <p className="mt-2 text-xs text-gray-500">
                Đã sử dụng: {adjustPackage.used_sessions} buổi
              </p>

              <p className="mt-1 text-xs text-gray-500">
                Hiện còn: {getRemaining(adjustPackage)} buổi
              </p>
            </div>

            <Field label="Số buổi còn lại mới *">
              <input
                required
                autoFocus
                type="number"
                min="0"
                step="1"
                value={adjustRemaining}
                onChange={(event) =>
                  setAdjustRemaining(event.target.value)
                }
                className={inputClass}
              />
            </Field>

            <Field label="Lý do điều chỉnh">
              <textarea
                rows={2}
                value={adjustReason}
                onChange={(event) =>
                  setAdjustReason(event.target.value)
                }
                className={inputClass}
                placeholder="Ví dụ: Bổ sung 2 buổi..."
              />
            </Field>

            <p className="text-xs leading-relaxed text-gray-400">
              Số buổi đã sử dụng được giữ nguyên. Hệ thống tự tính lại tổng số buổi và lưu lịch sử điều chỉnh.
            </p>

            <ModalActions
              onCancel={() => setAdjustModal(false)}
              saving={saving}
              submitLabel="Lưu điều chỉnh"
            />
          </form>
        </Modal>
      )}
    </div>
  )
}

function Metric({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[#EEEAF2] bg-white p-4">
      <div className="rounded-xl bg-[#F1ECF7] p-2.5 text-[#8064A8]">
        {icon}
      </div>

      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-xl font-bold text-gray-800">{value}</p>
      </div>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#E7E1EC] bg-white p-10 text-center text-sm text-gray-400">
      {text}
    </div>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  )
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/40 p-3"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="font-semibold text-gray-800">{title}</h2>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 transition hover:bg-gray-100"
            aria-label="Đóng"
          >
            <X size={19} />
          </button>
        </div>

        {children}
      </div>
    </div>
  )
}

function ModalActions({
  onCancel,
  saving,
  submitLabel = "Lưu thông tin",
}: {
  onCancel: () => void
  saving: boolean
  submitLabel?: string
}) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="rounded-xl border border-[#E7E1EC] px-4 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
      >
        Hủy
      </button>

      <button
        type="submit"
        disabled={saving}
        className="rounded-xl bg-[#8064A8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#705593] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? "Đang lưu..." : submitLabel}
      </button>
    </div>
  )
}
