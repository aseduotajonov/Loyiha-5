$ErrorActionPreference = "Stop"
$projectPath = Split-Path -Parent $PSScriptRoot
$logPath = Join-Path $projectPath ".postgres.task.log"

try {
  Set-Location $projectPath
  & "C:\Program Files\nodejs\npm.cmd" run db:start *> $logPath
  exit $LASTEXITCODE
} catch {
  $_ | Out-String | Set-Content -Path $logPath
  exit 1
}
