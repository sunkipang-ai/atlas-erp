# E2E 테스트: 화면 빌드 → (서버 자동 기동) → 데이터 초기화 → Playwright 실행
param([switch]$Headed)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
. (Join-Path $PSScriptRoot 'common.ps1')
Push-Location frontend
try { Invoke-AtlasCommand 'Frontend build' 'npm.cmd' @('run','build') } finally { Pop-Location }
if ($Headed) { npx playwright test --headed } else { npx playwright test }
exit $LASTEXITCODE
