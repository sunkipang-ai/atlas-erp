import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  SearchX,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { api, downloadFile } from '@/lib/api'
import { cn } from '@/lib/cn'
import { fmtKoreanUnit, fmtNumber } from '@/lib/format'
import type { FilterMeta, SalesResponse } from '@/lib/types'
import { FilterBar, validateFilters } from '@/features/sales/FilterBar'
import {
  emptyFilters,
  pickFilters,
  readQuery,
  sameFilters,
  toSearchParams,
  useFilterMeta,
  type SalesFilters,
  type SalesQuery,
} from '@/features/sales/params'
import { Pagination, SalesTable, SkeletonRows } from '@/features/sales/SalesTable'

type ResultState = 'idle' | 'loading' | 'success' | 'empty' | 'error'
type ExportState =
  | { state: 'idle' }
  | { state: 'pending' }
  | { state: 'done'; filename: string; rowCount: number; exportId: number }
  | { state: 'error'; message: string }

export function SalesPerformancePage() {
  const { meta, error: metaError } = useFilterMeta()

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader />
      {metaError ? (
        <div className="p-6">
          <ErrorPanel message={metaError} onRetry={() => location.reload()} />
        </div>
      ) : !meta ? (
        <div className="p-6">
          <SkeletonRows count={6} />
        </div>
      ) : (
        <SalesWorkspace meta={meta} />
      )}
    </div>
  )
}

function PageHeader() {
  return (
    <header className="border-b border-line bg-surface px-6 pt-4 pb-3">
      <nav className="text-2xs text-faint" aria-label="위치">
        영업관리 <span className="mx-1">›</span> 매출 관리 <span className="mx-1">›</span>
        <span className="text-muted">매출 실적 조회</span>
      </nav>
      <div className="mt-1.5 flex items-end gap-3">
        <h1 className="text-xl font-bold text-ink" data-testid="page-title">
          매출 실적 조회
        </h1>
        <Badge tone="info" className="mb-0.5">
          SD-RPT-0101
        </Badge>
      </div>
      <p className="mt-1 text-sm text-muted">
        기간·조직·제품 조건으로 매출 거래를 조회하고 결과를 Excel 파일로 내보냅니다. 취소 거래는 매출액 0, 반품
        거래는 음수 매출로 집계됩니다.
      </p>
    </header>
  )
}

