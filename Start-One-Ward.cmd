@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 24 with npm, then open this launcher again.
 pause
 exit /b 1
)
if not exist "node_modules\express\package.json" set "OWOB_INSTALL=1"
if not exist "node_modules\@supabase\supabase-js\package.json" set "OWOB_INSTALL=1"
if defined OWOB_INSTALL (
 echo Installing the dependencies recorded in package-lock.json...
 call npm ci --ignore-scripts
 if errorlevel 1 (
  echo Installation failed. Check the connection and retry.
  pause
  exit /b 1
 )
)
node launch.js
if errorlevel 1 pause
