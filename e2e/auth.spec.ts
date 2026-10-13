import { expect, test } from '@playwright/test'
import { DEMO, login } from './helpers'

test('잘못된 비밀번호는 로그인 오류를 표시한다', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('아이디').fill(DEMO.username)
  await page.getByLabel('비밀번호').fill('wrong-password')
  await page.getByTestId('login-submit').click()
  await expect(page.getByTestId('login-error')).toHaveText('아이디 또는 비밀번호가 올바르지 않습니다.')
  await expect(page).toHaveURL(/\/login/)
})

test('로그인하지 않으면 로그인 화면으로 이동하고, 로그인 후 원래 화면으로 돌아온다', async ({ page }) => {
  await page.goto('/sales/downloads')
  await expect(page).toHaveURL(/\/login\?next=%2Fsales%2Fdownloads/)
  await page.getByLabel('아이디').fill(DEMO.username)
  await page.getByLabel('비밀번호').fill(DEMO.password)
  await page.getByTestId('login-submit').click()
  await expect(page).toHaveURL(/\/sales\/downloads$/)
})

test('새로고침 후에도 로그인과 조회 조건이 유지되고, 로그아웃할 수 있다', async ({ page }) => {
  await login(page)
  await page.goto('/sales/performance?from=2026-08-01&to=2026-08-31&productGroup=AC')
  const region = page.getByTestId('results-region')
  await expect(region).toHaveAttribute('data-state', 'success')
  const queryId = await region.getAttribute('data-query-id')

  await page.reload()
  await expect(page.getByTestId('user-name')).toHaveText('데모 사용자')
  await expect(region).toHaveAttribute('data-state', 'success')
  await expect(region).toHaveAttribute('data-query-id', queryId!)
  await expect(page.getByLabel('제품군', { exact: true })).toHaveValue('AC')
  await expect(page.getByLabel('조회 시작일')).toHaveValue('2026-08-01')

  await page.getByTestId('user-menu').click()
  await page.getByTestId('logout').click()
  await expect(page).toHaveURL(/\/login/)
  await page.goto('/sales/performance')
  await expect(page).toHaveURL(/\/login/)
})
