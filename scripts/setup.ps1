# ATLAS ERP 최초 설치 (인터넷 연결 필요, 1회)
#   powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
. (Join-Path $PSScriptRoot 'common.ps1')

Write-Host '[1/5] Python 가상환경 생성' -ForegroundColor Cyan
if (-not (Test-Path '.venv\Scripts\python.exe')) {
    if (Get-Command py -ErrorAction SilentlyContinue) { Invoke-AtlasCommand 'Python environment' 'py' @('-3','-m','venv','.venv') } else { Invoke-AtlasCommand 'Python environment' 'python' @('-m','venv','.venv') }
}
Invoke-AtlasCommand 'pip upgrade' '.\.venv\Scripts\python.exe' @('-m','pip','install','--upgrade','pip','-q')
Invoke-AtlasCommand 'Backend dependencies' '.\.venv\Scripts\python.exe' @('-m','pip','install','-r','backend\requirements.txt','-q')

Write-Host '[2/5] 프론트엔드 의존성 설치' -ForegroundColor Cyan
Push-Location frontend
try { Invoke-AtlasCommand 'Frontend dependencies' 'npm.cmd' @('ci') } finally { Pop-Location }

Write-Host '[3/5] 테스트 도구(Playwright) 설치' -ForegroundColor Cyan
Invoke-AtlasCommand 'Test dependencies' 'npm.cmd' @('ci')
Invoke-AtlasCommand 'Playwright browser' 'npx.cmd' @('playwright','install','chromium')

Write-Host '[4/5] 화면 빌드' -ForegroundColor Cyan
Push-Location frontend
try { Invoke-AtlasCommand 'Frontend build' 'npm.cmd' @('run','build') } finally { Pop-Location }

Write-Host '[5/5] 가상 데이터 생성' -ForegroundColor Cyan
$env:PYTHONIOENCODING = 'utf-8'
Push-Location backend
try { Invoke-AtlasCommand 'Demo data' '..\.venv\Scripts\python.exe' @('-m','app.seed','--reset') } finally { Pop-Location }

Write-Host "`n설치 완료. 이제 start.cmd 를 실행하세요. (http://127.0.0.1:8000)" -ForegroundColor Green
