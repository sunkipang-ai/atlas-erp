# 8000 포트에서 실행 중인 ATLAS ERP 서버 종료
param([int]$Port = 8000)
Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -Confirm:$false }
Write-Host "포트 $Port 서버를 종료했습니다." -ForegroundColor Green
