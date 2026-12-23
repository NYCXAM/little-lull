@echo off
rem Builds the two dimming probes next to this file. They are experiments and are not shipped.
setlocal
cd /d "%~dp0"
for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VS=%%i"
call "%VS%\VC\Auxiliary\Build\vcvars64.bat" >nul || exit /b 1
set "FLAGS=/nologo /std:c++20 /O2 /EHsc /utf-8 /W4 /DUNICODE /D_UNICODE /DNOMINMAX"
cl %FLAGS% dim.cpp /Fe:dim.exe /link user32.lib gdi32.lib magnification.lib d3d11.lib dxgi.lib dcomp.lib windowsapp.lib || exit /b 1
cl %FLAGS% probe.cpp /Fe:probe.exe /link windowsapp.lib shell32.lib user32.lib gdi32.lib d3d11.lib dxgi.lib dwmapi.lib d3d12.lib opengl32.lib pdh.lib || exit /b 1
del /q *.obj 2>nul
