# ATLAS ERP — 업무 자동화 교육용 가상 ERP

AI 핸즈온 교육에서 쓰는 **가상의 사내 ERP**입니다. 사람이 직접 로그인해 매출 실적을 조회하고 Excel로 내려받을 수 있습니다. 같은 과정을 Playwright 같은 자동화 도구가 그대로 대신 수행할 수 있도록 설계했습니다.

> 회사명(아틀라스 테크), 제품, 거래 데이터는 모두 가상입니다. 실제 기업이나 시스템과 관련이 없습니다.

---

## 1. 빠른 시작

| 단계 | 실행 | 설명 |
|---|---|---|
| 최초 1회 | `setup.cmd` | Python 가상환경, npm 의존성, Playwright 브라우저 설치 → 화면 빌드 → 데이터 생성 (**인터넷 필요**) |
| 시연 실행 | `start.cmd` | http://127.0.0.1:8000 에서 실행하고 브라우저를 엽니다. 종료는 창에서 `Ctrl+C` 또는 `stop.cmd` |
| 시연 직전 초기화 | `reset.cmd` | 매출 데이터 재생성, 다운로드·실행 이력과 로그인 세션 삭제 (서버 실행 중에도 가능) |
| 자동화 테스트 | `test.cmd` | 화면 빌드 → 서버 자동 기동 → 데이터 초기화 → Playwright E2E 실행 |
| 개발 모드 | `dev.cmd` | 백엔드 8000(자동 재시작) + Vite 5173(화면 즉시 반영) |

`.cmd` 파일은 탐색기에서 더블클릭하거나 터미널에서 실행하면 됩니다. 내부적으로 `scripts\*.ps1`을 호출합니다.

**필요 환경:** Windows 10/11, Python 3.12 이상(검증 버전 3.14), Node.js 20 이상(검증 버전 24)

### 오프라인 실행
`setup.cmd`를 한 번 실행한 뒤에는 **인터넷 없이** 실행할 수 있습니다. 폰트(Pretendard)와 아이콘을 포함한 모든 자원이 로컬 빌드에 들어 있고, 외부 CDN을 쓰지 않습니다. 다른 PC로 옮길 때는 폴더 전체(`.venv`, `node_modules` 포함)를 복사하거나 그 PC에서 `setup.cmd`를 다시 실행하세요.

---

## 2. 테스트 계정

| 구분 | 아이디 | 비밀번호 | 권한 |
|---|---|---|---|
| 교육생 | `demo` | `Demo!2026` | 매출 조회, Excel 다운로드, 이력 조회 |
| 관리자 | `admin` | `Admin!2026` | 위 권한 + 실행 이력 화면의 **데모 데이터 초기화** |

로그인 화면의 "교육용 테스트 계정" 표에서 [입력]을 누르면 계정 정보가 자동으로 채워집니다.

---

## 3. 화면과 URL

| URL | 화면 | 주요 기능 |
|---|---|---|
| `/login` | 로그인 | 로그인 실패 메시지, 로그인 후 `?next=` 경로로 복귀 |
| `/sales/performance` | **매출 실적 조회** | 기간·사업부·지점·제품군·거래 상태 검색, 합계 KPI, 정렬, 페이지 이동, Excel 다운로드 |
| `/sales/downloads` | 다운로드 이력 | 생성한 파일 목록, 재다운로드, "조건으로 다시 조회" |
| `/system/activity` | 실행 이력 | 로그인, 조회, 다운로드 기록. 관리자는 데이터 초기화 가능 |

조회 조건은 URL에 그대로 반영됩니다. 새로고침하거나 URL로 바로 접속해도 같은 결과가 다시 표시됩니다.

```
/sales/performance?from=2026-07-01&to=2026-09-30&productGroup=NB&sort=-netAmount&page=2
```

| 파라미터 | 값 |
|---|---|
| `division` | `IT` IT기기 · `HA` 생활가전 · `IS` 산업솔루션 |
| `branch` | `SEL` 서울본점 · `GNM` 강남 · `PGY` 판교 · `ICN` 인천 · `DJN` 대전 · `DGU` 대구 · `BSN` 부산 · `GWJ` 광주 · `JJU` 제주 |
| `productGroup` | `NB` 노트북 · `MN` 모니터 · `PR` 주변기기 · `AC` 공기조화 · `AP` 청정·위생 · `KS` 키오스크 · `PS` POS단말 |
| `status` | `NORMAL` 정상 · `CANCELLED` 취소 · `RETURNED` 반품 |
| `sort` | `txId` `txDate` `division` `branch` `model` `productGroup` `qty` `unitPrice` `discount` `netAmount` `status` (앞에 `-`를 붙이면 내림차순) |

