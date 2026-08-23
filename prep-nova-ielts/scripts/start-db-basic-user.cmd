@echo off
cd /d "%~dp0.."
echo Starting PrepNova IELTS PostgreSQL as Basic User...
echo If this window says PostgreSQL is running, keep it open.
echo.
npm.cmd run db:start
echo.
echo Database stopped or failed. Press any key to close.
pause >nul