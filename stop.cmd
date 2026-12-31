@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0"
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
"%NODE%" scripts\local.mjs stop
if errorlevel 1 goto error
popd
exit /b 0
:error
popd
if not "%FOUR_NO_BROWSER%"=="1" pause
exit /b 1
