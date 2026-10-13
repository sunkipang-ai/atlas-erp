# 8000 포트에서 실행 중인 ATLAS ERP 서버 종료
param([ValidateRange(1,65535)][int]$Port = 8000)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$record = Join-Path $Root "backend\data\server-$Port.json"
if (-not (Test-Path -LiteralPath $record)) { Write-Host 'No registered ATLAS process. No process was stopped.'; exit 0 }
$saved = Get-Content -LiteralPath $record -Raw | ConvertFrom-Json
$entry = Join-Path $PSScriptRoot 'server.py'
$server = Get-Process -Id $saved.pid -ErrorAction SilentlyContinue
if (-not $server) { Remove-Item -LiteralPath $record; Write-Host 'ATLAS is already stopped.'; exit 0 }
$info = Get-CimInstance Win32_Process -Filter "ProcessId = $($saved.pid)"
if ($saved.root -ne $Root -or $saved.entry -ne $entry -or $saved.port -ne $Port -or
    $server.StartTime.ToUniversalTime().Ticks.ToString() -ne $saved.started -or
    $server.Path -ne $saved.executable -or
    $info.CommandLine -notmatch [regex]::Escape($entry) -or
    $info.CommandLine -notmatch "--port\s+$Port(\s|$)") {
    throw 'Process identity does not match this ATLAS project. Nothing was stopped.'
}
# A Windows venv launcher may spawn the base Python executable, which then
# spawns reload workers. Follow only this verified tree and known command forms.
$children = @()
$parents = @([int]$saved.pid)
while ($parents.Count -gt 0) {
    $next = @()
    foreach ($parent in $parents) {
        $found = @(Get-CimInstance Win32_Process -Filter "ParentProcessId = $parent" | Where-Object {
            $_.ExecutablePath -and [IO.Path]::GetFileName($_.ExecutablePath) -match '^python(w)?\.exe$' -and (
                ($_.CommandLine -match [regex]::Escape($entry) -and $_.CommandLine -match "--port\s+$Port(\s|$)") -or
                ($_.CommandLine -match "multiprocessing\.spawn.*parent_pid=$parent[,)]") -or
                ($_.CommandLine -match 'multiprocessing\.resource_tracker')
            )
        })
        $children += $found
        $next += @($found | ForEach-Object { [int]$_.ProcessId })
    }
    $parents = $next
}
$saved | Add-Member -NotePropertyName stopRequested -NotePropertyValue $true -Force
$saved | ConvertTo-Json | Set-Content -LiteralPath $record -Encoding UTF8
Stop-Process -Id $server.Id -Force
foreach ($child in $children) {
    $current = Get-CimInstance Win32_Process -Filter "ProcessId = $($child.ProcessId)"
    if ($current -and $current.CreationDate -eq $child.CreationDate -and $current.ParentProcessId -eq $child.ParentProcessId -and $current.ExecutablePath -eq $child.ExecutablePath -and $current.CommandLine -eq $child.CommandLine) { Stop-Process -Id $child.ProcessId -Force -ErrorAction SilentlyContinue }
}
Remove-Item -LiteralPath $record -ErrorAction SilentlyContinue
Write-Host "ATLAS project server stopped (port $Port)." -ForegroundColor Green
