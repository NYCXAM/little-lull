@echo off
rem Builds the native helpers next to this file: capture.exe (screen numbers), input.dll (input counts) and media.dll (who uses the microphone or camera).
setlocal
cd /d "%~dp0"
for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VS=%%i"
call "%VS%\VC\Auxiliary\Build\vcvars64.bat" >nul || exit /b 1
set "FLAGS=/nologo /std:c++20 /O2 /EHsc /utf-8 /W4 /DUNICODE /D_UNICODE /DNOMINMAX"
rem The programs carry the names of source files: without the folder, which may contain the name of whoever builds them.
set CL="/d1trimfile:%~dp0\"
if /i not "%~1"=="input" if /i not "%~1"=="media" cl %FLAGS% capture.cpp /Fe:capture.exe /link windowsapp.lib shell32.lib user32.lib gdi32.lib d3d11.lib dxgi.lib dwmapi.lib d3dcompiler.lib magnification.lib pdh.lib psapi.lib || exit /b 1
if /i not "%~1"=="capture" if /i not "%~1"=="media" cl %FLAGS% /LD input.cpp /Fe:input.dll /link user32.lib wtsapi32.lib || exit /b 1
if /i not "%~1"=="capture" if /i not "%~1"=="input" cl %FLAGS% /LD media.cpp /Fe:media.dll /link ole32.lib || exit /b 1
del /q *.obj *.exp *.lib 2>nul
