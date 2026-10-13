import { expect, test } from '@playwright/test'
import { login, readResult, readTableRows, search, waitForSearch } from './helpers'

test.beforeEach(async ({ page }) => {
  await login(page)
})

test('필터를 바꾸면 결과 건수와 합계가 정확히 바뀐다', async ({ page }) => {
  const all = await search(page, { from: '2026-04-01', to: '2026-09-30' })
  expect(all.count).toBeGreaterThan(2000)

  // 상태별 결과의 합 = 전체
  const normal = await search(page, { status: '정상' })
  const cancelled = await search(page, { status: '취소' })
  const returned = await search(page, { status: '반품' })
  expect(normal.count + cancelled.count + returned.count).toBe(all.count)
  expect(normal.net + cancelled.net + returned.net).toBe(all.net)
  expect(cancelled.net).toBe(0)
  expect(returned.net).toBeLessThan(0)
  for (const r of await readTableRows(page)) expect(r[10]).toBe('반품')

  // 사업부별 결과의 합 = 전체
  let sum = 0
  let count = 0
  for (const division of ['IT기기사업부', '생활가전사업부', '산업솔루션사업부']) {
    const r = await search(page, { status: '', division })
    sum += r.net
    count += r.count
  }
  expect(count).toBe(all.count)
  expect(sum).toBe(all.net)

  // 지점 조건
  await search(page, { division: '', branch: '부산지점' })
  for (const r of await readTableRows(page)) expect(r[3]).toBe('부산지점')
})

test('결과가 없으면 빈 결과 화면을 표시하고 다운로드를 막는다', async ({ page }) => {
  // 2026-09-27은 일요일 (휴무, 거래 없음)
  const r = await search(page, { from: '2026-09-27', to: '2026-09-27' })
  expect(r.state).toBe('empty')
  expect(r.count).toBe(0)
  await expect(page.getByTestId('results-empty')).toBeVisible()
  await expect(page.getByTestId('export-excel')).toBeDisabled()
})

test('잘못된 기간은 조회하지 않고 오류를 표시한다', async ({ page }) => {
  await page.getByLabel('조회 시작일').fill('2026-09-30')
  await page.getByLabel('조회 종료일').fill('2026-09-01')
  await expect(page.getByTestId('filter-error')).toContainText('시작일이 종료일보다 늦습니다')
  await expect(page.getByTestId('filter-search')).toBeDisabled()
})

test('날짜는 키보드 입력만으로 지정할 수 있다', async ({ page }) => {
  // 포커스가 들어가면 첫 칸(연도)부터 순서대로 입력된다: 연 → 월 → 일
  const from = page.getByLabel('조회 시작일')
  await from.focus()
  await from.pressSequentially('20260715')
  await expect(from).toHaveValue('2026-07-15')

  const to = page.getByLabel('조회 종료일')
  await to.focus()
  await to.pressSequentially('20260731')
  await expect(to).toHaveValue('2026-07-31')

  const before = Number(await page.getByTestId('results-region').getAttribute('data-search-seq'))
  await to.press('Enter') // 폼 제출 = 조회
  await waitForSearch(page, before)
  for (const r of await readTableRows(page)) expect(r[1] >= '2026-07-15' && r[1] <= '2026-07-31').toBe(true)
})

test('정렬과 페이지 이동이 서버 결과와 일치한다', async ({ page }) => {
  const r = await search(page, { from: '2026-06-01', to: '2026-06-30' })
  const page1 = await readTableRows(page)

  await page.getByTestId('pagination-next').click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'success')
  await expect(page.getByTestId('pagination-info')).toContainText(`51–100 / 총 ${new Intl.NumberFormat('ko-KR').format(r.count)}건`)
  const page2 = await readTableRows(page)
  expect(page2[0][0]).not.toBe(page1[0][0])

  await page.getByTestId('sort-netAmount').click()
  await expect(page).toHaveURL(/sort=-netAmount/)
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'success')
  await expect(page.locator('th[aria-sort=descending]')).toContainText('최종 매출액')
  const amounts = (await readTableRows(page)).map((row) => Number(row[9].replace(/,/g, '')))
  expect(amounts).toEqual([...amounts].sort((a, b) => b - a))
  expect((await readResult(page)).count).toBe(r.count) // 정렬은 건수에 영향 없음
})

test('다운로드 실패 시 오류를 표시하고 다시 시도할 수 있다', async ({ page }) => {
  await search(page, { from: '2026-09-01', to: '2026-09-30', productGroup: '모니터' })

  // 서버 오류를 한 번 흉내 낸다
  await page.route('**/api/sales/export**', (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ detail: 'Excel 파일 생성 중 오류가 발생했습니다.' }) }),
  )
  await page.getByTestId('export-excel').click()
  await expect(page.getByTestId('export-status')).toHaveAttribute('data-state', 'error')
  await expect(page.getByTestId('export-status')).toContainText('Excel 파일 생성 중 오류가 발생했습니다.')

  await page.unroute('**/api/sales/export**')
  const download = page.waitForEvent('download')
  await page.getByTestId('export-excel').click()
  expect((await download).suggestedFilename()).toContain('_모니터_')
  await expect(page.getByTestId('export-status')).toHaveAttribute('data-state', 'done')
})
