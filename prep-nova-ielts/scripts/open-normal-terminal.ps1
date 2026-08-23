$ErrorActionPreference = "Stop"

$projectPath = Split-Path -Parent $PSScriptRoot
$command = "Set-Location -LiteralPath '$projectPath'; Write-Host 'Normal PowerShell opened for PrepNova IELTS.'; Write-Host ''; Write-Host 'Start database:'; Write-Host '  npm.cmd run db:start'; Write-Host ''; Write-Host 'Then open another normal PowerShell and run:'; Write-Host '  npm.cmd run dev -- --hostname 127.0.0.1'"

try {
  $shell = New-Object -ComObject Shell.Application
  $shell.ShellExecute("powershell.exe", "-NoExit -ExecutionPolicy Bypass -Command $command", $projectPath, "open", 1)
} catch {
  Write-Host "Could not open a normal PowerShell automatically."
  Write-Host "Press Win+R, type cmd, press Enter, then run:"
  Write-Host "cd /d `"$projectPath`""
  Write-Host "npm.cmd run db:start"
  throw
}