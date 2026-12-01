@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
if errorlevel 1 goto failed
where node >nul 2>nul
if errorlevel 1 (
  echo [Nexus runtime] Node.js was not found on PATH. Install Node.js 26.x or Node 24.15+.
  goto failed
)
echo [Nexus] Installation: "%CD%"
node scripts\require-node.js
if errorlevel 1 goto failed
node scripts\verify-release.js
if errorlevel 1 goto failed

rem Optional .env settings: NEXUS_HEAP_MB, UV_THREADPOOL_SIZE, NEXUS_CPU_PRIORITY.
set "NEXUS_LAUNCH_HEAP_MB="
for /f "tokens=1-3" %%A in ('node --env-file-if-exists=.env scripts\runtime-options.js') do (
  if "%%A"=="NEXUS_RESOURCES" (
    set "NEXUS_LAUNCH_HEAP_MB=%%B"
    set "UV_THREADPOOL_SIZE=%%C"
  )
)
if not defined NEXUS_LAUNCH_HEAP_MB goto failed

node scripts\verify-release.js --dependencies
if errorlevel 1 (
  call npm ci
  if errorlevel 1 goto failed
)
echo [Nexus] V8 old-space ceiling: %NEXUS_LAUNCH_HEAP_MB% MiB.
node --max-old-space-size=%NEXUS_LAUNCH_HEAP_MB% --env-file-if-exists=.env server.js
if errorlevel 1 goto failed
exit /b 0

:failed
echo Nexus could not start. Read the error above.
pause
exit /b 1
