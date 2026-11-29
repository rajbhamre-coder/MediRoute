@echo off
echo ======================================================
echo    Starting MediRoute Local Server (us-east-1 mock)
echo ======================================================
echo.
echo Open your browser to:
echo   - Patient View:       http://localhost:3000/index.html
echo   - Hospital Dashboard: http://localhost:3000/hospital.html
echo   - Ambulance Desk:     http://localhost:3000/ambulance.html
echo.
echo Press Ctrl+C in this window to stop the server.
echo ======================================================
node server.js
pause
