$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

$port = 5173
$siteUrl = "http://127.0.0.1:$port"
$logDir = Join-Path $PSScriptRoot "logs"
$logFile = Join-Path $logDir "server.log"
$errorLog = Join-Path $logDir "server-error.log"

New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$existing = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if ($existing) {
  try {
    $health = Invoke-RestMethod -Uri "$siteUrl/api/health" -TimeoutSec 2
    if ($health.ok) { exit 0 }
  } catch {
    # A different or unhealthy process occupies the port.
  }
}

$node = Get-Command node -ErrorAction SilentlyContinue
$nodePath = if ($node) {
  $node.Source
} else {
  "C:\Users\ROG\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
}

if (-not (Test-Path -LiteralPath $nodePath)) {
  "Node.js not found: $nodePath" | Out-File -LiteralPath $errorLog -Append -Encoding UTF8
  exit 1
}

"[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] APOS watchdog started with $nodePath" |
  Out-File -LiteralPath $logFile -Append -Encoding UTF8

while ($true) {
  $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  $healthy = $false
  if ($listener) {
    try {
      $health = Invoke-RestMethod -Uri "$siteUrl/api/health" -TimeoutSec 2
      $healthy = [bool]$health.ok
    } catch {
      $healthy = $false
    }
  }

  if ($healthy) {
    Start-Sleep -Seconds 5
    continue
  }

  "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Server is unavailable; starting Node process" |
    Out-File -LiteralPath $logFile -Append -Encoding UTF8

  try {
    & $nodePath server.mjs 1>> $logFile 2>> $errorLog
    "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Node exited with code $LASTEXITCODE" |
      Out-File -LiteralPath $logFile -Append -Encoding UTF8
  } catch {
    $_ | Out-String | Out-File -LiteralPath $errorLog -Append -Encoding UTF8
  }

  Start-Sleep -Seconds 3
}
