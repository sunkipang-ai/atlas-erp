# 개발 모드: 백엔드(8000, 자동 재시작) + Vite 개발 서버(5173, /api 프록시)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $Root 'backend'
$python = Join-Path $Root '.venv\Scripts\python.exe'
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$backend'; & '$python' -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload" | Out-Null
Write-Host '백엔드: http://127.0.0.1:8000 (새 창)  /  화면: http://localhost:5173' -ForegroundColor Green
Set-Location (Join-Path $Root 'frontend')
npm run dev
