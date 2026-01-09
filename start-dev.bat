@echo off
echo ============================================================
echo Starting Investment Tracker with yfinance Backend
echo ============================================================
echo.

REM Start Python API server in background
echo Starting Python yfinance API server (port 8000)...
start "yfinance API" cmd /c "cd /d %~dp0 && python scripts/api_server.py"

REM Wait for Python server to start
timeout /t 3 /nobreak > nul

REM Start Next.js development server
echo Starting Next.js development server (port 3000)...
npm run dev
