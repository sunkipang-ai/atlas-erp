import { expect, test } from '@playwright/test'
import { login, search } from './helpers'

test('진행 중 폼 중복 제출과 다운로드 중복 클릭을 방어한다', async ({ page }) => {
  await login(page)
  await search(page, {})
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  let searches = 0
  await page.route('**/api/sales?**', async (route) => { searches++; await gate; await route.continue() })
  await page.getByTestId('filter-form').evaluate((form) => { (form as HTMLFormElement).requestSubmit(); (form as HTMLFormElement).requestSubmit() })
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'loading')
  await page.getByTestId('filter-form').evaluate((form) => { (form as HTMLFormElement).requestSubmit(); (form as HTMLFormElement).requestSubmit() })
  release()
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'success')
  expect(searches).toBe(1)
  await page.unroute('**/api/sales?**')
  let releaseExport!: () => void
  const exportGate = new Promise<void>((resolve) => { releaseExport = resolve })
  let exports = 0
  await page.route('**/api/sales/export?**', async (route) => { exports++; await exportGate; await route.continue() })
  await page.getByTestId('export-excel').click()
  await expect(page.getByTestId('export-status')).toHaveAttribute('data-state', 'pending')
  await page.getByTestId('export-excel').evaluate((button) => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click() })
  const download = page.waitForEvent('download')
  releaseExport()
  await download
  await expect(page.getByTestId('export-status')).toHaveAttribute('data-state', 'done')
  expect(exports).toBe(1)
})

test('조건 없는 URL로 이동한 후 도착한 이전 응답은 무시한다', async ({ page }) => {
  await login(page)
  await search(page, { productGroup: '노트북' })
  let release!: () => void, captured!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const ready = new Promise<void>((resolve) => { captured = resolve })
  await page.route('**/api/sales?**', async (route) => {
    const response = await route.fetch(); captured(); await gate; await route.fulfill({ response })
  })
  await page.getByTestId('filter-search').click()
  await ready
  await page.evaluate(() => { history.pushState({}, '', '/sales/performance'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'idle')
  const response = page.waitForResponse((r) => r.url().includes('/api/sales?'))
  release(); await response
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'idle')
  await expect(page.getByTestId('export-excel')).toBeDisabled()
})
