import { useMemo } from 'react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { StatusBadge } from '@/components/ui/badge'
import { Select } from '@/components/ui/field'
import { cn } from '@/lib/cn'
import { fmtNumber } from '@/lib/format'
import type { SalesRow } from '@/lib/types'

type Align = 'left' | 'right' | 'center'
declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    align?: Align
    width?: number
  }
}

const money = (v: number) => (
  <span className={cn('num', v < 0 && 'text-danger')}>{fmtNumber(v)}</span>
)

const columns: ColumnDef<SalesRow>[] = [
  {
    id: 'txId',
    header: '거래번호',
    accessorKey: 'txId',
    meta: { width: 158 },
    cell: ({ row }) => (
      <span className="font-mono text-xs text-brand-700" title={row.original.origTxId ? `원거래 ${row.original.origTxId}` : undefined}>
        {row.original.txId}
      </span>
    ),
  },
  { id: 'txDate', header: '거래일', accessorKey: 'txDate', meta: { width: 100 }, cell: (c) => <span className="num">{c.getValue<string>()}</span> },
  { id: 'division', header: '사업부', accessorKey: 'division', meta: { width: 112 } },
  { id: 'branch', header: '지점', accessorKey: 'branch', meta: { width: 86 } },
  {
    id: 'model',
    header: '제품 모델',
    accessorKey: 'model',
    meta: {}, // 남는 폭을 사용
    cell: ({ row }) => (
      <span className="font-medium text-ink" title={row.original.productCode}>
        {row.original.model}
      </span>
    ),
  },
  { id: 'productGroup', header: '제품군', accessorKey: 'productGroup', meta: { width: 80 } },
  { id: 'qty', header: '거래수량', accessorKey: 'qty', meta: { align: 'right', width: 92 }, cell: (c) => money(c.getValue<number>()) },
  { id: 'unitPrice', header: '판매단가', accessorKey: 'unitPrice', meta: { align: 'right', width: 100 }, cell: (c) => money(c.getValue<number>()) },
  { id: 'discount', header: '할인금액', accessorKey: 'discount', meta: { align: 'right', width: 94 }, cell: (c) => money(c.getValue<number>()) },
  {
    id: 'netAmount',
    header: '최종 매출액',
    accessorKey: 'netAmount',
    meta: { align: 'right', width: 116 },
    cell: (c) => <b className="font-semibold">{money(c.getValue<number>())}</b>,
  },
  {
    id: 'status',
    header: '거래 상태',
    accessorKey: 'status',
    meta: { align: 'center', width: 92 },
    cell: ({ row }) => <StatusBadge status={row.original.status} label={row.original.statusName} />,
  },
]

export const parseSort = (sort: string): SortingState => [
  { id: sort.replace(/^-/, ''), desc: sort.startsWith('-') },
]

interface Props {
  rows: SalesRow[]
  sort: string
  onSortChange: (sort: string) => void
  busy: boolean
}

