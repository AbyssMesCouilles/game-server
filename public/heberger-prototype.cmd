@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul
title PROTOTYPE - Serveur maison
rem ================================================================================================
rem  PROTOTYPE : heberger un serveur de jeu sur ce PC (gratuit, sans carte, sans rien ouvrir sur la box).
rem  Installe au besoin Node.js (copie portable, verifiee) et le lanceur dans %LOCALAPPDATA%\PROTOTYPE,
rem  puis demarre le serveur en arriere-plan (il redemarre avec Windows) et affiche son etat.
rem  Options : --stop (arreter), --setup (refaire les reglages), --status (etat).
rem ================================================================================================
set "D=%LOCALAPPDATA%\PROTOTYPE"
set "CURL=%SystemRoot%\System32\curl.exe"
set "TAR=%SystemRoot%\System32\tar.exe"
if not exist "%D%" mkdir "%D%"
if not exist "%CURL%" ( echo Ce PC est trop ancien : Windows 10 ou 11 est necessaire. & goto :end )

rem --- Node.js : celui du PC (version 20 ou plus), sinon une copie portable
set "NODE="
node -e "process.exit(+process.versions.node.split(String.fromCharCode(46))[0]>=20?0:1)" >nul 2>&1 && set "NODE=node"
if not defined NODE if exist "%D%\node\node.exe" set "NODE=%D%\node\node.exe"
if not defined NODE call :getnode
if not defined NODE goto :end

rem --- lanceur (toujours la derniere version)
"%CURL%" -fsSL -o "%D%\host.js.part" "https://raw.githubusercontent.com/AbyssMesCouilles/game-server/main/tools/host.js" && move /y "%D%\host.js.part" "%D%\host.js" >nul
if not exist "%D%\host.js" ( echo Impossible de telecharger le lanceur : verifie ta connexion internet. & goto :end )

"%NODE%" "%D%\host.js" %*
if errorlevel 1 goto :end
exit /b 0

:getnode
echo Installation de Node.js (copie portable, une seule fois)...
set "SUM=" & set "ZIP=" & set "GOT="
for /f "tokens=1,2" %%a in ('%CURL% -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt ^| findstr /l /c:"-win-x64.zip"') do ( set "SUM=%%a" & set "ZIP=%%b" )
if not defined ZIP ( echo Node.js introuvable sur nodejs.org. & exit /b 1 )
"%CURL%" -fsSL -o "%D%\node.zip" "https://nodejs.org/dist/latest-v24.x/!ZIP!" || ( echo Telechargement de Node.js impossible. & exit /b 1 )
for /f "delims=" %%h in ('certutil -hashfile "%D%\node.zip" SHA256 ^| findstr /v ":"') do if not defined GOT set "GOT=%%h"
set "GOT=!GOT: =!"
if /i not "!GOT!"=="!SUM!" ( echo Fichier Node.js corrompu, reessaie. & del "%D%\node.zip" & exit /b 1 )
if exist "%D%\node" rmdir /s /q "%D%\node"
mkdir "%D%\node"
"%TAR%" -xf "%D%\node.zip" -C "%D%\node" --strip-components=1 || ( echo Decompression de Node.js impossible. & exit /b 1 )
del "%D%\node.zip"
set "NODE=%D%\node\node.exe"
exit /b 0

:end
echo.
pause
