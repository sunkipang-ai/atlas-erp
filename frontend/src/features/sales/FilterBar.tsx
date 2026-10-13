import { useMemo, type FormEvent } from 'react'
import { ChevronDown, ChevronUp, RotateCcw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/field'
import type { FilterMeta } from '@/lib/types'
import type { SalesFilters } from './params'

interface Props {
  meta: FilterMeta
  draft: SalesFilters
  onChange: (next: SalesFilters) => void
  onSearch: () => void
  onReset: () => void
  searching: boolean
  dirty: boolean
  collapsed: boolean
  onToggleCollapsed: () => void
  appliedSummary: string | null
}

export function validateFilters(f: SalesFilters, meta: FilterMeta): string | null {
  const iso = /^\d{4}-\d{2}-\d{2}$/
  if (!iso.test(f.from) || !iso.test(f.to)) return '조회 기간을 YYYY-MM-DD 형식으로 입력해 주세요.'
  if (f.from > f.to) return '조회 시작일이 종료일보다 늦습니다.'
  if (f.to < meta.dataRange.min || f.from > meta.dataRange.max)
    return `데이터 보유 기간(${meta.dataRange.min} ~ ${meta.dataRange.max})을 벗어났습니다.`
  return null
}

export function FilterBar({
  meta,
  draft,
  onChange,
  onSearch,
  onReset,
  searching,
  dirty,
  collapsed,
  onToggleCollapsed,
  appliedSummary,
}: Props) {
  const set = <K extends keyof SalesFilters>(k: K, v: SalesFilters[K]) => onChange({ ...draft, [k]: v })
  const error = validateFilters(draft, meta)

  const groups = useMemo(
    () => meta.productGroups.filter((g) => !draft.division || g.divisionCode === draft.division),
    [meta, draft.division],
  )
  const regions = useMemo(() => {
    const map = new Map<string, FilterMeta['branches']>()
    for (const b of meta.branches) map.set(b.region, [...(map.get(b.region) ?? []), b])
    return [...map.entries()]
  }, [meta])

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!error) onSearch()
  }

  return (
    <section
      className="border-b border-line bg-surface"
      aria-label="검색 조건"
      data-testid="filter-bar"
      data-collapsed={collapsed}
    >
      {collapsed ? (
        <div className="flex h-11 items-center gap-3 px-6 text-xs text-muted">
          <span className="font-semibold text-ink-2">검색 조건</span>
          <span className="truncate" data-testid="filter-summary">
            {appliedSummary ?? '필터 미적용'}
          </span>
          <Button size="sm" variant="ghost" className="ml-auto text-brand-600" onClick={onToggleCollapsed}>
            <ChevronDown /> 필터 펼치기
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="px-6 pt-4 pb-4" data-testid="filter-form">
          <div className="grid grid-cols-3 min-[1400px]:grid-cols-[repeat(6,minmax(0,1fr))_auto] items-end gap-x-3 gap-y-3">
            <Field label="조회 시작일" htmlFor="filter-date-from" required>
              <Input
                id="filter-date-from"
                type="date"
                min={meta.dataRange.min}
                max={meta.dataRange.max}
                value={draft.from}
                onChange={(e) => set('from', e.target.value)}
                aria-invalid={!!error && draft.from > draft.to}
                data-testid="filter-date-from"
              />
            </Field>
            <Field label="조회 종료일" htmlFor="filter-date-to" required>
              <Input
                id="filter-date-to"
                type="date"
                min={meta.dataRange.min}
                max={meta.dataRange.max}
                value={draft.to}
                onChange={(e) => set('to', e.target.value)}
                aria-invalid={!!error && draft.from > draft.to}
                data-testid="filter-date-to"
              />
            </Field>
            <Field label="사업부" htmlFor="filter-division">
              <Select
                id="filter-division"
                value={draft.division}
                onChange={(e) => {
                  const division = e.target.value
                  const keepGroup = meta.productGroups.some(
                    (g) => g.code === draft.productGroup && (!division || g.divisionCode === division),
                  )
                  onChange({ ...draft, division, productGroup: keepGroup ? draft.productGroup : '' })
                }}
                data-testid="filter-division"
              >
                <option value="">전체</option>
                {meta.divisions.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="지점" htmlFor="filter-branch">
              <Select
                id="filter-branch"
                value={draft.branch}
                onChange={(e) => set('branch', e.target.value)}
                data-testid="filter-branch"
              >
                <option value="">전체</option>
                {regions.map(([region, list]) => (
                  <optgroup key={region} label={region}>
                    {list.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </Field>
            <Field label="제품군" htmlFor="filter-product-group">
              <Select
                id="filter-product-group"
                value={draft.productGroup}
                onChange={(e) => set('productGroup', e.target.value)}
                data-testid="filter-product-group"
              >
                <option value="">전체</option>
                {groups.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="거래 상태" htmlFor="filter-status">
              <Select
                id="filter-status"
                value={draft.status}
                onChange={(e) => set('status', e.target.value)}
                data-testid="filter-status"
              >
                <option value="">전체</option>
                {meta.statuses.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="col-span-3 flex justify-end gap-2 min-[1400px]:col-span-1">
              <Button onClick={onReset} data-testid="filter-reset" aria-label="검색 조건 초기화">
                <RotateCcw /> 초기화
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="min-w-[84px]"
                disabled={!!error || searching}
                data-testid="filter-search"
              >
                <Search /> 조회
              </Button>
            </div>
          </div>

          <div className="mt-3 flex min-h-5 items-center gap-3 text-xs">
            {error ? (
              <span role="alert" className="font-medium text-danger" data-testid="filter-error">
                {error}
              </span>
            ) : dirty ? (
              <span className="font-medium text-warn" data-testid="filter-dirty">
                검색 조건이 변경되었습니다. [조회]를 눌러 결과에 반영하세요.
              </span>
            ) : (
              <span className="text-faint">
                데이터 보유 기간 {meta.dataRange.min} ~ {meta.dataRange.max} · 날짜는 직접 입력하거나 달력에서
                선택할 수 있습니다.
              </span>
            )}
            <Button size="sm" variant="ghost" className="ml-auto text-muted" onClick={onToggleCollapsed}>
              <ChevronUp /> 필터 접기
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