export function SalesTable({ rows, sort, onSortChange, busy }: Props) {
  const sorting = useMemo(() => parseSort(sort), [sort])
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    manualSorting: true,
    manualPagination: true,
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (r) => r.txId,
  })

  function toggle(id: string) {
    const cur = sorting[0]
    if (cur?.id !== id) {
      // 금액·날짜는 내림차순부터, 그 외 텍스트는 오름차순부터
      const descFirst = ['txDate', 'qty', 'unitPrice', 'discount', 'netAmount'].includes(id)
      onSortChange(descFirst ? `-${id}` : id)
    } else {
      onSortChange(cur.desc ? id : `-${id}`)
    }
  }

  return (
    <table className="w-full table-fixed border-separate border-spacing-0 text-xs min-[1400px]:text-sm" data-testid="sales-table" aria-busy={busy}>
      <colgroup>
        {table.getAllLeafColumns().map((c) => (
          <col key={c.id} style={{ width: c.columnDef.meta?.width ? `${c.columnDef.meta.width / 1168 * 100}%` : undefined }} />
        ))}
      </colgroup>
      <thead>
        {table.getHeaderGroups().map((hg) => (
          <tr key={hg.id}>
            {hg.headers.map((h) => {
              const sorted = h.column.getIsSorted()
              const align = h.column.columnDef.meta?.align ?? 'left'
              const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
              return (
                <th
                  key={h.id}
                  scope="col"
                  aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                  className="sticky top-0 z-10 border-b border-line-strong bg-subtle p-0 text-2xs min-[1400px]:text-xs font-semibold text-ink-2"
                >
                  <button
                    type="button"
                    onClick={() => toggle(h.column.id)}
                    data-testid={`sort-${h.column.id}`}
                    className={cn(
                      'flex h-9 w-full items-center gap-1 px-2 min-[1400px]:px-3 whitespace-nowrap hover:bg-navy-900/5',
                      align === 'right' && 'justify-end',
                      align === 'center' && 'justify-center',
                      sorted && 'text-brand-700',
                    )}
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}
                    <Icon className={cn('size-3', !sorted && 'text-faint/70')} aria-hidden />
                  </button>
                </th>
              )
            })}
          </tr>
        ))}
      </thead>
      <tbody className={cn(busy && 'opacity-50')}>
        {table.getRowModel().rows.map((row) => (
          <tr
            key={row.id}
            className="hover:bg-brand-50/60 [&:nth-child(even)]:bg-subtle/60"
            data-testid="sales-row"
            data-tx-id={row.original.txId}
            data-status={row.original.status}
          >
            {row.getVisibleCells().map((cell) => {
              const align = cell.column.columnDef.meta?.align ?? 'left'
              return (
                <td
                  key={cell.id}
                  data-col={cell.column.id}
                  className={cn(
                    'h-9 truncate border-b border-line px-2 min-[1400px]:px-3 text-ink-2',
                    align === 'right' && 'text-right',
                    align === 'center' && 'text-center',
                  )}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function SkeletonRows({ count = 12 }: { count?: number }) {
  return (
    <div className="divide-y divide-line" aria-hidden>
      <div className="h-9 bg-subtle" />
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex h-9 items-center gap-6 px-3">
          {[18, 10, 12, 9, 16, 8, 6, 10, 9, 11, 7].map((w, j) => (
            <div key={j} className="h-2.5 rounded bg-line/80" style={{ width: `${w}%` }} />
          ))}
        </div>
      ))}
    </div>
  )
}

interface PaginationProps {
  page: number
  pageCount: number
  pageSize: number
  total: number
  pageSizes: number[]
  onPage: (p: number) => void
  onPageSize: (s: number) => void
  disabled: boolean
}

export function Pagination({ page, pageCount, pageSize, total, pageSizes, onPage, onPageSize, disabled }: PaginationProps) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(total, page * pageSize)
  const windowStart = Math.max(1, Math.min(page - 2, pageCount - 4))
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, i) => windowStart + i)

  const nav = 'grid size-7 place-items-center rounded-md text-xs text-ink-2 hover:bg-subtle disabled:text-faint/60 disabled:hover:bg-transparent'

  return (
    <div className="flex h-12 items-center gap-4 border-t border-line px-4 text-xs text-muted" data-testid="pagination">
      <div className="flex items-center gap-2">
        <label htmlFor="pagination-page-size">페이지당 행 수</label>
        <Select
          id="pagination-page-size"
          className="h-7 w-[76px] text-xs"
          value={pageSize}
          disabled={disabled}
          onChange={(e) => onPageSize(Number(e.target.value))}
          data-testid="pagination-page-size"
        >
          {pageSizes.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
      </div>
      <span className="num" data-testid="pagination-info">
        {fmtNumber(start)}–{fmtNumber(end)} / 총 {fmtNumber(total)}건
      </span>
      <nav className="ml-auto flex items-center gap-1" aria-label="페이지 이동">
        <button type="button" className={nav} disabled={disabled || page <= 1} onClick={() => onPage(1)} aria-label="첫 페이지" data-testid="pagination-first">
          <ChevronsLeft className="size-4" />
        </button>
        <button type="button" className={nav} disabled={disabled || page <= 1} onClick={() => onPage(page - 1)} aria-label="이전 페이지" data-testid="pagination-prev">
          <ChevronLeft className="size-4" />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            className={cn(nav, 'num w-auto min-w-7 px-1.5', p === page && 'bg-navy-900 font-semibold text-white hover:bg-navy-900')}
            aria-current={p === page ? 'page' : undefined}
            disabled={disabled}
            onClick={() => onPage(p)}
            data-testid={`pagination-page-${p}`}
          >
            {p}
          </button>
        ))}
        <button type="button" className={nav} disabled={disabled || page >= pageCount} onClick={() => onPage(page + 1)} aria-label="다음 페이지" data-testid="pagination-next">
          <ChevronRight className="size-4" />
        </button>
        <button type="button" className={nav} disabled={disabled || page >= pageCount} onClick={() => onPage(pageCount)} aria-label="마지막 페이지" data-testid="pagination-last">
          <ChevronsRight className="size-4" />
        </button>
      </nav>
    </div>
  )
}