function SalesWorkspace({ meta }: { meta: FilterMeta }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const applied = useMemo(() => readQuery(searchParams), [searchParams])

  const [draft, setDraft] = useState<SalesFilters>(() => (applied ? pickFilters(applied) : emptyFilters(meta)))
  const [collapsed, setCollapsed] = useState(false)
  const [data, setData] = useState<SalesResponse | null>(null)
  const [completed, setCompleted] = useState<SalesQuery | null>(null)
  const [state, setState] = useState<ResultState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [searchSeq, setSearchSeq] = useState(0)
  const [exportState, setExportState] = useState<ExportState>({ state: 'idle' })
  const sourceRef = useRef<'search' | 'page' | 'restore'>('restore')
  const reqRef = useRef(0)
  const requestActive = useRef(false)
  const exportPending = useRef(false)

  useEffect(() => () => { ++reqRef.current }, [])

  function invalidate() {
    ++reqRef.current
    requestActive.current = false
    setData(null)
    setCompleted(null)
    setExportState((s) => s.state === 'pending' ? s : { state: 'idle' })
  }

  // URL이 바뀌면(뒤로가기 등) 입력 영역도 맞춘다
  useEffect(() => {
    if (applied) setDraft(pickFilters(applied))
  }, [applied])

  const run = useCallback(async (q: SalesQuery, source: string) => {
    const id = ++reqRef.current
    requestActive.current = true
    setData(null)
    setCompleted(null)
    setState('loading')
    setError(null)
    const sp = toSearchParams(q, { paging: false })
    sp.set('page', String(q.page))
    sp.set('pageSize', String(q.pageSize))
    sp.set('source', source)
    try {
      const res = await api<SalesResponse>(`/api/sales?${sp}`)
      if (id !== reqRef.current) return
      setData(res)
      setCompleted({ ...q, ...res.filters, division: res.filters.division ?? '',
        branch: res.filters.branch ?? '', productGroup: res.filters.productGroup ?? '',
        status: res.filters.status ?? '', page: res.page, pageSize: res.pageSize })
      setState(res.summary.count === 0 ? 'empty' : 'success')
      setSearchSeq((n) => n + 1)
    } catch (e) {
      if (id !== reqRef.current) return
      setError((e as Error).message)
      setState('error')
    } finally {
      if (id === reqRef.current) requestActive.current = false
    }
  }, [])

  useEffect(() => {
    invalidate()
    if (!applied) {
      setData(null)
      setState('idle')
      return
    }
    if (validateFilters(pickFilters(applied), meta)) {
      setState('error')
      setError(validateFilters(pickFilters(applied), meta))
      return
    }
    void run(applied, sourceRef.current)
    sourceRef.current = 'restore'
    return () => { ++reqRef.current }
  }, [applied, meta, run])

  function navigate(q: SalesQuery, source: 'search' | 'page') {
    sourceRef.current = source
    invalidate()
    requestActive.current = true
    // 클릭 즉시 로딩 상태로 바꿔서, 자동화 도구가 이전 결과를 새 결과로 오인하지 않게 한다
    setState('loading')
    setExportState((s) => (s.state === 'pending' ? s : { state: 'idle' }))
    setSearchParams(toSearchParams(q))
  }

  function search() {
    if (state === 'loading' || requestActive.current) return
    const q: SalesQuery = {
      ...draft,
      sort: applied?.sort ?? '-txDate',
      page: 1,
      pageSize: applied?.pageSize ?? 50,
    }
    // 같은 조건으로 다시 조회해도 실제로 재조회한다
    if (applied && sameFilters(draft, pickFilters(applied)) && applied.page === 1) {
      setExportState({ state: 'idle' })
      void run(q, 'search')
      return
    }
    navigate(q, 'search')
  }

  function reset() {
    setDraft(emptyFilters(meta))
  }

  async function exportExcel() {
    if (!canExport || !completed || !data || exportPending.current) return
    exportPending.current = true
    const generation = reqRef.current
    setExportState({ state: 'pending' })
    try {
      const sp = toSearchParams(completed, { paging: false })
      const res = await downloadFile(`/api/sales/export?${sp}`)
      if (generation === reqRef.current)
        setExportState({ state: 'done', filename: res.filename, rowCount: res.rowCount, exportId: res.exportId })
      else setExportState({ state: 'idle' })
    } catch (e) {
      if (generation === reqRef.current) setExportState({ state: 'error', message: (e as Error).message })
      else setExportState({ state: 'idle' })
    } finally {
      exportPending.current = false
    }
  }

  const dirty = !!applied && !sameFilters(draft, pickFilters(applied))
  const summaryText = completed ? describe(completed, meta) : null
  const busy = state === 'loading'
  const canExport = state === 'success' && !!data?.summary.count && !!completed && !!applied
    && sameFilters(draft, completed) && sameFilters(applied, completed)
    && applied.sort === completed.sort && !dirty && exportState.state !== 'pending'

  return (
    <>
      <FilterBar
        meta={meta}
        draft={draft}
        onChange={setDraft}
        onSearch={search}
        onReset={reset}
        searching={busy}
        dirty={dirty}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((v) => !v)}
        appliedSummary={summaryText}
      />

      <div className="flex flex-1 flex-col gap-4 p-6">
        <SummaryStrip data={state === 'success' || state === 'empty' ? data : null} />

        <section
          className="flex flex-col rounded-lg border border-line bg-surface shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
          aria-label="조회 결과"
          data-testid="results-region"
          data-state={state}
          data-search-seq={searchSeq}
          data-query-id={data?.queryId ?? ''}
        >
          <div className="flex min-h-13 flex-wrap items-center gap-3 border-b border-line px-4 py-2">
            <h2 className="text-sm font-semibold text-ink">
              매출 거래{' '}
              <span className="num font-normal text-muted" data-testid="results-count" data-value={data?.summary.count ?? 0}>
                ({fmtNumber(state === 'idle' ? 0 : (data?.summary.count ?? 0))})
              </span>
            </h2>
            {summaryText && state !== 'idle' && (
              <span className="min-w-0 flex-1 truncate text-xs text-faint" title={summaryText}>
                {summaryText}
              </span>
            )}
            <span className="sr-only" aria-live="polite" data-testid="results-announcement">
              {state === 'loading'
                ? '조회 중입니다.'
                : state === 'success'
                  ? `${data?.summary.count}건이 조회되었습니다.`
                  : state === 'empty'
                    ? '조회 결과가 없습니다.'
                    : state === 'error'
                      ? `조회 오류: ${error}`
                      : ''}
            </span>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {state !== 'idle' && data?.executedAt && (
                <span className="text-2xs text-faint" data-testid="results-executed-at">
                  조회 시각 {data.executedAt.replace('T', ' ')}
                </span>
              )}
              <Button
                variant="secondary"
                onClick={exportExcel}
                disabled={!canExport}
                data-testid="export-excel"
                title={dirty ? '변경한 조건을 먼저 조회해 주세요.' : undefined}
              >
                {exportState.state === 'pending' ? (
                  <Loader2 className="allow-spin text-brand-600" />
                ) : (
                  <FileSpreadsheet className="text-ok" />
                )}
                Excel 다운로드
              </Button>
            </div>
          </div>

          <ExportNotice state={exportState} onClose={() => setExportState({ state: 'idle' })} />

          <div className="relative min-h-[360px] flex-1">
            {state === 'loading' && <p className="px-4 pt-3 text-xs text-muted" role="status" data-testid="results-loading">새 조회 결과를 확인하고 있습니다. 완료 전에는 다운로드할 수 없습니다.</p>}
            {state === 'idle' && <IdlePanel />}
            {state === 'loading' && <SkeletonRows />}
            {state === 'error' && <ErrorPanel message={error ?? '알 수 없는 오류'} onRetry={() => applied && run(applied, 'search')} />}
            {state === 'empty' && <EmptyPanel onReset={() => { reset(); setCollapsed(false) }} />}
            {state === 'success' && data && (
                <SalesTable
                  rows={data.rows}
                  sort={completed?.sort ?? '-txDate'}
                  busy={busy}
                  onSortChange={(sort) => applied && navigate({ ...applied, sort, page: 1 }, 'page')}
                />
            )}
          </div>

          {data && state === 'success' && (
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              pageSize={data.pageSize}
              total={data.summary.count}
              pageSizes={meta.pageSizes}
              disabled={busy}
              onPage={(page) => applied && navigate({ ...applied, page }, 'page')}
              onPageSize={(pageSize) => applied && navigate({ ...applied, pageSize, page: 1 }, 'page')}
            />
          )}
        </section>
      </div>
    </>
  )
}