---

## 4. 업무 규칙과 가상 데이터

- **기간:** 2026-04-01 ~ 2026-09-30 (6개월), **약 2,600건**. 정상 약 93%, 취소 약 5%, 반품 약 2%
- **구성:** 3개 사업부, 7개 제품군, 18개 모델, 9개 지점
- **금액 규칙:**
  - 최종 매출액 = 수량 × 단가 − 할인
  - **취소** 거래의 매출액은 0
  - **반품**은 별도 거래(`RT-` 번호)로 수량·할인·매출액을 **음수**로 기록
  - 순매출 합계 = 모든 거래 매출액의 합
- **현실적인 패턴:**
  - 공기조화는 6~8월, 청정기는 4~5월, 노트북은 8~9월에 판매가 많음
  - 키오스크·POS는 분기 말(6월·9월)에 몰림
  - 일요일은 휴무
  - 7/1에 일부 모델 가격 인하
  - 수량이 많을수록 할인율이 높음
- **재현성:** 고정 시드(`20260401`)를 사용해 항상 같은 데이터가 생성됩니다. 초기화할 때 출력되는 **데이터 해시**(`a5c1821a6fda4b16`)로 같은 데이터인지 확인할 수 있습니다.
- **시연 기준 조건:** `2026-07-01 ~ 2026-09-30 · 제품군 노트북` → **290건, 순매출 1,495,527,000원**

### Excel 파일
- **파일명:** `ATLAS_매출실적_{시작일}-{종료일}_{선택한 조건}_{생성일시}.xlsx` (예: `ATLAS_매출실적_20260701-20260930_노트북_20261013-105838.xlsx`)
- **시트 `매출실적`:** 화면 테이블과 같은 11개 컬럼, 같은 정렬 순서로 **전체 결과**를 담습니다. 거래일은 날짜 셀(`yyyy-mm-dd`), 금액·수량은 숫자 셀(`#,##0`, 음수는 빨간색)이고, 첫 행 고정과 자동 필터가 적용됩니다.
- **시트 `조회조건`:** 조회 조건, 결과 건수, 합계, 조회 ID, 생성 일시, 생성자
- 생성된 파일은 `backend\exports\`에 보관되고 다운로드 이력에 기록됩니다.

화면 조회 API와 Excel 생성 API는 **같은 조회 함수**(`backend/app/query.py`)를 사용합니다. 같은 조회 조건·정렬·데이터 버전에서는 화면 결과와 파일 내용이 일치합니다. 조회와 다운로드 사이에 데이터가 변경되는 상황의 스냅샷 보장은 아래 개선 제안을 참고하세요.

---

## 5. 자동화(Playwright) 연동 가이드

### 안정적인 선택자
모든 입력 컨트롤에는 레이블이 연결되어 있어 `getByLabel()`로 찾을 수 있습니다. 주요 요소에는 `data-testid`가 붙어 있습니다.

| 대상 | 선택자 |
|---|---|
| 로그인 | `getByLabel('아이디')`, `getByLabel('비밀번호')`, `login-submit`, `login-error` |
| 조회 기간 | `getByLabel('조회 시작일')`, `getByLabel('조회 종료일')` — 네이티브 `input[type=date]`. `fill('2026-07-01')` 또는 키보드 입력 |
| 드롭다운 | `getByLabel('사업부' \| '지점' \| '제품군' \| '거래 상태', { exact: true })` — 네이티브 `select`. `selectOption({ label: '노트북' })` |
| 버튼 | `filter-search`(조회), `filter-reset`(초기화), `export-excel`(Excel 다운로드) |
| 결과 영역 | `results-region` — `data-state`, `data-search-seq`, `data-query-id` |
| 합계 | `results-count`, `results-total-net`, `results-total-qty`, `results-total-gross` … `data-value` 속성에 **서식 없는 숫자** |
| 테이블 | `sales-table`, `sales-row`(`data-tx-id`, `data-status`), 정렬 헤더 `sort-{컬럼}`(+`aria-sort`) |
| 페이지 | `pagination-next/prev/first/last`, `pagination-page-size`, `pagination-info` |
| 다운로드 상태 | `export-status` — `data-state`(`idle\|pending\|done\|error`), `data-filename`, `data-export-id` |
| 메뉴 | `nav-sales-performance`, `nav-downloads`, `nav-activity`, `user-menu`, `logout` |

### 완료 상태 판단
- **조회 완료:** `results-region`의 `data-state`가 `success` 또는 `empty`이고, `data-search-seq`가 클릭 전보다 커진 상태. [조회]를 누르는 즉시 상태가 `loading`으로 바뀌므로 이전 결과를 새 결과로 착각할 일이 없습니다.
- **다운로드 완료:** Playwright `download` 이벤트가 발생하고, `export-status[data-state=done]`가 표시된 상태
- 애니메이션과 전환 효과는 꺼져 있습니다. 로딩 아이콘 회전만 예외입니다.

### 예시 (핵심 시나리오)
```ts
await page.goto('http://127.0.0.1:8000/login')
await page.getByLabel('아이디').fill('demo')
await page.getByLabel('비밀번호').fill('Demo!2026')
await page.getByTestId('login-submit').click()

