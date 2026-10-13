# ATLAS ERP — 작업 메모

AI 업무 자동화 교육(핸즈온)에서 쓰는 가상 ERP입니다. 사람이 매출을 조회하고 Excel로 내려받는 과정을, 향후 별도로 만들 **Operations Hub**가 Playwright로 그대로 대신 수행할 예정입니다. 실행 방법, API, 선택자 목록은 `README.md`에 있습니다.

## 배경 문서
- 요구사항과 리서치 원본: `C:\Users\skpan\OneDrive\문서\AX교육 실습데이터\핸즈온 결과 시연\NOVA_시연_패키지\ERP\`
  - `ATLAS_ERP_개발명세서.md` (요구사항), `ATLAS_ERP_리서치.md` (기술 조사, 결정 사항)
- 코드는 OneDrive 동기화 문제 때문에 이곳(`C:\dev\atlas-erp`)에 둡니다. OneDrive 폴더에는 문서, `atlas-erp-src.zip`(`git archive` 백업), 스크린샷만 둡니다. 코드를 바꾸면 zip을 갱신할지 사용자에게 확인합니다.

## 사용자가 확정한 결정 (임의로 바꾸지 말 것)
- 금액 규칙: 취소는 매출액 0, 반품은 별도 `RT-` 거래로 수량·할인·매출액을 **음수**로 기록, 합계는 순매출(전체 합)
- 테스트 계정: `demo / Demo!2026` (교육생), `admin / Admin!2026` (관리자, 데이터 초기화 가능)
- 다운로드 파일명은 한글: `ATLAS_매출실적_{기간}_{조건}_{생성일시}.xlsx` (`filename=`에는 ASCII 대체 이름도 보냄)
- 데이터: 시드 `20260401`, 2026-04-01~09-30, 2,628건. 시연 기준 조건(7~9월·노트북)은 290건, 순매출 1,495,527,000원, 데이터 해시 `a5c1821a6fda4b16`. 시드나 생성 로직을 바꾸면 이 값과 README도 함께 갱신
- 디자인: SAP Fiori List Report 구조를 참고한 독자 브랜드(네이비/블루). SAP 로고와 색상은 쓰지 않음. 1440px 데스크톱 기준

## 자동화 계약 (깨뜨리면 Operations Hub가 망가짐)
- URL 라우트(`/login`, `/sales/performance`, `/sales/downloads`, `/system/activity`)와 쿼리 파라미터 이름은 고정
- `data-testid`, `getByLabel`용 레이블 문구('조회 시작일', '제품군' 등)는 바꾸지 말 것. 추가는 가능
- `results-region[data-state]`: `idle|loading|success|empty|error`. [조회]를 클릭하면 **즉시** `loading`으로 바뀌어야 함(이전 결과를 새 결과로 오인하는 경쟁 조건을 고친 부분)
- 합계 요소의 `data-value`에는 서식 없는 숫자, `export-status[data-state]`에는 다운로드 상태
- 드롭다운과 날짜는 **네이티브** `select`와 `input[type=date]` 유지 (`selectOption`/`fill`로 조작하기 위함)
- 애니메이션과 전환 효과는 전역에서 0으로 둠(`index.css`). 로딩 아이콘 회전(`.allow-spin`)만 예외
- 화면 조회(`/api/sales`)와 Excel 생성(`/api/sales/export`)은 반드시 `backend/app/query.py`의 같은 함수를 사용 → 결과 일치 보장

## 구조와 명령
- `backend/` FastAPI + SQLite(`data/atlas.db`) + openpyxl. 실행은 `backend`에서 `..\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000`. `frontend/dist`가 있으면 화면도 함께 서빙
- `frontend/` React 19 + Vite 8 + Tailwind 4 + TanStack Table **v8**(v9는 API가 달라 의도적으로 v8 고정). TypeScript 7
- `e2e/` Playwright. `npx playwright test`는 서버 자동 기동과 시드 초기화를 함께 수행. 화면을 수정했다면 먼저 `cd frontend && npm run build`
- 스크린샷 점검: `node scripts/capture-screens.mjs http://127.0.0.1:8000 <출력폴더>`
- `scripts/*.ps1`은 Windows PowerShell 5.1 호환을 위해 **UTF-8 BOM** 필수(한글 깨짐 방지)
- SQLite 연결은 `check_same_thread=False`가 필요함(FastAPI가 의존성과 핸들러를 다른 스레드에서 실행)

## 작업 원칙
- 변경 후에는 빌드 → E2E 전체 통과 → 주요 화면 스크린샷 확인까지 마친 뒤 완료로 보고
- 범위 밖 기능(재고·구매 모듈, 권한 체계, LLM 연동, Operations Hub 자체)은 요청이 없으면 추가하지 않음
