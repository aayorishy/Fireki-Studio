Unicode true
!include "MUI2.nsh"

Name "Fireki Studio"
OutFile "release\Fireki Studio 1.0.0.exe"
InstallDir "$LOCALAPPDATA\Fireki Studio\app-1.0.0"
RequestExecutionLevel user
SilentInstall silent
SetCompressor /SOLID lzma
Icon "build\icon.ico"
UninstallIcon "build\icon.ico"

VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "Fireki Studio"
VIAddVersionKey "FileDescription" "Fireki Studio 集成工具箱"
VIAddVersionKey "FileVersion" "1.0.0"
VIAddVersionKey "ProductVersion" "1.0.0"
VIAddVersionKey "LegalCopyright" "MIT License © 2026 ayorishy"

Section "Main" SecMain
    IfFileExists "$INSTDIR\Fireki Studio.exe" 0 extract
    Exec "$INSTDIR\Fireki Studio.exe"
    Quit

    extract:
    SetOutPath "$INSTDIR"
    File /r "release\win-unpacked\*.*"
    Exec "$INSTDIR\Fireki Studio.exe"
SectionEnd
