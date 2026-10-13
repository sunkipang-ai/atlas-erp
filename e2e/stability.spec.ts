import { expect, test } from '@playwright/test'
import { login, search, readResult } from './helpers'

test.beforeEach(async ({ page }) => { await login(page) })

test('필터 변경과 재조회 중 다운로드를 막고 완료 후 허용한다', async ({ page }) => {
  await search(page, { from: '2026-07-01', to: '2026-09-30', productGroup: '노트북' })
  await expect(page.getByTestId('export-excel')).toBeEnabled()
  await page.getByLabel('지점', { exact: true }).selectOption('BSN')
  await expect(page.getByTestId('export-excel')).toBeDisabled()
  let release!: () => void
  const held = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/api/sales?**', async (route) => { await held; await route.continue() })
  await page.getByTestId('filter-search').click()
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'loading')
  await expect(page.getByTestId('export-excel')).toBeDisabled()
  await expect(page.getByTestId('results-total-net')).toHaveAttribute('data-value', '')
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-query-id', '')
  release()
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'success')
  await expect(page.getByTestId('export-excel')).toBeEnabled()
  const request = page.waitForRequest('**/api/sales/export?**')
  const download = page.waitForEvent('download')
  await page.getByTestId('export-excel').click()
  expect(new URL((await request).url()).searchParams.get('branch')).toBe('BSN')
  await download
})

test('늦은 이전 응답이 최신 조회 결과를 덮어쓰지 않는다', async ({ page }) => {
  let release!: () => void, fulfilled!: () => void
  const held = new Promise<void>((resolve) => { release = resolve })
  const delivered = new Promise<void>((resolve) => { fulfilled = resolve })
  let captured!: () => void
  const ready = new Promise<void>((resolve) => { captured = resolve })
  await page.route('**/api/sales?**', async (route) => {
    if (new URL(route.request().url()).searchParams.get('productGroup') !== 'NB') return route.continue()
    const response = await route.fetch()
    captured()
    await held
    await route.fulfill({ response })
    fulfilled()
  })
  await page.getByLabel('제품군', { exact: true }).selectOption('NB')
  await page.getByTestId('filter-search').click()
  await ready
  // Browser history can change while a request is in flight.
  await page.evaluate(() => {
    history.pushState({}, '', '/sales/performance?from=2026-07-01&to=2026-09-30&productGroup=MN')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'success')
  const current = await readResult(page)
  const oldResponse = page.waitForResponse((r) => r.url().includes('/api/sales?') && r.url().includes('productGroup=NB'))
  release()
  await delivered
  await oldResponse
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  expect(await readResult(page)).toEqual(current)
  await expect(page.getByLabel('제품군', { exact: true })).toHaveValue('MN')
  await expect(page.getByTestId('sales-row').first()).toContainText('모니터')
})

test('조회 실패 시 이전 결과를 지우고 다운로드를 막는다', async ({ page }) => {
  await search(page, { productGroup: '노트북' })
  await page.route('**/api/sales?**', (route) => route.fulfill({ status: 500, json: { detail: '조회 실패 테스트' } }))
  await page.getByTestId('filter-search').click()
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'error')
  await expect(page.getByTestId('results-error')).toContainText('조회 실패 테스트')
  await expect(page.getByTestId('export-excel')).toBeDisabled()
  await expect(page.getByTestId('sales-row')).toHaveCount(0)
  await expect(page.getByTestId('results-total-net')).toHaveAttribute('data-value', '')
})

test('로그아웃 실패는 로그인 상태를 유지하고 오류와 재시도를 제공한다', async ({ page }) => {
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 500, json: { detail: '서버 오류' } }))
  await page.getByTestId('user-menu').click()
  await page.getByTestId('logout').click()
  await expect(page.getByTestId('logout-error')).toContainText('로그아웃하지 못했습니다')
  await expect(page).toHaveURL(/sales\/performance/)
  await page.reload()
  await expect(page.getByTestId('results-region')).toBeVisible()
  await page.unroute('**/api/auth/logout')
  await page.getByTestId('user-menu').click()
  await page.getByTestId('logout').click()
  await expect(page).toHaveURL(/\/login(?:\?|$)/)
  await page.reload()
  await expect(page.getByTestId('login-submit')).toBeVisible()
})

test('로그아웃 응답만 유실되어도 서버에서 세션 삭제가 확인되면 로그아웃한다', async ({ page }) => {
  await page.route('**/api/auth/logout', async (route) => { await route.fetch(); await route.abort() })
  await page.getByTestId('user-menu').click()
  await page.getByTestId('logout').click()
  await expect(page).toHaveURL(/\/login(?:\?|$)/)
  await page.reload()
  await expect(page.getByTestId('login-submit')).toBeVisible()
})

for (const width of [1280, 1440]) {
  test(`${width}px에서 주요 컨트롤이 화면 안에 있고 가로 스크롤이 없다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await search(page, { from: '2026-07-01', to: '2026-09-30', productGroup: '노트북' })
    for (const id of ['filter-date-from', 'filter-date-to', 'filter-division', 'filter-branch', 'filter-product-group', 'filter-status', 'filter-search', 'filter-reset', 'export-excel']) {
      const box = await page.getByTestId(id).boundingBox()
      expect(box).not.toBeNull()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width)
      await expect(page.getByTestId(id)).toBeInViewport()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    const model = await page.locator('[data-testid=sales-row] [data-col=model]').first().boundingBox()
    expect(model!.width).toBeGreaterThan(90)
    await page.screenshot({ path: test.info().outputPath(`atlas-${width}.png`) })
  })
}
