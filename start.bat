@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install Node.js 18 or newer from https://nodejs.org/
  pause
  exit /b 1
)
echo Starting AI Interview System...
echo No npm install is required.
start "" http://localhost:5000
node src/server.js
pause