await page.getByLabel('조회 시작일').fill('2026-07-01')
await page.getByLabel('조회 종료일').fill('2026-09-30')
await page.getByLabel('제품군', { exact: true }).selectOption({ label: '노트북' })
await page.getByTestId('filter-search').click()
await expect(page.getByTestId('results-region')).toHaveAttribute('data-state', 'success')

const downloadPromise = page.waitForEvent('download')   // 클릭 '전에' 대기를 건다
await page.getByTestId('export-excel').click()
const download = await downloadPromise
await download.saveAs(`./downloads/${download.suggestedFilename()}`)
```

### E2E 테스트 (`e2e/`)
| 파일 | 검증 내용 |
|---|---|
| `sales-export.spec.ts` | **로그인 → 메뉴 이동 → 기간·제품군 필터 → 조회 → Excel 다운로드 → 데이터 일치 검증.** 건수, 순매출·수량 합계, 조건 충족, 거래번호 중복, 첫 페이지 50행의 순서와 값, 셀 서식, 조회조건 시트, 다운로드·실행 이력 기록 |
| `sales-filters.spec.ts` | 필터별 합계 정합성(상태별·사업부별 합 = 전체), 빈 결과, 기간 오류, 키보드 날짜 입력, 정렬·페이지, 다운로드 실패 후 재시도 |
| `auth.spec.ts` | 로그인 실패, 미인증 리다이렉트와 복귀, 새로고침 후 세션·조건 유지, 로그아웃 |

```
test.cmd                    # 전체 실행 (헤드리스)
test.cmd -Headed            # 브라우저 화면을 띄워서 실행
npm run report              # HTML 리포트 열기
node scripts/capture-screens.mjs http://127.0.0.1:8000 screenshots   # 주요 화면 스크린샷
```

---

## 6. API 요약

| 메서드 | 경로 | 설명 |
|---|---|---|
| POST | `/api/auth/login` · `/api/auth/logout` | 로그인(HttpOnly 세션 쿠키 `atlas_session`, 8시간) · 로그아웃 |
| GET | `/api/auth/me` | 현재 사용자 |
| GET | `/api/meta/filters` | 사업부·지점·제품군·상태 코드, 데이터 기간 |
| GET | `/api/sales?from&to&division&branch&productGroup&status&sort&page&pageSize` | 조회 결과, 합계, 조회 ID |
| GET | `/api/sales/export?(같은 조건)` | XLSX 파일 (`Content-Disposition`에 UTF-8 한글 파일명) |
| GET | `/api/exports` · `/api/exports/{id}/file` | 다운로드 이력 · 재다운로드 |
| GET | `/api/activity` | 실행 이력 |
| POST | `/api/admin/reset` | 데이터 초기화 (관리자) |

API 문서: http://127.0.0.1:8000/docs

---

## 7. 프로젝트 구조

```
atlas-erp/
├─ backend/                 FastAPI + SQLite + openpyxl
│  ├─ app/main.py           API, 화면 정적 파일 서빙
│  ├─ app/query.py          조회 조건 검증과 SQL (화면 조회·Excel 생성이 공유)
│  ├─ app/export.py         XLSX 생성
│  ├─ app/seed.py           가상 데이터 생성 (python -m app.seed --reset)
│  ├─ app/catalog.py        사업부·제품·지점 마스터
│  ├─ data/atlas.db         (생성됨) SQLite DB
│  └─ exports/              (생성됨) 다운로드 파일 보관
├─ frontend/                React 19 + TypeScript + Vite + Tailwind CSS 4 + TanStack Table 8
│  └─ src/pages, features/sales, components
├─ e2e/                     Playwright 테스트
├─ scripts/                 setup·start·dev·reset·stop·test (PowerShell)
└─ *.cmd                    더블클릭 실행용
```

UI 컴포넌트는 shadcn/ui와 같은 방식(Tailwind + 소스 코드 직접 소유)으로 작성했습니다. 드롭다운과 날짜 선택은 자동화 안정성을 위해 브라우저 네이티브 컨트롤을 사용합니다.

---

## 8. 문제 해결

### 안정화 및 Operations Hub 연동 계약

- 입력 중인 필터, URL의 요청 조건, 마지막 완료 응답 조건을 구분합니다. 필터 변경·조회 중·조회 실패·빈 결과에서는 Excel 다운로드가 비활성화됩니다. 다운로드는 마지막 완료 응답 조건과 정렬을 사용합니다.
- 조회 시작 시 이전 합계·거래 목록·조회 ID를 지웁니다. 늦게 도착한 이전 응답은 요청 순번으로 무시하고, 진행 중 중복 조회·다운로드도 막습니다.
- Hub는 조회 전 `data-search-seq`를 기록하고, 값 증가와 `data-state=success`를 함께 확인한 뒤 다운로드해야 합니다. 파일 저장 완료는 Playwright `download` 이벤트와 `saveAs()`까지 확인하세요.
- 1280px에서는 필터 및 합계가 두 줄로 배치됩니다. 1440px에서는 기존 ERP 배치를 유지합니다.
- 로그아웃 응답 실패 시 세션을 재확인합니다. 세션이 유효하거나 확인 불가능하면 오류를 표시하고 재시도할 수 있습니다. 서버에서 이미 만료된 것으로 확인되면 로그인 화면으로 이동합니다.
- 설치·빌드·데이터 생성 단계는 외부 명령 실패 시 중단됩니다. 서버 로그는 `backend/data/server-{포트}.stdout.log`, `.stderr.log`에 저장됩니다.
- `start.cmd` 및 `dev.cmd`로 시작한 서버는 PID·시작 시각·프로젝트 실행 경로를 기록합니다. `stop.cmd`는 이 정보가 일치하는 서버만 종료합니다. 수동으로 실행한 기존 서버나 다른 프로젝트 서버는 등록 정보가 없으면 종료하지 않습니다. 수동 실행 서버는 해당 창에서 종료하세요.

### 조회 스냅샷: 현재 한계와 개선 제안

현재 `queryId`는 조회 조건과 정렬의 해시이며 실행 ID나 데이터 버전이 아닙니다. 이번 안정화는 프론트엔드의 완료 응답 조건과 다운로드 조건을 연결하며, 대규모 백엔드 스냅샷 구조는 변경하지 않았습니다. 고정된 교육 데이터에서는 기존 화면·Excel 일치 검증을 유지합니다.

향후 데이터 갱신을 도입할 때는 기존 `queryId`를 유지하면서 `runId`(조회 실행), `datasetVersion`(데이터 버전)을 별도로 추가하는 방식을 권장합니다. 내보내기는 같은 버전의 읽기 트랜잭션에서 행과 합계를 생성하고, 버전이 바뀌면 재조회를 요청하도록 합니다. Hub는 이 값과 파일 행수·합계를 대조할 수 있습니다. 현재는 관리자 초기화나 외부 DB 수정이 조회와 다운로드 사이에 발생하면 같은 조건이라도 데이터 일치를 보장하지 않습니다.

| 증상 | 해결 |
|---|---|
| `포트 8000이 이미 사용 중` | `stop.cmd` 실행 후 다시 `start.cmd` |
| 화면이 예전 모습 그대로 | `start.cmd -Build`로 화면을 다시 빌드 |
| `.ps1` 실행이 차단됨 | `.cmd` 파일로 실행 (실행 정책을 우회하도록 되어 있음) |
| 로그인 후 바로 로그인 화면으로 돌아감 | `reset.cmd`로 세션이 삭제된 경우입니다. 다시 로그인하세요. |
| 다운로드 파일 위치 | 브라우저 기본 다운로드 폴더. 서버 보관본은 `backend\exports\` |
