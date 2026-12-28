@echo off
chcp 65001 >nul
setlocal

if not exist "%~dp0index.html" (
  echo Hiba: az index.html nem talalhato ebben a mappaban: %~dp0
  pause
  exit /b 1
)

echo K-POP BEATLINE inditasa az alapertelmezett bongeszoben...
start "" "%~dp0index.html"
endlocal
