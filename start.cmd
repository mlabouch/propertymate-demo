@echo off
cd /d "%~dp0"
echo Starting PropertyMate...
where py >nul 2>nul
if %errorlevel%==0 (
  py app.py --port 4300
  goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  python app.py --port 4300
  goto :eof
)
echo Python 3 was not found on PATH.
echo Install Python 3.10 or later, or run app.py with your Python interpreter.
pause
