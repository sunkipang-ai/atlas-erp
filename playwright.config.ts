import { defineConfig, devices } from '@playwright/test'
import path from 'node:path'

const PORT = Number(process.env.ATLAS_PORT ?? 8000)
const BASE_URL = process.env.ATLAS_BASE_URL ?? `http://127.0.0.1:${PORT}`
const PYTHON = path.join(__dirname, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/test-results',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: 'e2e/playwright-report', open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    // 빌드된 화면(frontend/dist)을 FastAPI가 함께 서빙한다
    command: `"${PYTHON}" -m uvicorn app.main:app --host 127.0.0.1 --port ${PORT}`,
    cwd: path.join(__dirname, 'backend'),
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
