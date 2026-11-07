@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is missing. Install a supported Node.js version, then run this script again.
  goto failed
)
node scripts\require-node.js
if errorlevel 1 goto failed
echo Stop Nexus before setting up or refreshing the Skypixel Framework community.
echo A deleted earlier import will be recreated from the prepared community bundle.
node --env-file-if-exists=.env scripts\setup-community.js --recreate %*
if errorlevel 1 goto failed
if not defined CI pause
exit /b 0
:failed
echo Community setup did not finish. Read the message above.
if not defined CI pause
exit /b 1
