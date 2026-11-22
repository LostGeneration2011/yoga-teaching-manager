
import type { ReactNode } from 'react'
import { useAuth } from './useAuth'
import LoginPage from './LoginPage'

interface AuthGuardProps {
  children: ReactNode
}

export function AuthGuard({ children }: AuthGuardProps) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F7FA]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-[#E5DCEF] border-t-[#8064A8]" />
          <p className="text-sm text-gray-500">
            Đang kiểm tra đăng nhập...
          </p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <LoginPage />
  }

  return <>{children}</>
}
