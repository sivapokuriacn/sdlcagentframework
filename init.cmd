@echo off
rem Guided setup for the SDLC agent framework (Windows, Command Prompt or PowerShell).
rem Checks that Node 20+ is installed, offers to install it when it is not, then runs tools\init.mjs.
rem Usage: init.cmd            (asks the questions)
setlocal
cd /d "%~dp0"

call :node_ok
if %errorlevel%==0 goto run

where node >nul 2>nul
if %errorlevel%==0 (echo Node is installed, but this framework needs Node 20 or newer.) else (echo Node is not installed. This framework needs Node 20 or newer.)
where winget >nul 2>nul
if %errorlevel% neq 0 (
  echo Install Node 20 or newer from https://nodejs.org/en/download, then run init.cmd again.
  exit /b 1
)
echo winget is available. The command would be: winget install --id OpenJS.NodeJS.LTS -e
set /p answer=Run it now? [y/N] 
if /i not "%answer%"=="y" (
  echo Install Node yourself, then run init.cmd again.
  exit /b 1
)
winget install --id OpenJS.NodeJS.LTS -e
if %errorlevel% neq 0 exit /b 1
echo Node was installed. Close this window, open a new terminal, and run init.cmd again so the new PATH is used.
exit /b 0

:run
node tools\init.mjs %*
exit /b %errorlevel%

:node_ok
where node >nul 2>nul
if %errorlevel% neq 0 exit /b 1
node -e "process.exit(Number(process.versions.node.split('.')[0])>=20?0:1)" >nul 2>nul
exit /b %errorlevel%
