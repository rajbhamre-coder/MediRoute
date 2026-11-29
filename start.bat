@echo off
title MediRoute Local Server
cd /d "%~dp0"
echo ===============================================================
echo 🚑 Starting MediRoute Server on http://localhost:3000...
echo ===============================================================
echo.
node server.js
pause
