# 시연용 실행: 빌드된 화면 + API를 단일 포트(8000)로 서빙 (오프라인 가능)
#   powershell -ExecutionPolicy Bypass -File scripts\start.ps1 [-Build] [-NoBrowser]
param([switch]$Build, [switch]$NoBrowser, [int]$Port = 8000)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

if ($Build -or -not (Test-Path 'frontend\dist\index.html')) {
    Write-Host '화면 빌드 중…' -ForegroundColor Cyan
    Push-Location frontend; npm run build; Pop-Location
}
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
    Write-Host "포트 $Port 가 이미 사용 중입니다. 기존 ATLAS ERP 창을 닫거나 stop.cmd 를 실행하세요." -ForegroundColor Red
    exit 1
}
$url = "http://127.0.0.1:$Port"
Write-Host "ATLAS ERP 실행: $url  (종료: Ctrl+C)" -ForegroundColor Green
if (-not $NoBrowser) {
    Start-Job -ScriptBlock { param($u) Start-Sleep 2; Start-Process "$u/login" } -ArgumentList $url | Out-Null
}
$env:PYTHONIOENCODING = 'utf-8'
Push-Location backend
try { & ..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port $Port }
finally { Pop-Location }
