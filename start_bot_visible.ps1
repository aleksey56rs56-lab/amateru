$ErrorActionPreference = "Stop"
$project = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $project

Write-Host "Family bot launcher" -ForegroundColor Magenta
Write-Host "Project: $project"
Write-Host ""

$running = Get-CimInstance Win32_Process |
  Where-Object { $_.Name -eq "node.exe" -and $_.CommandLine -match "src/index\.js" }

foreach ($process in $running) {
  Write-Host "Stopping old bot process PID=$($process.ProcessId)" -ForegroundColor Yellow
  Stop-Process -Id $process.ProcessId -Force
}

Write-Host "Starting bot in this visible window..." -ForegroundColor Green
Write-Host "Do not close this window while you want the bot online."
Write-Host ""

npm start

Write-Host ""
Write-Host "Bot process ended. Press any key to close..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
