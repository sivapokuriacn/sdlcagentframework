@echo off
rem Update a project that already uses the SDLC agent framework (Windows, Command Prompt or PowerShell).
rem Checks that Node 20+ is installed, offers to install it when it is not, then runs tools\update.mjs.
rem Usage: update.cmd <project-folder>   (asks for the folder when you give none)
setlocal
set "SDLC_CALLER_DIR=%CD%"
cd /d "%~dp0"

call :node_ok
if %errorlevel%==0 goto run

where node >nul 2>nul
if %errorlevel%==0 (echo Node is installed, but this framework needs Node 20 or newer.) else (echo Node is not installed. This framework needs Node 20 or newer.)
where winget >nul 2>nul
if %errorlevel% neq 0 (
  echo Install Node 20 or newer from https://nodejs.org/en/download, then run update.cmd again.
  exit /b 1
)
echo winget is available. The command would be: winget install --id OpenJS.NodeJS.LTS -e
set /p answer=Run it now? [y/N] 
if /i not "%answer%"=="y" (
  echo Install Node yourself, then run update.cmd again.
  exit /b 1
)
winget install --id OpenJS.NodeJS.LTS -e
if %errorlevel% neq 0 exit /b 1
echo Node was installed. Close this window, open a new terminal, and run update.cmd again so the new PATH is used.
exit /b 0

:run
node tools\update.mjs %*
exit /b %errorlevel%

:node_ok
where node >nul 2>nul
if %errorlevel% neq 0 exit /b 1
node -e "process.exit(Number(process.versions.node.split('.')[0])>=20?0:1)" >nul 2>nul
exit /b %errorlevel%
