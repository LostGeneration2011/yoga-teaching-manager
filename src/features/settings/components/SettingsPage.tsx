
import { useEffect, useState } from "react"
import {
  Database,
  Moon,
  Sun,
  UserRound,
  ChevronRight,
} from "lucide-react"
import { supabase } from "../../../lib/supabase"

type Props = {
  isDark: boolean
  onThemeChange: (v: boolean) => void
  onNavigate: (path: string) => void
}

export default function SettingsPage({
  isDark,
  onThemeChange,
  onNavigate,
}: Props) {
  const [displayName, setDisplayName] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  useEffect(() => {
    let active = true

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setError("Không tìm thấy phiên đăng nhập.")
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle()

      if (!active) return

      if (error) {
        setError(error.message)
      } else {
        setDisplayName(data?.display_name ?? "")
      }

      setLoading(false)
    }

    void load()

    return () => {
      active = false
    }
  }, [])

  async function save() {
    setSaving(true)
    setError("")
    setMessage("")

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setError("Phiên đăng nhập đã hết hạn.")
      setSaving(false)
      return
    }

    const { error } = await supabase.from("profiles").upsert({
      id: user.id,
      display_name: displayName.trim(),
      updated_at: new Date().toISOString(),
    })

    if (error) {
      setError(error.message)
    } else {
      setMessage("Đã lưu tên hiển thị.")
    }

    setSaving(false)
  }

  return (
    <div className="space-y-6">
      <section>
        <p className="mb-2 text-sm font-medium text-[#8064A8]">
          TÙY CHỈNH ỨNG DỤNG
        </p>

        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Cài đặt
        </h2>

        <p className="mt-2 text-sm text-gray-500">
          Quản lý hồ sơ và giao diện ứng dụng.
        </p>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {message}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-gray-400">
          Đang tải cài đặt...
        </p>
      ) : (
        <>
          <section className="rounded-2xl border border-[#EEEAF2] bg-white p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                <UserRound size={19} />
              </span>

              <div>
                <h3 className="font-semibold">
                  Hồ sơ cá nhân
                </h3>
                <p className="text-xs text-gray-400">
                  Tên hiển thị trong không gian làm việc
                </p>
              </div>
            </div>

            <label className="block max-w-xl space-y-1.5">
              <span className="text-xs font-medium text-gray-600">
                Tên hiển thị
              </span>

              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={80}
                placeholder="Nhập tên hiển thị"
                className="w-full rounded-xl border border-[#E8E2EF] px-3 py-2.5 text-sm outline-none focus:border-[#8064A8]"
              />
            </label>

            <button
              disabled={saving}
              onClick={() => void save()}
              className="mt-4 rounded-xl bg-[#8064A8] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "Lưu hồ sơ"}
            </button>
          </section>

          <section className="rounded-2xl border border-[#EEEAF2] bg-white p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                {isDark ? <Moon size={19} /> : <Sun size={19} />}
              </span>

              <div>
                <h3 className="font-semibold">
                  Giao diện
                </h3>
                <p className="text-xs text-gray-400">
                  Chọn giao diện sáng hoặc tối
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => onThemeChange(false)}
                className={`rounded-xl border px-4 py-2.5 text-sm ${
                  !isDark
                    ? "border-[#8064A8] bg-violet-50 text-[#8064A8]"
                    : "border-gray-200 text-gray-600"
                }`}
              >
                <Sun className="mr-2 inline" size={16} />
                Sáng
              </button>

              <button
                onClick={() => onThemeChange(true)}
                className={`rounded-xl border px-4 py-2.5 text-sm ${
                  isDark
                    ? "border-[#8064A8] bg-violet-50 text-[#8064A8]"
                    : "border-gray-200 text-gray-600"
                }`}
              >
                <Moon className="mr-2 inline" size={16} />
                Tối
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-[#EEEAF2] bg-white p-5 sm:p-6">
            <button
              onClick={() => onNavigate("/data-management")}
              className="flex w-full items-center gap-3 text-left"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                <Database size={19} />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-gray-800">
                  Quản lý dữ liệu
                </span>
                <span className="text-xs text-gray-400">
                  Dọn buổi dạy cũ, bảo vệ lịch tương lai
                </span>
              </span>

              <ChevronRight size={18} className="text-gray-400" />
            </button>
          </section>
        </>
      )}
    </div>
  )
}
