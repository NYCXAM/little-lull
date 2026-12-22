@echo off
setlocal
cd /d "%~dp0"
for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VS=%%i"
call "%VS%\VC\Auxiliary\Build\vcvars64.bat" >nul || exit /b 1
cl /nologo /std:c++20 /O2 /EHsc /utf-8 /W4 /DUNICODE /D_UNICODE /DNOMINMAX /LD "..\eyecare\platforms\windows\aggregate.cpp" /Fe:aggregate_v6.dll /link user32.lib wtsapi32.lib
