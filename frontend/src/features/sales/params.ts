import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import type { FilterMeta } from '@/lib/types'

export interface SalesFilters {
  from: string
  to: string
  division: string
  branch: string
  productGroup: string
  status: string
}

export interface SalesQuery extends SalesFilters {
  sort: string
  page: number
  pageSize: number
}

export const DEFAULT_SORT = '-txDate'
export const DEFAULT_PAGE_SIZE = 50
const FILTER_KEYS = ['from', 'to', 'division', 'branch', 'productGroup', 'status'] as const

export const emptyFilters = (meta: FilterMeta): SalesFilters => ({
  from: meta.defaultRange.from,
  to: meta.defaultRange.to,
  division: '',
  branch: '',
  productGroup: '',
  status: '',
})

/** URL 쿼리스트링 → 적용된 조회 조건. 기간이 없으면 아직 조회 전(null). */
export function readQuery(sp: URLSearchParams): SalesQuery | null {
  const from = sp.get('from')
  const to = sp.get('to')
  if (!from || !to) return null
  const page = Number(sp.get('page') ?? 1)
  const pageSize = Number(sp.get('pageSize') ?? DEFAULT_PAGE_SIZE)
  return {
    from,
    to,
    division: sp.get('division') ?? '',
    branch: sp.get('branch') ?? '',
    productGroup: sp.get('productGroup') ?? '',
    status: sp.get('status') ?? '',
    sort: sp.get('sort') ?? DEFAULT_SORT,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: [25, 50, 100].includes(pageSize) ? pageSize : DEFAULT_PAGE_SIZE,
  }
}

/** 조회 조건 → URL/API 쿼리스트링 (비어 있는 조건은 생략) */
export function toSearchParams(q: Partial<SalesQuery>, opts: { paging?: boolean } = { paging: true }) {
  const sp = new URLSearchParams()
  for (const k of FILTER_KEYS) if (q[k]) sp.set(k, String(q[k]))
  // URL에서는 기본 정렬을 생략하고, API·내보내기 요청에는 항상 정렬을 명시한다
  if (q.sort && (q.sort !== DEFAULT_SORT || !opts.paging)) sp.set('sort', q.sort)
  if (opts.paging) {
    if (q.page && q.page > 1) sp.set('page', String(q.page))
    if (q.pageSize && q.pageSize !== DEFAULT_PAGE_SIZE) sp.set('pageSize', String(q.pageSize))
  }
  return sp
}

export const sameFilters = (a: SalesFilters, b: SalesFilters) => FILTER_KEYS.every((k) => a[k] === b[k])

export function pickFilters(q: SalesQuery): SalesFilters {
  return {
    from: q.from,
    to: q.to,
    division: q.division,
    branch: q.branch,
    productGroup: q.productGroup,
    status: q.status,
  }
}

let metaCache: FilterMeta | null = null

export function useFilterMeta() {
  const [meta, setMeta] = useState<FilterMeta | null>(metaCache)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (metaCache) return
    api<FilterMeta>('/api/meta/filters')
      .then((m) => {
        metaCache = m
        setMeta(m)
      })
      .catch((e: Error) => setError(e.message))
  }, [])
  return { meta, error }
}
