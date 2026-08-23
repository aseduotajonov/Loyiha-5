@echo off
echo Opening database in a Basic User window...
echo If Windows asks, allow it to open.
runas.exe /trustlevel:0x20000 "%~dp0scripts\start-db-basic-user.cmd"
echo.
echo If no new window opened, double-click scripts\start-db-basic-user.cmd directly.
pause