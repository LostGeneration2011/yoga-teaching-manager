import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import { useLocation, useNavigate } from "react-router-dom"

import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Wallet,
  Bell,
  Settings,
  Database,
  Plus,
  Clock3,
  MapPin,
  ChevronRight,
  Menu,
  X,
  Sparkles,
  Sun,
  Moon,
} from "lucide-react"

import { useAuth } from "./features/auth/useAuth"
import { supabase } from "./lib/supabase"
import { formatVietnameseDate } from "./lib/date"

import { useClasses } from "./features/classes/hooks/useClasses"
import { useSchedule } from "./features/schedule/hooks/useSchedule"

import ClassesPage from "./features/classes/components/ClassesPage"
import SchedulePage from "./features/schedule/components/SchedulePage"
import RemindersPage from "./features/reminders/components/RemindersPage"

import IncomePage from "./features/income/components/IncomePage"
import SettingsPage from "./features/settings/components/SettingsPage"
import DataManagementPage from "./features/data-management/components/DataManagementPage"

import "./App.css"

/* Navigation */

const navigation = [
  {
    label: "Tổng quan",
    path: "/",
    icon: LayoutDashboard,
  },
  {
    label: "Lịch dạy",
    path: "/schedule",
    icon: CalendarDays,
  },
  {
    label: "Lớp học",
    path: "/classes",
    icon: Users,
  },
  {
    label: "Thu nhập",
    path: "/income",
    icon: Wallet,
  },
  {
    label: "Nhắc lịch",
    path: "/reminders",
    icon: Bell,
  },
  {
    label: "Cài đặt",
    path: "/settings",
    icon: Settings,
  },
  {
    label: "Quản lý dữ liệu",
    path: "/data-management",
    icon: Database,
  },
]

/* Utilities */

function getTodayKey() {
  const today = new Date()

  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, "0")
  const day = String(today.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount)
}

/* Main App */

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [displayName, setDisplayName] = useState("")
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem("ytm-theme") === "dark"
  })

  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState("")

  useEffect(() => {
    localStorage.setItem("ytm-theme", isDark ? "dark" : "light")
  }, [isDark])

  // Load the signed-in user's display name from the profiles table.
  // Reload when navigating between pages so a name saved in Settings is reflected.
  useEffect(() => {
    let active = true

    async function loadProfile() {
      if (!user?.id) return

      const { data, error } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle()

      if (!active) return

      if (error) {
        console.error("Không thể tải hồ sơ:", error.message)
        return
      }

      setDisplayName(data?.display_name?.trim() ?? "")
    }

    void loadProfile()

    return () => {
      active = false
    }
  }, [user?.id, location.pathname])

  async function handleSignOut() {
    setSignOutError("")
    setSigningOut(true)

    try {
      const { error } = await supabase.auth.signOut()

      if (error) {
        setSignOutError(error.message)
      }
    } catch {
      setSignOutError("Không thể đăng xuất. Vui lòng thử lại.")
    } finally {
      setSigningOut(false)
    }
  }

  function handleNavigation(path: string) {
    navigate(path)
    setMobileMenuOpen(false)
  }

  const activePage =
    navigation.find((item) => item.path === location.pathname)?.label ??
    "Không tìm thấy trang"

  function renderPage() {
    switch (location.pathname) {
      case "/":
        return (
          <DashboardPage
            onNavigate={handleNavigation}
            displayName={displayName}
          />
        )

      case "/schedule":
        return <SchedulePage />

      case "/classes":
        return <ClassesPage />

      case "/reminders":
        return <RemindersPage />

      case "/income":
        return <IncomePage />

      case "/settings":
        return (
          <SettingsPage
            isDark={isDark}
            onThemeChange={setIsDark}
            onNavigate={handleNavigation}
          />
        )

      case "/data-management":
        return <DataManagementPage />

      default:
        return <PlaceholderPage title="Không tìm thấy trang" />
    }
  }

  return (
    <div
      className={`min-h-screen bg-[#F8F7FA] text-[#292532] ${
        isDark ? "app-dark" : ""
      }`}
    >
      {/* Mobile menu overlay */}

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-65 flex-col border-r border-[#EEEAF2] bg-white px-5 py-7 transition-transform duration-300 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-10 flex items-center justify-between px-2">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8064A8] text-white">
                <Sparkles size={19} />
              </div>

              <span className="text-lg font-bold tracking-tight">
                Yoga<span className="text-[#8064A8]">Manager</span>
              </span>
            </div>

            <p className="ml-11 mt-1 text-[10px] font-medium tracking-[0.18em] text-gray-400">
              TEACHING WORKSPACE
            </p>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 lg:hidden"
            aria-label="Đóng menu"
          >
            <X size={20} />
          </button>
        </div>

        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-400">
          Không gian làm việc
        </p>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {navigation.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.path

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNavigation(item.path)}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#F1ECF7] text-[#8064A8]"
                    : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                }`}
              >
                <Icon size={19} strokeWidth={1.8} />

                {item.label}

                {item.path === "/reminders" && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-[#8064A8]" />
                )}
              </button>
            )
          })}
        </nav>

        <div className="mt-4 rounded-2xl bg-[#F8F5FB] p-4">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#8064A8]">
            <Sparkles size={16} />
          </div>

          <p className="text-sm font-semibold text-gray-800">
            Không gian của bạn
          </p>

          <p className="mt-1 text-xs leading-relaxed text-gray-500">
            Quản lý lịch dạy và công việc Yoga trong một nơi duy nhất.
          </p>
        </div>
      </aside>

      {/* Main content */}

      <div className="min-h-screen lg:pl-65">
        {/* Header */}

        <header className="sticky top-0 z-30 flex h-18 items-center justify-between border-b border-[#EEEAF2] bg-white/90 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu size={21} />
            </button>

            <div>
              <h1 className="text-base font-semibold sm:text-lg">
                {activePage}
              </h1>

              <p className="hidden text-xs text-gray-400 sm:block">
                Yoga Teaching Manager
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsDark((current) => !current)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EEEAF2] text-gray-500 transition hover:bg-gray-100"
              aria-label={
                isDark
                  ? "Chuyển sang giao diện sáng"
                  : "Chuyển sang giao diện tối"
              }
              title={isDark ? "Giao diện sáng" : "Giao diện tối"}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <div className="hidden max-w-45 text-right sm:block">
              <p className="truncate text-xs font-medium text-gray-700">
                {displayName || user?.email || "Tài khoản"}
              </p>

              <p className="text-[11px] text-gray-400">
                Đang đăng nhập
              </p>
            </div>

            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EDE5F5] text-sm font-semibold uppercase text-[#8064A8]"
              aria-label="Avatar tài khoản"
            >
              {(displayName || user?.email || "U").charAt(0).toUpperCase()}
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-xl border border-[#EEEAF2] px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {signingOut ? "Đang thoát..." : "Đăng xuất"}
            </button>
          </div>
        </header>

        {signOutError && (
          <div
            role="alert"
            className="bg-red-50 px-4 py-2 text-sm text-red-700"
          >
            Không thể đăng xuất: {signOutError}
          </div>
        )}

        {/* Page content */}

        <main className="mx-auto max-w-360 px-4 pb-28 pt-6 sm:px-8 sm:pt-8 lg:pb-10">
          {renderPage()}
        </main>
      </div>

      {/* Mobile bottom navigation */}

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#EEEAF2] bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          {navigation.slice(0, 5).map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.path

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNavigation(item.path)}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-medium transition ${
                  isActive ? "text-[#8064A8]" : "text-gray-400"
                }`}
              >
                <Icon size={20} strokeWidth={isActive ? 2.3 : 1.8} />

                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

