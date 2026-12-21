@echo off
rem Passmark one-click launcher (Windows). Double-click this file.
rem It only prepares deploy\.env (fresh random secrets, if missing), runs
rem "docker compose up -d --build" inside deploy\ and opens http://127.0.0.1:5678.
setlocal
title Passmark
set "ROOT=%~dp0"
if not exist "%ROOT%deploy\compose.yaml" (
  echo Could not find deploy\compose.yaml next to this file.
  echo Extract the whole Passmark zip first, then run Start-Passmark.cmd inside the Passmark folder.
  pause
  exit /b 1
)
where docker >nul 2>&1
if errorlevel 1 (
  echo Passmark needs Docker Desktop: https://www.docker.com/products/docker-desktop/
  echo Install it, start it once, then run Start-Passmark.cmd again.
  pause
  exit /b 1
)
cd /d "%ROOT%deploy"
if not exist ".env" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%deploy\launchers\windows\init-env.ps1"
  if errorlevel 1 (
    echo Could not create deploy\.env. Copy deploy\env.example to deploy\.env yourself and edit it.
    pause
    exit /b 1
  )
)
echo Starting the Passmark demo. The first run pulls images and can take a few minutes...
docker compose up -d --build
if errorlevel 1 (
  echo Docker Compose failed. See the messages above.
  pause
  exit /b 1
)
start "" "http://127.0.0.1:5678"
echo.
echo Passmark demo is starting at http://127.0.0.1:5678 (loopback only).
echo Import workflows from the workflows folder: Workflows ^> Import from File.
echo Stop it later with:  cd deploy  then  docker compose down
pause
