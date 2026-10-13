# E2E 테스트: 화면 빌드 → (서버 자동 기동) → 데이터 초기화 → Playwright 실행
param([switch]$Headed)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
Push-Location frontend; npm run build; Pop-Location
if ($Headed) { npx playwright test --headed } else { npx playwright test }
exit $LASTEXITCODE