function describe(q: SalesQuery, meta: FilterMeta) {
  const name = (list: { code: string; name: string }[], code: string) => list.find((x) => x.code === code)?.name
  return [
    `기간 ${q.from} ~ ${q.to}`,
    q.division && `사업부 ${name(meta.divisions, q.division)}`,
    q.branch && `지점 ${name(meta.branches, q.branch)}`,
    q.productGroup && `제품군 ${name(meta.productGroups, q.productGroup)}`,
    q.status && `상태 ${name(meta.statuses, q.status)}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

function SummaryStrip({ data }: { data: SalesResponse | null }) {
  const s = data?.summary
  const items = [
    { id: 'results-total-count', label: '조회 건수', value: s?.count, unit: '건' },
    { id: 'results-total-qty', label: '순 거래수량', value: s?.qty, unit: '대' },
    { id: 'results-total-gross', label: '총매출 (정상)', value: s?.grossAmount, unit: '원' },
    { id: 'results-total-discount', label: '할인 합계', value: s?.discountAmount, unit: '원' },
    { id: 'results-total-return', label: '반품 금액', value: s?.returnAmount, unit: '원' },
  ]
  return (
    <div className="grid grid-cols-3 min-[1400px]:grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,1.35fr)] gap-3" data-testid="summary-strip">
      {items.map((it) => (
        <div key={it.id} className="rounded-lg border border-line bg-surface px-4 py-3">
          <div className="text-2xs font-medium text-muted">{it.label}</div>
          <div className="mt-1 flex items-baseline gap-1">
            <span
              className={cn('num text-lg font-semibold text-ink', (it.value ?? 0) < 0 && 'text-danger')}
              data-testid={it.id}
              data-value={it.value ?? ''}
            >
              {it.value === undefined ? '—' : fmtNumber(it.value)}
            </span>
            {it.value !== undefined && <span className="text-xs text-faint">{it.unit}</span>}
          </div>
        </div>
      ))}
      <div className="rounded-lg border border-navy-800 bg-navy-900 px-4 py-3 text-white">
        <div className="flex items-center justify-between text-2xs font-medium text-white/65">
          순매출 합계
          {s && <span className="text-white/50">≈ {fmtKoreanUnit(s.netAmount)}원</span>}
        </div>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="num text-xl font-bold" data-testid="results-total-net" data-value={s?.netAmount ?? ''}>
            {s ? fmtNumber(s.netAmount) : '—'}
          </span>
          {s && <span className="text-xs text-white/60">원</span>}
        </div>
      </div>
    </div>
  )
}

function ExportNotice({ state, onClose }: { state: ExportState; onClose: () => void }) {
  return (
    <div
      data-testid="export-status"
      data-state={state.state}
      data-filename={state.state === 'done' ? state.filename : ''}
      data-export-id={state.state === 'done' ? state.exportId : ''}
      role="status"
      aria-live="polite"
    >
      {state.state === 'done' && (
        <div className="flex items-center gap-2 border-b border-ok/20 bg-ok-bg px-4 py-2 text-xs text-ok">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>
            다운로드 완료 · <b className="font-semibold">{state.filename}</b> ({fmtNumber(state.rowCount)}건)
          </span>
          <Link to="/sales/downloads" className="ml-2 font-semibold underline underline-offset-2">
            다운로드 이력 보기
          </Link>
          <button type="button" onClick={onClose} className="ml-auto rounded p-0.5 hover:bg-ok/10" aria-label="알림 닫기">
            <X className="size-3.5" />
          </button>
        </div>
      )}
      {state.state === 'error' && (
        <div role="alert" className="flex items-center gap-2 border-b border-danger/20 bg-danger-bg px-4 py-2 text-xs text-danger">
          <AlertTriangle className="size-4 shrink-0" />
          <span>다운로드 실패 · {state.message}</span>
          <button type="button" onClick={onClose} className="ml-auto rounded p-0.5 hover:bg-danger/10" aria-label="알림 닫기">
            <X className="size-3.5" />
          </button>
        </div>
      )}
      {state.state === 'pending' && (
        <div className="flex items-center gap-2 border-b border-line bg-brand-50 px-4 py-2 text-xs text-brand-700">
          <Loader2 className="allow-spin size-4" /> Excel 파일을 생성하고 있습니다…
        </div>
      )}
    </div>
  )
}

function IdlePanel() {
  return (
    <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center" data-testid="results-idle">
      <div className="grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600">
        <SlidersHorizontal className="size-5" />
      </div>
      <p className="mt-3 text-sm font-semibold text-ink">검색 조건을 설정한 뒤 [조회]를 눌러 주세요.</p>
      <p className="mt-1 text-xs text-muted">조회 기간은 필수이며, 나머지 조건은 선택 사항입니다.</p>
    </div>
  )
}

function EmptyPanel({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center" data-testid="results-empty">
      <div className="grid size-12 place-items-center rounded-full bg-subtle text-faint ring-1 ring-line">
        <SearchX className="size-5" />
      </div>
      <p className="mt-3 text-sm font-semibold text-ink">조건에 맞는 거래가 없습니다.</p>
      <p className="mt-1 text-xs text-muted">조회 기간을 넓히거나 사업부·지점·제품군 조건을 변경해 보세요.</p>
      <Button size="sm" className="mt-4" onClick={onReset} data-testid="empty-reset">
        검색 조건 초기화
      </Button>
    </div>
  )
}

function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center" data-testid="results-error" role="alert">
      <div className="grid size-12 place-items-center rounded-full bg-danger-bg text-danger">
        <AlertTriangle className="size-5" />
      </div>
      <p className="mt-3 text-sm font-semibold text-ink">조회 중 오류가 발생했습니다.</p>
      <p className="mt-1 max-w-[440px] text-xs text-muted" data-testid="results-error-message">
        {message}
      </p>
      <Button size="sm" className="mt-4" onClick={onRetry} data-testid="results-retry">
        <RefreshCw /> 다시 시도
      </Button>
    </div>
  )
}
