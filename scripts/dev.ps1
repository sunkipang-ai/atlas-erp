# 개발 모드: 백엔드(8000, 자동 재시작) + Vite 개발 서버(5173, /api 프록시)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'common.ps1')
$start = Join-Path $PSScriptRoot 'start.ps1'
Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$start`"", '-NoBrowser', '-Reload' | Out-Null
Write-Host '백엔드: http://127.0.0.1:8000 / 화면: http://localhost:5173' -ForegroundColor Green
Set-Location (Join-Path $Root 'frontend')
Invoke-AtlasCommand 'Frontend development server' 'npm.cmd' @('run','dev')
