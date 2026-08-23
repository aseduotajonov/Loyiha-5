@echo off
cd /d "%~dp0"
echo Starting PrepNova IELTS website...
echo Open http://127.0.0.1:3000 after it says Ready.
npm.cmd run dev -- --hostname 127.0.0.1
pause