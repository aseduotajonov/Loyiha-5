$ErrorActionPreference = "Stop"

$projectPath = Split-Path -Parent $PSScriptRoot
$taskName = "PrepNova IELTS Local PostgreSQL"
$scriptPath = Join-Path $PSScriptRoot "start-db-task.ps1"
$logPath = Join-Path $projectPath ".postgres.task.log"

$userId = if ($env:USERDOMAIN) { "$env:USERDOMAIN\$env:USERNAME" } else { $env:USERNAME }
$principal = New-ScheduledTaskPrincipal -UserId $userId -LogonType Interactive -RunLevel Limited
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`""
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 12)

try {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
  Register-ScheduledTask -TaskName $taskName -Action $action -Principal $principal -Settings $settings | Out-Null
  Start-ScheduledTask -TaskName $taskName

  Write-Host "Starting PrepNova local PostgreSQL without Administrator permissions..."
  Start-Sleep -Seconds 6

  $portOpen = Test-NetConnection -ComputerName 127.0.0.1 -Port 5432 -InformationLevel Quiet -WarningAction SilentlyContinue
  if ($portOpen) {
    Write-Host "PostgreSQL is running on postgresql://postgres:postgres@localhost:5432/prepnova_ielts"
    Write-Host "Keep this window open while you use PrepNova."
    Write-Host "Open another terminal and run: npm.cmd run dev -- --hostname 127.0.0.1"
    while ($true) { Start-Sleep -Seconds 60 }
  }

  Write-Host "PostgreSQL did not open port 5432 yet. Last task log:"
  if (Test-Path $logPath) {
    Get-Content $logPath -Tail 80
  } else {
    Write-Host "No log file was created at $logPath"
  }
  exit 1
} catch {
  Write-Host "Could not start the least-privilege database task."
  Write-Host $_
  exit 1
}