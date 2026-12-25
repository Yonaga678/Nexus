@echo off
setlocal
cd /d "%~dp0"
bun scripts\require-bun.js
if errorlevel 1 goto failed
bun scripts\verify-release.js
if errorlevel 1 goto failed
bun scripts\recover-account.js %*
if errorlevel 1 goto failed
pause
exit /b 0
:failed
echo Account recovery did not finish. Read the message above.
pause
exit /b 1
