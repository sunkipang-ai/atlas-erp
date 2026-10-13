# 시연 직전 초기화: 매출 데이터 재생성 + 다운로드·실행 이력·로그인 세션 삭제
# 서버가 실행 중이어도 동작한다. (브라우저는 다시 로그인 필요)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'common.ps1')
$env:PYTHONIOENCODING = 'utf-8'
Push-Location (Join-Path $Root 'backend')
try { Invoke-AtlasCommand 'Demo reset' '..\.venv\Scripts\python.exe' @('-m','app.seed','--reset') } finally { Pop-Location }
Write-Host '초기화 완료' -ForegroundColor Green
