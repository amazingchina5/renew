$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

$siteUrl = "http://127.0.0.1:5173"
$taskName = "APOS_Physics_Local_Server"

try {
  $health = Invoke-RestMethod -Uri "$siteUrl/api/health" -TimeoutSec 1
  if ($health.ok) {
    Start-Process $siteUrl
    exit 0
  }
} catch {
  # The service is not running yet.
}

$task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($task) {
  Start-ScheduledTask -TaskName $taskName
} else {
  $runner = Join-Path $PSScriptRoot "server-runner.ps1"
  Start-Process -FilePath "powershell.exe" `
    -ArgumentList "-NoProfile", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-File", $runner `
    -WorkingDirectory $PSScriptRoot `
    -WindowStyle Hidden
}

for ($attempt = 0; $attempt -lt 20; $attempt++) {
  Start-Sleep -Milliseconds 500
  try {
    $health = Invoke-RestMethod -Uri "$siteUrl/api/health" -TimeoutSec 1
    if ($health.ok) {
      Start-Process $siteUrl
      exit 0
    }
  } catch {
    # Keep waiting briefly while the local service starts.
  }
}

Write-Host "本地服务未能启动。请查看 logs\server-error.log。" -ForegroundColor Red
Read-Host "按 Enter 退出"
exit 1
