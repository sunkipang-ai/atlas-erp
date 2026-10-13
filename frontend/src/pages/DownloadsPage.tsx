import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, FileSpreadsheet, Inbox, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api, downloadFile } from '@/lib/api'
import { fmtBytes, fmtDateTime, fmtNumber } from '@/lib/format'
import type { ExportRecord } from '@/lib/types'
import { toSearchParams } from '@/features/sales/params'

export function DownloadsPage() {
  const [rows, setRows] = useState<ExportRecord[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const load = () => {
    setError(null)
    api<ExportRecord[]>('/api/exports')
      .then(setRows)
      .catch((e: Error) => setError(e.message))
  }
  useEffect(load, [])

  const state = error ? 'error' : rows === null ? 'loading' : rows.length === 0 ? 'empty' : 'success'

  return (
    <div>
      <header className="border-b border-line bg-surface px-6 pt-4 pb-4">
        <nav className="text-2xs text-faint" aria-label="위치">
          영업관리 <span className="mx-1">›</span> 매출 관리 <span className="mx-1">›</span>
          <span className="text-muted">다운로드 이력</span>
        </nav>
        <div className="mt-1.5 flex items-center gap-3">
          <h1 className="text-xl font-bold" data-testid="page-title">
            다운로드 이력
          </h1>
          <Button size="sm" className="ml-auto" onClick={load} data-testid="downloads-refresh">
            <RefreshCw /> 새로고침
          </Button>
        </div>
        <p className="mt-1 text-sm text-muted">매출 실적 조회 화면에서 생성한 Excel 파일 목록입니다. 생성된 파일을 다시 내려받을 수 있습니다.</p>
      </header>

      <div className="p-6">
        <section
          className="overflow-hidden rounded-lg border border-line bg-surface"
          data-testid="downloads-region"
          data-state={state}
          aria-label="다운로드 이력"
        >
          <div className="flex h-12 items-center border-b border-line px-4 text-sm font-semibold">
            생성 파일{' '}
            <span className="num ml-1 font-normal text-muted" data-testid="downloads-count" data-value={rows?.length ?? 0}>
              ({rows?.length ?? 0})
            </span>
          </div>
          {state === 'error' && <p className="p-8 text-center text-sm text-danger">{error}</p>}
          {state === 'loading' && <p className="p-8 text-center text-sm text-muted">불러오는 중…</p>}
          {state === 'empty' && (
            <div className="flex flex-col items-center py-16 text-center" data-testid="downloads-empty">
              <Inbox className="size-8 text-faint" />
              <p className="mt-3 text-sm font-semibold">아직 다운로드한 파일이 없습니다.</p>
              <Link to="/sales/performance" className="mt-2 text-xs font-semibold text-brand-600 underline underline-offset-2">
                매출 실적 조회로 이동
              </Link>
            </div>
          )}
          {state === 'success' && rows && (
            <table className="w-full text-sm" data-testid="downloads-table">
              <thead className="bg-subtle text-xs text-ink-2">
                <tr className="[&>th]:h-9 [&>th]:border-b [&>th]:border-line-strong [&>th]:px-3 [&>th]:text-left [&>th]:font-semibold">
                  <th className="w-[64px]">번호</th>
                  <th className="w-[170px]">생성 일시</th>
                  <th>파일명 / 조회 조건</th>
                  <th className="w-[90px] !text-right">건수</th>
                  <th className="w-[150px] !text-right">순매출 합계</th>
                  <th className="w-[80px] !text-right">크기</th>
                  <th className="w-[90px]">생성자</th>
                  <th className="w-[110px] !text-center">파일</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0 hover:bg-brand-50/50" data-testid="download-row" data-export-id={r.id}>
                    <td className="num px-3 py-2.5 text-muted">{r.id}</td>
                    <td className="num px-3 py-2.5 whitespace-nowrap text-ink-2">{fmtDateTime(r.createdAt)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5 font-medium text-ink">
                        <FileSpreadsheet className="size-4 shrink-0 text-ok" />
                        <span className="truncate" data-testid="download-filename">{r.filename}</span>
                      </div>
                      <div className="mt-0.5 flex gap-2 text-xs text-muted">
                        <span>{r.filterLabel}</span>
                        <Link
                          to={`/sales/performance?${toSearchParams({ ...(r.filters as object), page: 1 })}`}
                          className="text-brand-600 hover:underline"
                        >
                          조건으로 다시 조회
                        </Link>
                      </div>
                    </td>
                    <td className="num px-3 py-2.5 text-right">{fmtNumber(r.rowCount)}</td>
                    <td className="num px-3 py-2.5 text-right font-semibold">{fmtNumber(r.totalNet)}</td>
                    <td className="num px-3 py-2.5 text-right text-muted">{fmtBytes(r.sizeBytes)}</td>
                    <td className="px-3 py-2.5 text-ink-2">{r.username}</td>
                    <td className="px-3 py-2.5 text-center">
                      <Button
                        size="sm"
                        disabled={!r.available || busyId === r.id}
                        onClick={async () => {
                          setBusyId(r.id)
                          try {
                            await downloadFile(`/api/exports/${r.id}/file`)
                          } catch (e) {
                            setError((e as Error).message)
                          } finally {
                            setBusyId(null)
                          }
                        }}
                        data-testid={`redownload-${r.id}`}
                      >
                        <Download /> {r.available ? '내려받기' : '만료'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  )
}
