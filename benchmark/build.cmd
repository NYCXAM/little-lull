@echo off
setlocal
cd /d "%~dp0"
for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VS=%%i"
call "%VS%\VC\Auxiliary\Build\vcvars64.bat" >nul || exit /b 1
cl /Fe:bench_follow.exe /nologo /std:c++20 /O2 /EHsc /utf-8 /W4 /DUNICODE /D_UNICODE /DNOMINMAX "..\eyecare\platforms\windows\bench.cpp" /link windowsapp.lib shell32.lib user32.lib gdi32.lib d3d11.lib dxgi.lib dwmapi.lib d3dcompiler.lib pdh.lib psapi.lib || exit /b 1
if /i "%~1"=="--live-only" exit /b 0
copy /Y bench_follow.exe bench.exe >nul || exit /b 1
