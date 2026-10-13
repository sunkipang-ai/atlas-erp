/**
 * 핵심 시연 시나리오
 * 로그인 → 매출 조회 화면 이동 → 기간·제품군 필터 → 조회 → Excel 다운로드 → 데이터 일치 검증
 */
import { expect, test } from '@playwright/test'
import ExcelJS from 'exceljs'
import { DEMO, readResult, readTableRows, waitForSearch } from './helpers'

const FROM = '2026-07-01'
const TO = '2026-09-30'
const GROUP = '노트북'
const nf = new Intl.NumberFormat('ko-KR')

test('매출 조회 결과와 다운로드한 Excel 데이터가 정확히 일치한다', async ({ page }) => {
  // 1. 로그인
  await page.goto('/login')
  await page.getByLabel('아이디').fill(DEMO.username)
  await page.getByLabel('비밀번호').fill(DEMO.password)
  await page.getByTestId('login-submit').click()

  // 2. 매출 실적 조회 화면 이동 (사이드바 메뉴 사용)
  await page.getByTestId('nav-sales-performance').click()
  await expect(page).toHaveURL(/\/sales\/performance/)
  await expect(page.getByTestId('page-title')).toHaveText('매출 실적 조회')

  // 3. 기간 및 제품군 필터
  await page.getByLabel('조회 시작일').fill(FROM)
  await page.getByLabel('조회 종료일').fill(TO)
  await page.getByLabel('제품군', { exact: true }).selectOption({ label: GROUP })

  // 4. 조회
  const seq = Number(await page.getByTestId('results-region').getAttribute('data-search-seq'))
  await page.getByTestId('filter-search').click()
  await waitForSearch(page, seq)
  const result = await readResult(page)
  expect(result.state).toBe('success')
  expect(result.count).toBeGreaterThan(150)
  await expect(page).toHaveURL(new RegExp(`from=${FROM}&to=${TO}&productGroup=NB`))

  // 화면 결과가 조건을 만족하는지 확인
  const screenRows = await readTableRows(page)
  expect(screenRows.length).toBe(Math.min(50, result.count))
  for (const r of screenRows) {
    expect(r[1] >= FROM && r[1] <= TO, `거래일 ${r[1]}`).toBe(true)
    expect(r[5]).toBe(GROUP)
  }

  // 5. Excel 다운로드 (클릭 전에 download 이벤트 대기를 건다)
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('export-excel').click()
  const download = await downloadPromise
  await expect(page.getByTestId('export-status')).toHaveAttribute('data-state', 'done')

  const filename = download.suggestedFilename()
  expect(filename).toMatch(/^ATLAS_매출실적_20260701-20260930_노트북_\d{8}-\d{6}\.xlsx$/)
  await expect(page.getByTestId('export-status')).toHaveAttribute('data-filename', filename)
  const file = test.info().outputPath(filename)
  await download.saveAs(file)

  // 6. 데이터 일치 검증
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(file)
  const ws = wb.getWorksheet('매출실적')!
  const header = (ws.getRow(1).values as ExcelJS.CellValue[]).slice(1)
  expect(header).toEqual([
    '거래번호', '거래일', '사업부', '지점', '제품 모델', '제품군',
    '거래수량', '판매단가', '할인금액', '최종 매출액', '거래 상태',
  ])

  const excelRows: (string | number)[][] = []
  ws.eachRow((row, i) => {
    if (i === 1) return
    const v = (row.values as ExcelJS.CellValue[]).slice(1)
    const d = v[1] as Date
    expect(d).toBeInstanceOf(Date) // 거래일은 문자열이 아닌 날짜 셀
    excelRows.push([
      v[0] as string, d.toISOString().slice(0, 10), v[2] as string, v[3] as string, v[4] as string,
      v[5] as string, v[6] as number, v[7] as number, v[8] as number, v[9] as number, v[10] as string,
    ])
  })

  // 건수·합계 일치
  expect(excelRows.length).toBe(result.count)
  expect(excelRows.reduce((s, r) => s + (r[9] as number), 0)).toBe(result.net)
  const qtyExcludingCancelled = excelRows.filter((r) => r[10] !== '취소').reduce((s, r) => s + (r[6] as number), 0)
  expect(qtyExcludingCancelled).toBe(result.qty)

  // 모든 행이 조회 조건을 만족
  for (const r of excelRows) {
    expect(r[1] >= FROM && r[1] <= TO).toBe(true)
    expect(r[5]).toBe(GROUP)
  }
  // 거래번호 중복 없음
  expect(new Set(excelRows.map((r) => r[0])).size).toBe(excelRows.length)

  // 화면 첫 페이지와 Excel 앞부분이 순서·값까지 동일
  const excelAsScreen = excelRows.slice(0, screenRows.length).map((r) => [
    r[0], r[1], r[2], r[3], r[4], r[5], nf.format(r[6] as number), nf.format(r[7] as number),
    nf.format(r[8] as number), nf.format(r[9] as number), r[10],
  ])
  expect(excelAsScreen).toEqual(screenRows)

  // 셀 서식
  expect(ws.getCell('B2').numFmt).toBe('yyyy-mm-dd')
  expect(ws.getCell('J2').numFmt).toContain('#,##0')

  // 조회조건 시트
  const info = wb.getWorksheet('조회조건')!
  const infoMap = new Map<string, unknown>()
  info.eachRow((row) => infoMap.set(String(row.getCell(1).value), row.getCell(2).value))
  expect(infoMap.get('조회 기간')).toBe(`${FROM} ~ ${TO}`)
  expect(infoMap.get('제품군')).toBe(GROUP)
  expect(infoMap.get('결과 건수')).toBe(result.count)
  expect(infoMap.get('순매출 합계')).toBe(result.net)
  expect(infoMap.get('조회 ID')).toBe(result.queryId)

  // 7. 다운로드 이력·실행 이력 기록 확인
  await page.getByTestId('nav-downloads').click()
  const latest = page.getByTestId('download-row').first()
  await expect(latest.getByTestId('download-filename')).toHaveText(filename)

  await page.getByTestId('nav-activity').click()
  await expect(page.getByTestId('activity-region')).toHaveAttribute('data-state', 'success')
  const actions = await page.getByTestId('activity-row').evaluateAll((rows) =>
    rows.slice(0, 3).map((r) => r.getAttribute('data-action')),
  )
  expect(actions.slice(0, 2)).toEqual(['EXPORT', 'SEARCH'])
})
