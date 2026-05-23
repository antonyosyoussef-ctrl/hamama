@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

set "ROOT=d:\mobil app حمامة\hamama-monorepo"
set "REPO_URL=https://github.com/antonyosyoussef-ctrl/hamama-monorepo.git"

echo.
echo ========================================
echo Hamama - Publish project to GitHub
echo ========================================
echo.

cd /d "d:\mobil app حمامة\hamama-monorepo" || (
  echo [ERROR] Project folder not found.
  pause
  exit /b 1
)

echo [1/7] Configuring git identity (if not set)...
git config --global user.email >nul 2>nul
if errorlevel 1 git config --global user.email "antonyosyoussef@users.noreply.github.com"
git config --global user.name >nul 2>nul
if errorlevel 1 git config --global user.name "Antonyos Youssef"
git config --global credential.helper manager-core 2>nul
git config --global init.defaultBranch main 2>nul

where git >nul 2>nul || (
  echo [ERROR] Git is not installed or not available in PATH.
  echo Install Git from: https://git-scm.com/download/win
  pause
  exit /b 1
)

where node >nul 2>nul || (
  echo [ERROR] Node.js is not installed or not available in PATH.
  echo Install Node.js LTS from: https://nodejs.org
  pause
  exit /b 1
)

echo [2/7] Creating generated load-test/admin files...
call "%ROOT%\scripts\setup-load-tests.bat" /nopause
if errorlevel 1 (
  echo [ERROR] setup-load-tests.bat failed.
  pause
  exit /b 1
)

echo.
echo [3/7] Initializing git repository...
if not exist ".git" (
  git init
  if errorlevel 1 goto git_failed
)

echo.
echo [4/7] Configuring remote...
git remote get-url origin >nul 2>nul
if errorlevel 1 (
  git remote add origin "%REPO_URL%"
) else (
  git remote set-url origin "%REPO_URL%"
)
if errorlevel 1 goto git_failed

echo.
echo [5/7] Staging files...
git add -A
if errorlevel 1 goto git_failed

echo.
echo [6/7] Creating commit if needed...
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "feat: initial production release"
  if errorlevel 1 goto git_failed
) else (
  echo No new changes to commit.
)

echo.
echo [7/7] Pushing to GitHub main branch...
git branch -M main
git push -u origin main
if errorlevel 1 goto git_failed

echo.
echo ========================================
echo DONE: Project pushed to GitHub.
echo Repository:
echo %REPO_URL%
echo ========================================
echo.
pause
exit /b 0

:git_failed
echo.
echo [ERROR] Git command failed.
echo If GitHub asks for login, sign in with account:
echo antonyosyoussef-ctrl
echo.
pause
exit /b 1
