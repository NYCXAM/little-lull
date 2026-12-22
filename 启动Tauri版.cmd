@echo off
setlocal
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "EYECARE_ROOT=%ROOT%"
set "EXE=%ROOT%\tauri-app\src-tauri\target\release\adaptive-eye-care.exe"

if not exist "%EXE%" (
  echo [歇一会] 未找到已编译的 Tauri 可执行文件，正在启动开发模式...
  cd /d "%ROOT%\tauri-app"
  npm run tauri dev
  exit /b %errorlevel%
)

start "" "%EXE%"
