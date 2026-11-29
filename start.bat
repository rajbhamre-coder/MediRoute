@echo off
title MediRoute Local Server
cd /d "%~dp0"
echo ===============================================================
echo 🚑 Starting MediRoute Backend & Frontend Server...
echo 🌐 Opening http://localhost:3000 in your browser...
echo ===============================================================
echo.
timeout /t 1 /nobreak >nul
start "" http://localhost:3000/index.html
node server.js
pause
