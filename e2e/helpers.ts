import { expect, type Page } from '@playwright/test'

export const DEMO = { username: 'demo', password: 'Demo!2026' }
export const ADMIN = { username: 'admin', password: 'Admin!2026' }

export async function login(page: Page, account = DEMO) {
  await page.goto('/login')
  await page.getByLabel('아이디').fill(account.username)
  await page.getByLabel('비밀번호').fill(account.password)
  await page.getByTestId('login-submit').click()
  await expect(page).toHaveURL(/\/sales\/performance/)
}

export interface SearchInput {
  from?: string
  to?: string
  division?: string
  branch?: string
  productGroup?: string
  status?: string
}

export interface SearchResult {
  state: string
  count: number
  net: number
  qty: number
  queryId: string
}

const results = (page: Page) => page.getByTestId('results-region')

/** 검색 조건 입력 → [조회] → 완료(성공/빈 결과)까지 대기 */
export async function search(page: Page, input: SearchInput): Promise<SearchResult> {
  if (input.from) await page.getByLabel('조회 시작일').fill(input.from)
  if (input.to) await page.getByLabel('조회 종료일').fill(input.to)
  if (input.division !== undefined) await selectByLabel(page, '사업부', input.division)
  if (input.branch !== undefined) await selectByLabel(page, '지점', input.branch)
  if (input.productGroup !== undefined) await selectByLabel(page, '제품군', input.productGroup)
  if (input.status !== undefined) await selectByLabel(page, '거래 상태', input.status)

  const before = Number(await results(page).getAttribute('data-search-seq'))
  await page.getByTestId('filter-search').click()
  await waitForSearch(page, before)
  return readResult(page)
}

export async function waitForSearch(page: Page, beforeSeq: number) {
  // 조회 순번이 증가하고 상태가 완료(success/empty)일 때까지 기다린다
  await expect(results(page)).not.toHaveAttribute('data-search-seq', String(beforeSeq))
  await expect(results(page)).toHaveAttribute('data-state', /^(success|empty)$/)
}

export async function readResult(page: Page): Promise<SearchResult> {
  const region = results(page)
  return {
    state: (await region.getAttribute('data-state')) ?? '',
    queryId: (await region.getAttribute('data-query-id')) ?? '',
    count: Number(await page.getByTestId('results-count').getAttribute('data-value')),
    net: Number(await page.getByTestId('results-total-net').getAttribute('data-value')),
    qty: Number(await page.getByTestId('results-total-qty').getAttribute('data-value')),
  }
}

async function selectByLabel(page: Page, label: string, optionLabel: string) {
  const select = page.getByLabel(label, { exact: true })
  if (optionLabel === '' || optionLabel === '전체') await select.selectOption('')
  else await select.selectOption({ label: optionLabel })
}

/** 화면 테이블의 현재 페이지 행을 셀 텍스트 배열로 읽는다 */
export async function readTableRows(page: Page) {
  return page.getByTestId('sales-row').evaluateAll((rows) =>
    rows.map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent ?? '').trim())),
  )
}
