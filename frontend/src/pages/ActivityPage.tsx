import { useEffect, useState } from 'react'
import { DatabaseZap, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { fmtDateTime, fmtNumber } from '@/lib/format'
import type { ActivityRecord } from '@/lib/types'

const ACTION_LABEL: Record<string, { label: string; tone: 'ok' | 'info' | 'warn' | 'void' | 'neutral' }> = {
  LOGIN: { label: '로그인', tone: 'neutral' },
  LOGIN_FAILED: { label: '로그인 실패', tone: 'warn' },
  SEARCH: { label: '조회', tone: 'info' },
  EXPORT: { label: 'Excel 다운로드', tone: 'ok' },
  EXPORT_FAILED: { label: '다운로드 실패', tone: 'warn' },
  REDOWNLOAD: { label: '재다운로드', tone: 'ok' },
}

function describe(r: ActivityRecord) {
  const d = r.detail as Record<string, string | number | null>
  if (r.action === 'SEARCH' || r.action === 'EXPORT') {
    const cond = d.conditions ?? [`${d.from} ~ ${d.to}`, d.division, d.branch, d.productGroup, d.status].filter(Boolean).join(' · ')
    const tail = `${fmtNumber(Number(d.count))}건 · 순매출 ${fmtNumber(Number(d.netAmount))}원`
    return `${cond} → ${tail}${r.action === 'EXPORT' ? ` · ${d.filename}` : ''}`
  }
  if (r.action === 'REDOWNLOAD') return `다운로드 이력 #${d.exportId}`
  return ''
}

export function ActivityPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<ActivityRecord[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [resetMsg, setResetMsg] = useState<string | null>(null)

  const load = () => {
    setError(null)
    api<ActivityRecord[]>('/api/activity')
      .then(setRows)
      .catch((e: Error) => setError(e.message))
  }
  useEffect(load, [])

  async function resetData() {
    setConfirming(false)
    try {
      const r = await api<{ total: number; hash: string }>('/api/admin/reset', { method: 'POST' })
      setResetMsg(`초기화 완료 · 거래 ${fmtNumber(r.total)}건 재생성 (데이터 해시 ${r.hash})`)
      load()
    } catch (e) {
      setResetMsg(`초기화 실패 · ${(e as Error).message}`)
    }
  }

  return (
    <div>
      <header className="border-b border-line bg-surface px-6 pt-4 pb-4">
        <nav className="text-2xs text-faint" aria-label="위치">
          시스템 <span className="mx-1">›</span> <span className="text-muted">실행 이력</span>
        </nav>
        <div className="mt-1.5 flex items-center gap-2">
          <h1 className="text-xl font-bold" data-testid="page-title">
            실행 이력
          </h1>
          <div className="ml-auto flex gap-2">
            {user?.role === 'admin' && (
              <Button variant="danger" size="sm" onClick={() => setConfirming(true)} data-testid="admin-reset">
                <DatabaseZap /> 데모 데이터 초기화
              </Button>
            )}
            <Button size="sm" onClick={load} data-testid="activity-refresh">
              <RefreshCw /> 새로고침
            </Button>
          </div>
        </div>
        <p className="mt-1 text-sm text-muted">로그인, 조회, Excel 다운로드 실행 기록입니다. 자동화 실행 결과를 검증할 때 활용할 수 있습니다.</p>
        {confirming && (
          <div className="mt-3 flex items-center gap-3 rounded-md border border-danger/30 bg-danger-bg px-4 py-3 text-sm" role="alertdialog" aria-label="초기화 확인">
            <span className="text-danger">
              매출 데이터를 시드 기준으로 재생성하고 다운로드·실행 이력을 모두 삭제합니다. 계속하시겠습니까?
            </span>
            <Button size="sm" variant="danger" className="ml-auto" onClick={resetData} data-testid="admin-reset-confirm">
              초기화 실행
            </Button>
            <Button size="sm" onClick={() => setConfirming(false)}>
              취소
            </Button>
          </div>
        )}
        {resetMsg && (
          <div className="mt-3 rounded-md border border-line bg-subtle px-4 py-2.5 text-sm text-ink-2" data-testid="admin-reset-result">
            {resetMsg}
          </div>
        )}
      </header>
      <div className="p-6">
        <section className="overflow-hidden rounded-lg border border-line bg-surface" data-testid="activity-region" data-state={error ? 'error' : rows ? 'success' : 'loading'}>
          {error && <p className="p-8 text-center text-sm text-danger">{error}</p>}
          {rows && rows.length === 0 && <p className="p-12 text-center text-sm text-muted">기록된 실행 이력이 없습니다.</p>}
          {rows && rows.length > 0 && (
            <table className="w-full text-sm" data-testid="activity-table">
              <thead className="bg-subtle text-xs text-ink-2">
                <tr className="[&>th]:h-9 [&>th]:border-b [&>th]:border-line-strong [&>th]:px-3 [&>th]:text-left [&>th]:font-semibold">
                  <th className="w-[70px]">번호</th>
                  <th className="w-[170px]">일시</th>
                  <th className="w-[100px]">사용자</th>
                  <th className="w-[130px]">구분</th>
                  <th>내용</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const a = ACTION_LABEL[r.action] ?? { label: r.action, tone: 'neutral' as const }
                  return (
                    <tr key={r.id} className="border-b border-line last:border-0" data-testid="activity-row" data-action={r.action}>
                      <td className="num px-3 py-2 text-muted">{r.id}</td>
                      <td className="num px-3 py-2 whitespace-nowrap text-ink-2">{fmtDateTime(r.ts)}</td>
                      <td className="px-3 py-2">{r.username ?? '—'}</td>
                      <td className="px-3 py-2">
                        <Badge tone={a.tone}>{a.label}</Badge>
                      </td>
                      <td className="max-w-0 truncate px-3 py-2 text-xs text-ink-2" title={describe(r)}>{describe(r)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  )
}
