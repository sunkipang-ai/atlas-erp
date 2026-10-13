# 시연용 실행: 빌드된 화면 + API를 단일 포트(8000)로 서빙 (오프라인 가능)
#   powershell -ExecutionPolicy Bypass -File scripts\start.ps1 [-Build] [-NoBrowser]
param([switch]$Build, [switch]$NoBrowser, [switch]$Reload, [ValidateRange(1,65535)][int]$Port = 8000)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
. (Join-Path $PSScriptRoot 'common.ps1')

if ($Build -or -not (Test-Path 'frontend\dist\index.html')) {
    Write-Host '화면 빌드 중…' -ForegroundColor Cyan
    Push-Location frontend
    try { Invoke-AtlasCommand 'Frontend build' 'npm.cmd' @('run','build') } finally { Pop-Location }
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
$python = Join-Path $Root '.venv\Scripts\python.exe'
$entry = Join-Path $PSScriptRoot 'server.py'
$runtime = Join-Path $Root 'backend\data'
New-Item -ItemType Directory -Force -Path $runtime | Out-Null
$record = Join-Path $runtime "server-$Port.json"
$stdout = Join-Path $runtime "server-$Port.stdout.log"
$stderr = Join-Path $runtime "server-$Port.stderr.log"
$serverArgs = @("`"$entry`"", '--port', "$Port")
if ($Reload) { $serverArgs += '--reload' }
$server = Start-Process -FilePath $python -ArgumentList $serverArgs -WorkingDirectory (Join-Path $Root 'backend') -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
$null = $server.Handle
try {
    @{ pid = $server.Id; started = $server.StartTime.ToUniversalTime().Ticks.ToString(); executable = $server.Path; entry = $entry; root = $Root; port = $Port } | ConvertTo-Json | Set-Content -LiteralPath $record -Encoding UTF8
    Write-Host "Server logs: $stderr" -ForegroundColor Cyan
    $server.WaitForExit()
    $stopped = -not (Test-Path -LiteralPath $record)
    if (-not $stopped) { $stopped = (Get-Content -LiteralPath $record -Raw | ConvertFrom-Json).stopRequested -eq $true }
    if ($server.ExitCode -ne 0 -and -not $stopped) { Get-Content -LiteralPath $stderr; throw "ATLAS server failed (exit $($server.ExitCode))." }
} finally {
    if (-not $server.HasExited) { & (Join-Path $PSScriptRoot 'stop.ps1') -Port $Port }
    if (Test-Path -LiteralPath $record) { Remove-Item -LiteralPath $record }
}
