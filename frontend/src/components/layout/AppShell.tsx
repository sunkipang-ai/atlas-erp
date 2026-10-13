import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  Boxes,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  FileDown,
  Home,
  Lock,
  LogOut,
  Search,
  ShoppingCart,
  Wallet,
} from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/cn'
import { AtlasMark } from './AtlasMark'

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen min-w-[1280px] flex-col">
      <ShellBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto" id="main">
          {children}
        </main>
      </div>
    </div>
  )
}

function ShellBar() {
  return (
    <header
      className="flex h-12 shrink-0 items-center gap-4 bg-navy-900 pr-3 pl-4 text-white"
      data-testid="shell-bar"
    >
      <NavLink to="/sales/performance" className="flex items-center gap-2.5" aria-label="ATLAS ERP 홈">
        <AtlasMark className="size-7" />
        <span className="text-[15px] font-bold tracking-[0.02em]">ATLAS ERP</span>
      </NavLink>
      <span className="h-5 w-px bg-white/15" aria-hidden />
      <span className="text-xs text-white/70">아틀라스 테크(주) · 영업관리</span>

      <div className="mx-auto flex h-8 w-[360px] items-center gap-2 rounded-md bg-white/8 px-3 text-xs text-white/45 ring-1 ring-white/10">
        <Search className="size-3.5" aria-hidden />
        <span>메뉴·거래번호 검색</span>
        <kbd className="ml-auto rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/50">Ctrl K</kbd>
      </div>

      <span
        className="rounded border border-amber-300/50 bg-amber-300/15 px-2 py-0.5 text-2xs font-semibold text-amber-200"
        data-testid="training-badge"
      >
        교육용 가상 시스템
      </span>
      <button type="button" className="rounded p-1.5 text-white/70 hover:bg-white/10" aria-label="도움말">
        <CircleHelp className="size-4.5" />
      </button>
      <button type="button" className="rounded p-1.5 text-white/70 hover:bg-white/10" aria-label="알림">
        <Bell className="size-4.5" />
      </button>
      <UserMenu />
    </header>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!user) return null
  const initial = user.displayName.slice(0, 1)

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="flex items-center gap-2 rounded-md py-1 pr-1.5 pl-1 hover:bg-white/10"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        data-testid="user-menu"
      >
        <span className="grid size-7 place-items-center rounded-full bg-brand-500 text-xs font-bold">
          {initial}
        </span>
        <span className="text-left leading-tight">
          <span className="block text-xs font-semibold" data-testid="user-name">
            {user.displayName}
          </span>
          <span className="block text-2xs text-white/60">{user.department}</span>
        </span>
        <ChevronDown className="size-3.5 text-white/60" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-50 mt-1.5 w-56 overflow-hidden rounded-lg border border-line bg-surface text-ink shadow-lg"
        >
          <div className="border-b border-line px-3.5 py-3">
            <div className="text-sm font-semibold">{user.displayName}</div>
            <div className="text-xs text-muted">
              {user.username} · {user.role === 'admin' ? '관리자' : '일반 사용자'}
            </div>
          </div>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3.5 py-2.5 text-sm hover:bg-subtle"
            data-testid="logout"
            disabled={loggingOut}
            onClick={async () => {
              if (loggingOut) return
              setLoggingOut(true)
              setLogoutError(null)
              try {
                await logout()
                navigate('/login', { replace: true })
              } catch (e) {
                setLogoutError(`로그아웃하지 못했습니다. ${(e as Error).message} 다시 시도해 주세요.`)
              } finally { setLoggingOut(false) }
            }}
          >
            <LogOut className="size-4 text-muted" />
            {loggingOut ? '로그아웃 중…' : '로그아웃'}
          </button>
          {logoutError && <p role="alert" data-testid="logout-error" className="px-3.5 pb-3 text-xs text-danger">{logoutError}</p>}
        </div>
      )}
    </div>
  )
}

interface NavItem {
  to?: string
  label: string
  icon: typeof Home
  testId?: string
}

const sections: { title: string; items: NavItem[] }[] = [
  {
    title: '영업관리',
    items: [
      { to: '/sales/performance', label: '매출 실적 조회', icon: BarChart3, testId: 'nav-sales-performance' },
      { to: '/sales/downloads', label: '다운로드 이력', icon: FileDown, testId: 'nav-downloads' },
    ],
  },
  {
    title: '시스템',
    items: [{ to: '/system/activity', label: '실행 이력', icon: ClipboardList, testId: 'nav-activity' }],
  },
  {
    title: '기타 모듈',
    items: [
      { label: '재고관리', icon: Boxes },
      { label: '구매·발주', icon: ShoppingCart },
      { label: '정산·회계', icon: Wallet },
    ],
  },
]

function Sidebar() {
  return (
    <nav
      className="flex w-[224px] shrink-0 flex-col border-r border-line bg-surface"
      aria-label="주 메뉴"
    >
      <div className="flex-1 overflow-y-auto px-2.5 py-3">
        <SideLink item={{ label: '홈', icon: Home }} />
        {sections.map((s) => (
          <div key={s.title} className="mt-4">
            <div className="px-2.5 pb-1.5 text-2xs font-semibold tracking-wide text-faint">{s.title}</div>
            {s.items.map((it) => (
              <SideLink key={it.label} item={it} />
            ))}
          </div>
        ))}
      </div>
      <div className="border-t border-line px-4 py-3 text-2xs leading-relaxed text-faint">
        <div>
          환경 <span className="font-semibold text-muted">TRAINING</span> · v1.0.0
        </div>
        <div>데이터 기준일 2026-09-30</div>
      </div>
    </nav>
  )
}

function SideLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  const base = 'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm'
  if (!item.to) {
    return (
      <span
        className={cn(base, 'cursor-not-allowed text-faint')}
        title="교육용 시스템에서는 제공되지 않는 메뉴입니다."
        aria-disabled="true"
      >
        <Icon className="size-4" aria-hidden />
        {item.label}
        {item.label !== '홈' && <Lock className="ml-auto size-3" aria-hidden />}
      </span>
    )
  }
  return (
    <NavLink
      to={item.to}
      data-testid={item.testId}
      className={({ isActive }) =>
        cn(
          base,
          isActive
            ? 'bg-brand-50 font-semibold text-brand-700 shadow-[inset_3px_0_0_var(--color-brand-600)]'
            : 'text-ink-2 hover:bg-subtle',
        )
      }
    >
      <Icon className="size-4" aria-hidden />
      {item.label}
    </NavLink>
  )
}
