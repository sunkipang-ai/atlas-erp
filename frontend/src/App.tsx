import type { ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { AuthProvider, useAuth } from '@/lib/auth'
import { ActivityPage } from '@/pages/ActivityPage'
import { DownloadsPage } from '@/pages/DownloadsPage'
import { LoginPage } from '@/pages/LoginPage'
import { SalesPerformancePage } from '@/pages/SalesPerformancePage'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, status } = useAuth()
  const location = useLocation()
  if (status === 'checking') {
    return (
      <div className="grid h-screen place-items-center text-sm text-muted" data-testid="session-checking">
        <span className="flex items-center gap-2">
          <Loader2 className="allow-spin size-4 text-brand-600" /> 세션 확인 중…
        </span>
      </div>
    )
  }
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return <AppShell>{children}</AppShell>
}

function NotFound() {
  return (
    <div className="p-16 text-center">
      <p className="text-lg font-semibold">요청한 화면을 찾을 수 없습니다.</p>
      <Link to="/sales/performance" className="mt-3 inline-block text-sm text-brand-600 underline">
        매출 실적 조회로 이동
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<Navigate to="/sales/performance" replace />} />
          <Route path="/sales/performance" element={<RequireAuth><SalesPerformancePage /></RequireAuth>} />
          <Route path="/sales/downloads" element={<RequireAuth><DownloadsPage /></RequireAuth>} />
          <Route path="/system/activity" element={<RequireAuth><ActivityPage /></RequireAuth>} />
          <Route path="*" element={<RequireAuth><NotFound /></RequireAuth>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
