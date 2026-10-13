// 주요 화면 스크린샷 캡처 (디자인 점검용)
//   node scripts/capture-screens.mjs [baseUrl] [outDir]
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const base = process.argv[2] ?? 'http://127.0.0.1:8000'
const out = process.argv[3] ?? 'screenshots'
mkdirSync(out, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'ko-KR' })
const shot = (name, full = false) => page.screenshot({ path: `${out}/${name}.png`, fullPage: full })

await page.goto(`${base}/login`)
await shot('01-login')
await page.getByLabel('아이디').fill('demo')
await page.getByLabel('비밀번호').fill('wrong')
await page.getByTestId('login-submit').click()
await page.getByTestId('login-error').waitFor()
await shot('02-login-error')

await page.getByLabel('비밀번호').fill('Demo!2026')
await page.getByTestId('login-submit').click()
await page.getByTestId('results-region').waitFor()
await shot('03-sales-idle')

await page.getByLabel('조회 시작일').fill('2026-07-01')
await page.getByLabel('조회 종료일').fill('2026-09-30')
await page.getByLabel('제품군').selectOption({ label: '노트북' })
await page.getByTestId('filter-search').click()
await page.locator('[data-testid=results-region][data-state=success]').waitFor()
await shot('04-sales-results')
await shot('05-sales-results-full', true)

await page.getByLabel('지점').selectOption({ label: '제주지점' })
await page.getByLabel('거래 상태').selectOption({ label: '반품' })
await shot('06-sales-dirty')
await page.getByTestId('filter-search').click()
await page.locator('[data-testid=results-region][data-state=empty],[data-testid=results-region][data-state=success]').waitFor()
await shot('07-sales-empty-or-small')

await page.getByLabel('지점').selectOption('')
await page.getByLabel('거래 상태').selectOption('')
await page.getByTestId('filter-search').click()
await page.locator('[data-testid=results-region][data-state=success]').waitFor()
const dl = page.waitForEvent('download')
await page.getByTestId('export-excel').click()
await dl
await page.locator('[data-testid=export-status][data-state=done]').waitFor()
await shot('08-sales-exported')

await page.getByTestId('nav-downloads').click()
await page.locator('[data-testid=downloads-region][data-state=success]').waitFor()
await shot('09-downloads')

await page.getByTestId('nav-activity').click()
await page.locator('[data-testid=activity-region][data-state=success]').waitFor()
await shot('10-activity')

await browser.close()
console.log(`saved to ${out}/`)