/* Placeholder page */

function PlaceholderPage({ title }: { title: string }) {
  return (
    <section className="flex min-h-[55vh] flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCD3E6] bg-white px-6 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1ECF7] text-[#8064A8]">
        <Settings size={26} />
      </div>

      <h2 className="text-xl font-semibold text-gray-800">
        {title}
      </h2>

      <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-500">
        Trang này hiện chưa khả dụng hoặc không tồn tại.
      </p>
    </section>
  )
}

/* Dashboard */

function DashboardPage({
  onNavigate,
  displayName,
}: {
  onNavigate: (path: string) => void
  displayName: string
}) {
  const { classes } = useClasses()
  const { sessions } = useSchedule()

  const todayKey = getTodayKey()
  const currentMonth = todayKey.slice(0, 7)

  const activeClasses = classes.filter(
    (item) => item.status === "active"
  )

  const todaySessions = sessions
    .filter(
      (session) =>
        session.date === todayKey &&
        session.status !== "cancelled"
    )
    .sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    )

  const monthlySessions = sessions.filter(
    (session) =>
      session.date.startsWith(currentMonth) &&
      session.status !== "cancelled"
  )

  const monthlyRevenue = monthlySessions.reduce(
    (total, session) => {
      const yogaClass = classes.find(
        (item) => item.id === session.classId
      )

      return total + (yogaClass?.pricePerSession ?? 0)
    },
    0
  )

  const reminderCount = sessions.filter(
    (session) =>
      session.date >= todayKey &&
      session.status === "scheduled" &&
      session.reminderMinutes > 0
  ).length

  const today = formatVietnameseDate(new Date())

  return (
    <div className="space-y-8">
      {/* Welcome */}

      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-sm font-medium text-[#8064A8]">
            KHÔNG GIAN GIẢNG DẠY
          </p>

          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Xin chào, {displayName || "bạn"}!
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Chúc bạn có một ngày giảng dạy hiệu quả.
          </p>

          <p className="mt-2 text-sm capitalize text-gray-500">
            {today}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("/schedule")}
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#8064A8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#705593]"
        >
          <Plus size={18} />
          Thêm buổi dạy
        </button>
      </section>

      {/* Statistics */}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Lớp hôm nay"
          value={String(todaySessions.length).padStart(2, "0")}
          description="Buổi dạy trong ngày"
          icon={<CalendarDays size={20} />}
          iconColor="bg-violet-100 text-violet-700"
        />

        <StatCard
          title="Tổng số lớp"
          value={String(activeClasses.length)}
          description="Lớp đang hoạt động"
          icon={<Users size={20} />}
          iconColor="bg-sky-100 text-sky-700"
        />

        <StatCard
          title="Thu nhập tháng"
          value={formatCurrency(monthlyRevenue)}
          description="Dự kiến từ lịch dạy, chưa phải tiền thực nhận"
          icon={<Wallet size={20} />}
          iconColor="bg-emerald-100 text-emerald-700"
        />

        <StatCard
          title="Lịch cần chú ý"
          value={String(reminderCount)}
          description="Buổi dạy đã thiết lập nhắc lịch"
          icon={<Bell size={20} />}
          iconColor="bg-amber-100 text-amber-700"
        />
      </section>

      {/* Dashboard columns */}

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr]">
        {/* Today's schedule */}

        <div className="rounded-2xl border border-[#EEEAF2] bg-white p-5 sm:p-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="font-semibold">
                Lịch dạy hôm nay
              </h3>

              <p className="mt-1 text-xs text-gray-400">
                Các buổi dạy được lên lịch
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("/schedule")}
              className="flex items-center gap-1 text-xs font-semibold text-[#8064A8] hover:underline"
            >
              Xem lịch
              <ChevronRight size={15} />
            </button>
          </div>

          {todaySessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 px-4 py-10 text-center">
              <CalendarDays
                size={28}
                className="mx-auto mb-3 text-gray-300"
              />

              <p className="text-sm font-medium text-gray-600">
                Chưa có buổi dạy hôm nay
              </p>

              <p className="mt-1 text-xs text-gray-400">
                Các buổi dạy được tạo trong Lịch dạy sẽ hiển thị ở đây.
              </p>

              <button
                type="button"
                onClick={() => onNavigate("/schedule")}
                className="mt-4 text-xs font-semibold text-[#8064A8] hover:underline"
              >
                Mở lịch dạy
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {todaySessions.map((session) => (
                <div
                  key={session.id}
                  className="flex flex-col gap-3 rounded-xl border border-gray-100 p-4 transition hover:border-[#DCD0EA] sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3 sm:w-24 sm:flex-col sm:items-start sm:gap-1">
                    <span className="text-base font-bold text-gray-800">
                      {session.startTime}
                    </span>

                    <span className="text-xs text-gray-400">
                      {session.endTime}
                    </span>
                  </div>

                  <div className="hidden h-10 w-px bg-gray-100 sm:block" />

                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-gray-800">
                      {session.className}
                    </p>

                    <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-400">
                      <MapPin size={13} />
                      {session.location || "Chưa có địa điểm"}
                    </p>
                  </div>

                  <span
                    className={`w-fit rounded-lg px-3 py-1.5 text-xs font-medium ${
                      session.status === "completed"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-violet-100 text-violet-700"
                    }`}
                  >
                    {session.status === "completed"
                      ? "Đã hoàn thành"
                      : "Đã lên lịch"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right column */}

        <div className="space-y-5">
          <div className="rounded-2xl border border-[#EEEAF2] bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F1ECF7] text-[#8064A8]">
                <Clock3 size={18} />
              </div>

              <div>
                <h3 className="text-sm font-semibold">
                  Nhắc lịch
                </h3>

                <p className="text-xs text-gray-400">
                  Theo dõi lịch dạy sắp tới
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF8FC] p-4">
              <p className="text-2xl font-bold text-gray-800">
                {reminderCount}
              </p>

              <p className="mt-1 text-sm font-medium text-gray-700">
                Buổi dạy đã thiết lập nhắc lịch
              </p>

              <p className="mt-1 text-xs leading-relaxed text-gray-400">
                Đây là số lịch đã cài đặt thời gian nhắc, chưa phải số thông báo đã gửi.
              </p>

              <button
                type="button"
                onClick={() => onNavigate("/reminders")}
                className="mt-3 flex items-center gap-1 text-xs font-semibold text-[#8064A8] hover:underline"
              >
                Quản lý nhắc lịch
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#8064A8] p-5 text-white sm:p-6">
            <Sparkles size={22} className="mb-4 text-purple-200" />

            <h3 className="font-semibold">
              Một ngày cân bằng
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-purple-100">
              Quản lý lịch dạy khoa học để dành thêm thời gian cho việc
              luyện tập và phát triển chuyên môn.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

/* Statistic card */

function StatCard({
  title,
  value,
  description,
  icon,
  iconColor,
}: {
  title: string
  value: string
  description: string
  icon: ReactNode
  iconColor: string
}) {
  return (
    <div className="rounded-2xl border border-[#EEEAF2] bg-white p-5">
      <div className="mb-5 flex items-center justify-between gap-2">
        <p className="text-sm text-gray-500">
          {title}
        </p>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconColor}`}
        >
          {icon}
        </div>
      </div>

      <p className="break-words text-2xl font-bold tracking-tight text-gray-800">
        {value}
      </p>

      <p className="mt-1 text-xs text-gray-400">
        {description}
      </p>
    </div>
  )
}

export default App
