@echo off
cd /d "%~dp0"
echo SRC 2.9 - http://localhost:5173
echo Press Ctrl+C to stop the local preview.
call npm.cmd run preview -- --open
if errorlevel 1 pause
