@echo off
title MediRoute - Push to GitHub
cd /d "%~dp0"
echo ===============================================================
echo  Pushing MediRoute changes to GitHub
echo  Repository: https://github.com/rajbhamre-coder/MediRoute.git
echo ===============================================================
echo.
set "PATH=C:\Users\shaha\AppData\Local\Programs\Git\cmd;%PATH%"
git push origin main
echo.
echo ===============================================================
pause
