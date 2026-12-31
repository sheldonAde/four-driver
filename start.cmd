@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0"
set "DRIVER_HOST=127.0.0.1"
set "DRIVER_PORT=4173"
if exist ".runtime\node.exe" (
  set "NODE=%CD%\.runtime\node.exe"
) else (
  for %%I in (node.exe) do set "NODE=%%~$PATH:I"
)
if not defined NODE (
  echo Node.js 22.12 or newer is required.
  goto error
)
for %%I in (npm.cmd) do set "NPM_BIN=%%~$PATH:I"
"%NODE%" -e "const [a,b]=process.versions.node.split('.').map(Number);if(a<22||(a===22&&b<12))process.exit(1)"
if errorlevel 1 (
  echo Node.js 22.12 or newer is required.
  goto error
)
if not exist "node_modules\@colyseus\core\package.json" (
  if not defined NPM_BIN goto missing_npm
  call "%NPM_BIN%" ci --no-audit --no-fund
  if errorlevel 1 goto error
)
if not exist "dist\main.mjs" goto build
if not exist "dist\web\index.html" goto build
goto ready
:build
if not defined NPM_BIN goto missing_npm
call "%NPM_BIN%" run build
if errorlevel 1 goto error
:ready
"%NODE%" scripts\local.mjs start
if errorlevel 1 goto error
if not "%FOUR_NO_BROWSER%"=="1" start "" "http://127.0.0.1:4173/"
popd
exit /b 0
:missing_npm
echo npm is required for an unbuilt source checkout. Install Node.js with npm or use the offline package.
:error
popd
if not "%FOUR_NO_BROWSER%"=="1" pause
exit /b 1
