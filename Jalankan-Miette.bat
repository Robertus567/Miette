@echo off
setlocal EnableExtensions
title Miette
cd /d "%~dp0"

echo.
echo   Miette, ruang kerja untuk bakery kecil
echo   --------------------------------------

where node >nul 2>nul
if not errorlevel 1 goto jalan
if exist "%ProgramFiles%\nodejs\node.exe" goto pakai

echo.
echo   Node.js belum ada di komputer ini. Mencoba memasangnya.
where winget >nul 2>nul
if errorlevel 1 goto manual
winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
if exist "%ProgramFiles%\nodejs\node.exe" goto pakai

:manual
echo.
echo   Pasang Node.js LTS dari halaman yang terbuka, lalu klik dua kali berkas ini lagi.
start "" "https://nodejs.org/en/download"
pause
exit /b 1

:pakai
set "PATH=%ProgramFiles%\nodejs;%PATH%"

:jalan
node "scripts\jalankan.mjs"
if not errorlevel 1 goto selesai
echo.
echo   Miette berhenti karena ada masalah. Baca pesan di atas.
pause
exit /b 1

:selesai
endlocal
