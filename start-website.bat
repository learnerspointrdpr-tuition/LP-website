@echo off
setlocal

REM Learners' Point one-click starter for Windows
set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"

if not exist "%BACKEND_DIR%\package.json" (
  echo [ERROR] backend\package.json not found.
  echo Ensure this BAT file is in the project root folder.
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  echo Install Node.js LTS, then run this file again.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm is not available in PATH.
  echo Reinstall Node.js LTS and try again.
  pause
  exit /b 1
)

echo [1/3] Checking backend dependencies...
if not exist "%BACKEND_DIR%\node_modules" (
  echo node_modules not found. Running npm install...
  pushd "%BACKEND_DIR%"
  call npm install
  if errorlevel 1 (
    popd
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
  popd
)

echo [2/3] Starting backend in a new terminal...
start "Learners' Point Backend" cmd /k "cd /d "%BACKEND_DIR%" && npm start"

echo [3/3] Opening website in browser...
timeout /t 3 /nobreak >nul
start "" "http://localhost:3000/index.html"

echo Done. If page does not open, wait a few seconds and refresh.
exit /b 0
