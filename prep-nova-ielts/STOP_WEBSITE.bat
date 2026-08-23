@echo off
echo Stopping anything listening on port 3000...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000"') do taskkill /F /PID %%a
pause