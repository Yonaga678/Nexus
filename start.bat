@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
if errorlevel 1 goto failed
where bun >nul 2>nul
if errorlevel 1 (
  echo [Nexus runtime] Bun was not found on PATH. Install Bun 1.5.0 or later.
  goto failed
)
echo [Nexus] Installation: "%CD%"
bun scripts\require-bun.js
if errorlevel 1 goto failed
bun scripts\verify-release.js
if errorlevel 1 goto failed

set "NEXUS_PROFILE="
for /f "tokens=1-3" %%A in ('bun scripts\runtime-options.js') do (
  if "%%A"=="NEXUS_RESOURCES" (
    set "NEXUS_PROFILE=%%B"
    set "UV_THREADPOOL_SIZE=%%C"
  )
)
if not defined NEXUS_PROFILE goto failed
bun scripts\verify-release.js --dependencies
if errorlevel 1 (
  bun install --frozen-lockfile --production --ignore-scripts
  if errorlevel 1 goto failed
  bun scripts\verify-release.js --dependencies
  if errorlevel 1 goto failed
)
echo [Nexus] Memory profile: %NEXUS_PROFILE%
if "%NEXUS_PROFILE%"=="compact" (
  bun --smol server.js
) else (
  bun server.js
)
if errorlevel 1 goto failed
exit /b 0

:failed
echo Nexus could not start. Read the error above.
if not defined CI pause
exit /b 1
