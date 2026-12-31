@echo off
setlocal
pushd "%~dp0"
set "DRIVER_PORT=4173"
set "NODE=node.exe"
if exist ".runtime\node.exe" set "NODE=%CD%\.runtime\node.exe"
"%NODE%" scripts\local.mjs stop
if errorlevel 1 (
  popd
  if not "%FOUR_NO_BROWSER%"=="1" pause
  exit /b 1
)
popd
exit /b 0
