@echo off
REM Story 15-5 & 15-6: Bootstrap all load-test directories and files
SETLOCAL
SET ROOT=d:\mobil app حمامة\hamama-monorepo

REM Step 1: Create directories needed by the Node bootstrapper
SET BASE=%ROOT%\scripts\load-tests
mkdir "%BASE%\scenarios" 2>nul
mkdir "%BASE%\summaries" 2>nul
mkdir "%ROOT%\apps\admin\app\launch-readiness" 2>nul

echo [1/2] Directories created.

REM Step 2: Run Node bootstrapper to write all k6 and admin files
cd /d "%ROOT%"
node scripts\init-load-tests.js
if %ERRORLEVEL% NEQ 0 (
  echo [ERROR] Node.js failed. Make sure Node.js is installed and on PATH.
  pause
  exit /b 1
)

echo.
echo [2/2] Bootstrap complete!
echo.
echo Next steps:
echo   cd backend\api
echo   pnpm install
echo   pnpm prisma generate
echo   pnpm prisma migrate dev
echo.
if /I "%~1" NEQ "/nopause" pause
