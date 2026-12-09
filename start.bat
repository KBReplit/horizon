@echo off
REM Horizon V1 — flash-drive launcher (Windows)
REM Plug the drive in, double-click this file. One click, not zero:
REM Windows blocks USB auto-run, so this is as automatic as it gets.
setlocal
cd /d "%~dp0"
title Horizon V1

REM --- Portable Node.js: unpack the bundled zip on first run ---
if not exist "%~dp0portable\node\node.exe" (
  if exist "%~dp0portable\node.zip" (
    echo First run: unpacking portable Node.js (one time only)...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Force '%~dp0portable\node.zip' '%~dp0portable'; Get-ChildItem '%~dp0portable' -Directory -Filter 'node-v*' | ForEach-Object { Rename-Item $_.FullName 'node' -ErrorAction SilentlyContinue }"
  )
)
if exist "%~dp0portable\node\node.exe" set "PATH=%~dp0portable\node;%PATH%"

where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo Horizon needs Node.js and none was found.
  echo Install it from https://nodejs.org, or make sure
  echo portable\node.zip is on this drive.
  echo.
  pause
  exit /b 1
)

REM --- Dependencies (first run only) ---
if not exist "%~dp0node_modules" (
  echo Installing dependencies (first run only, needs internet)...
  call npm install
  if errorlevel 1 (
    echo.
    echo Dependency install failed. Check your internet connection.
    echo.
    pause
    exit /b 1
  )
)

REM --- Start the server in its own (minimised) window ---
echo Starting Horizon V1...
start "Horizon V1 server" /min cmd /c "node server.js"

REM --- Wait until the server answers on port 8080 (max ~30s) ---
set /a TRIES=0
:waitloop
powershell -NoProfile -Command "try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', 8080); $c.Close(); exit 0 } catch { exit 1 }"
if errorlevel 1 (
  set /a TRIES+=1
  if %TRIES% GEQ 30 (
    echo Server did not start. Check the "Horizon V1 server" window for errors.
    pause
    exit /b 1
  )
  timeout /t 1 /nobreak >nul
  goto waitloop
)

start "" "http://localhost:8080/"
echo.
echo Horizon V1 is running at http://localhost:8080/
echo Close the "Horizon V1 server" window to stop it.
echo.
pause
