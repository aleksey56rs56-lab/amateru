@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'src/index\.js' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; Write-Host ('Stopped bot PID=' + $_.ProcessId) }; pause"
