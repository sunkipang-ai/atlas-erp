import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, BarChart3, FileSpreadsheet, Info, Loader2, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/field'
import { AtlasMark } from '@/components/layout/AtlasMark'
import { useAuth } from '@/lib/auth'

const TEST_ACCOUNTS = [
  { username: 'demo', password: 'Demo!2026', label: '교육생', desc: '매출 조회·다운로드' },
  { username: 'admin', password: 'Admin!2026', label: '관리자', desc: '데이터 초기화 포함' },
]

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const next = new URLSearchParams(location.search).get('next') || '/sales/performance'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  if (user) return <Navigate to={next} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('아이디와 비밀번호를 모두 입력해 주세요.')
      return
    }
    setPending(true)
    setError(null)
    try {
      await login(username, password)
      navigate(next.startsWith('/') ? next : '/sales/performance', { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex min-h-screen min-w-[1280px]">
      <aside className="relative flex w-[46%] flex-col justify-between overflow-hidden bg-navy-900 px-14 py-12 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
          aria-hidden
        />
        <div className="relative flex items-center gap-3">
          <AtlasMark className="size-9" />
          <div>
            <div className="text-lg font-bold tracking-[0.03em]">ATLAS ERP</div>
            <div className="text-xs text-white/55">아틀라스 테크(주) 통합 업무 시스템</div>
          </div>
        </div>

        <div className="relative max-w-[440px]">
          <h1 className="text-[30px] leading-[1.35] font-bold">
            영업 실적을 한 곳에서
            <br />
            조회하고 내려받으세요.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/65">
            사업부·지점·제품군별 매출 거래를 조건에 맞게 조회하고, 결과를 Excel 보고서로 바로 내보낼 수
            있습니다.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-white/80">
            <li className="flex items-center gap-3">
              <BarChart3 className="size-4 text-brand-200" /> 매출 실적 조회 · 기간/조직/제품 조건 검색
            </li>
            <li className="flex items-center gap-3">
              <FileSpreadsheet className="size-4 text-brand-200" /> 조회 결과 XLSX 내보내기 · 다운로드 이력
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="size-4 text-brand-200" /> 조회·다운로드 실행 이력 기록
            </li>
          </ul>
        </div>

        <div className="relative text-2xs leading-relaxed text-white/45">
          본 시스템은 AI 업무 자동화 교육을 위한 <b className="text-white/70">가상 ERP</b>입니다. 회사명, 제품, 거래
          데이터는 모두 가상이며 실제 기업·시스템과 관련이 없습니다.
        </div>
      </aside>

      <section className="flex flex-1 items-center justify-center bg-canvas px-10">
        <div className="w-[380px]">
          <div className="mb-1 text-2xs font-semibold tracking-wide text-brand-600">TRAINING 환경</div>
          <h2 className="text-xl font-bold">로그인</h2>
          <p className="mt-1 text-sm text-muted">부여받은 계정으로 로그인해 주세요.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate data-testid="login-form">
            <Field label="아이디" htmlFor="login-username">
              <Input
                id="login-username"
                name="username"
                autoComplete="username"
                autoFocus
                className="h-10"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                aria-invalid={!!error}
                data-testid="login-username"
              />
            </Field>
            <Field label="비밀번호" htmlFor="login-password">
              <Input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                className="h-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={!!error}
                data-testid="login-password"
              />
            </Field>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger-bg px-3 py-2.5 text-sm text-danger"
                data-testid="login-error"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={pending}
              data-testid="login-submit"
            >
              {pending && <Loader2 className="allow-spin" />}
              {pending ? '로그인 중…' : '로그인'}
            </Button>
          </form>

          <div className="mt-8 rounded-lg border border-line bg-surface" data-testid="test-accounts">
            <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-xs font-semibold text-ink-2">
              <Info className="size-3.5 text-brand-600" /> 교육용 테스트 계정
            </div>
            <table className="w-full text-xs">
              <tbody>
                {TEST_ACCOUNTS.map((a) => (
                  <tr key={a.username} className="border-b border-line last:border-0">
                    <td className="py-2.5 pl-4 font-medium text-ink-2">{a.label}</td>
                    <td className="py-2.5 font-mono text-ink">{a.username}</td>
                    <td className="py-2.5 font-mono text-ink">{a.password}</td>
                    <td className="py-2.5 pr-3 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-brand-600"
                        onClick={() => {
                          setUsername(a.username)
                          setPassword(a.password)
                          setError(null)
                        }}
                        data-testid={`fill-account-${a.username}`}
                        aria-label={`${a.label} 계정 정보 입력`}
                      >
                        입력
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-6 text-center text-2xs text-faint">© 2026 ATLAS ERP · 교육용 가상 시스템</p>
        </div>
      </section>
    </div>
  )
}
