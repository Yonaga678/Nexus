@echo off
setlocal
cd /d "%~dp0"
where bun >nul 2>nul
if errorlevel 1 (
  echo Bun is missing. Install Bun 1.5.0 or later, then run this script again.
  goto failed
)
bun scripts\require-bun.js
if errorlevel 1 goto failed
echo Stop Nexus before setting up or refreshing the Skypixel Framework community.
echo A deleted earlier import will be recreated from the prepared community bundle.
bun scripts\setup-community.js --recreate %*
if errorlevel 1 goto failed
if not defined CI pause
exit /b 0
:failed
echo Community setup did not finish. Read the message above.
if not defined CI pause
exit /b 1
