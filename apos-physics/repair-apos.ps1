$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

$siteUrl = "http://127.0.0.1:5173"
$taskName = "APOS_Physics_Local_Server"
$runner = Join-Path $PSScriptRoot "server-runner.ps1"

Write-Host "正在检查格物 APOS 本地服务..." -ForegroundColor Cyan

$task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($task) {
  Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 500
}

$listeners = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue
foreach ($listener in $listeners) {
  $processId = $listener.OwningProcess
  $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
  $isAposServer = $processInfo -and
    $processInfo.Name -match "^node(\.exe)?$" -and
    $processInfo.CommandLine -match "server\.mjs"

  if ($isAposServer) {
    Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
  } else {
    Write-Host "端口 5173 被其他程序占用，未自动关闭它。" -ForegroundColor Red
    Write-Host "占用程序：$($processInfo.Name) (PID $processId)" -ForegroundColor Yellow
    Read-Host "按 Enter 退出"
    exit 1
  }
}

if ($task) {
  Start-ScheduledTask -TaskName $taskName
} else {
  Start-Process -FilePath "powershell.exe" `
    -ArgumentList "-NoProfile", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-File", $runner `
    -WorkingDirectory $PSScriptRoot `
    -WindowStyle Hidden
}

$ready = $false
for ($attempt = 0; $attempt -lt 30; $attempt++) {
  Start-Sleep -Milliseconds 500
  try {
    $health = Invoke-RestMethod -Uri "$siteUrl/api/health" -TimeoutSec 1
    if ($health.ok) {
      $ready = $true
      break
    }
  } catch {
    # Keep waiting while the watchdog starts Node.
  }
}

if ($ready) {
  Write-Host "修复成功，正在打开网页。" -ForegroundColor Green
  Start-Process $siteUrl
  Start-Sleep -Seconds 2
  exit 0
}

Write-Host "自动修复失败。请把下面两个日志文件发给技术人员：" -ForegroundColor Red
Write-Host (Join-Path $PSScriptRoot "logs\server.log")
Write-Host (Join-Path $PSScriptRoot "logs\server-error.log")
Read-Host "按 Enter 退出"
exit 1
