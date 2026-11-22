
import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from './useAuth'
import { Sparkles, Eye, EyeOff, Mail, Lock } from 'lucide-react'

type AuthMode = 'login' | 'register'

export default function LoginPage() {
  const { loading: authLoading } = useAuth()

  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError('')
    setMessage('')

    const normalizedEmail = email.trim().toLowerCase()

    if (!normalizedEmail || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.')
      return
    }

    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.')
      return
    }

    setSubmitting(true)

    try {
      if (mode === 'login') {
        const { error: loginError } =
          await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
          })

        if (loginError) throw loginError

        setMessage('Đăng nhập thành công.')
      } else {
        const { data, error: registerError } =
          await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: {
              emailRedirectTo: window.location.origin,
            },
          })

        if (registerError) throw registerError

        if (data.session) {
          setMessage('Đăng ký thành công. Bạn đã được đăng nhập.')
        } else {
          setMessage(
            'Đăng ký thành công! Vui lòng kiểm tra email để xác nhận tài khoản trước khi đăng nhập.',
          )
        }
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Đã xảy ra lỗi. Vui lòng thử lại.'

      if (errorMessage.includes('Invalid login credentials')) {
        setError('Email hoặc mật khẩu không chính xác.')
      } else if (errorMessage.includes('User already registered')) {
        setError('Email này đã được đăng ký. Hãy đăng nhập.')
      } else if (errorMessage.includes('Password should be')) {
        setError('Mật khẩu chưa đáp ứng yêu cầu bảo mật.')
      } else {
        setError(errorMessage)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode)
    setError('')
    setMessage('')
    setPassword('')
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F7FA]">
        <p className="text-sm text-gray-500">Đang tải...</p>
      </div>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F7FA] px-4 py-10">
      <section className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#8064A8] text-white shadow-lg shadow-purple-200">
            <Sparkles size={27} />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#292532]">
            Yoga<span className="text-[#8064A8]">Manager</span>
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Không gian quản lý công việc giảng dạy Yoga
          </p>
        </div>

        <div className="rounded-3xl border border-[#EEEAF2] bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-7">
            <h2 className="text-xl font-bold text-[#292532]">
              {mode === 'login' ? 'Chào mừng trở lại!' : 'Tạo tài khoản'}
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              {mode === 'login'
                ? 'Đăng nhập để tiếp tục quản lý lịch dạy.'
                : 'Đăng ký để bắt đầu sử dụng Yoga Manager.'}
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 rounded-xl bg-[#F8F7FA] p-1">
            <button
              type="button"
              onClick={() => changeMode('login')}
              className={`rounded-lg py-2.5 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-white text-[#8064A8] shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Đăng nhập
            </button>

            <button
              type="button"
              onClick={() => changeMode('register')}
              className={`rounded-lg py-2.5 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-white text-[#8064A8] shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Đăng ký
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="auth-email"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Địa chỉ email
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-[#E8E3ED] bg-white py-3 pl-11 pr-4 text-sm outline-none transition placeholder:text-gray-400 focus:border-[#8064A8] focus:ring-2 focus:ring-[#8064A8]/10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Mật khẩu
              </label>

              <div className="relative">
                <Lock
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  required
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Ít nhất 6 ký tự"
                  className="w-full rounded-xl border border-[#E8E3ED] bg-white py-3 pl-11 pr-12 text-sm outline-none transition placeholder:text-gray-400 focus:border-[#8064A8] focus:ring-2 focus:ring-[#8064A8]/10"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {message && (
              <div
                role="status"
                className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm leading-relaxed text-green-700"
              >
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#8064A8] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#705593] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Đang xử lý...'
                : mode === 'login'
                  ? 'Đăng nhập'
                  : 'Tạo tài khoản'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs leading-relaxed text-gray-400">
            Thông tin tài khoản được xác thực thông qua Supabase.
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          Yoga Teaching Manager · Teaching Workspace
        </p>
      </section>
    </main>
  )
}
