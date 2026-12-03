@echo off
rem Starts the local SAM server for the Solar Solution Finder. Keep the window open.
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  echo Python is not installed. Install it from https://www.python.org/downloads/ and tick "Add python.exe to PATH".
  pause
  exit /b 1
)
py -c "import PySAM" 2>nul
if errorlevel 1 (
  echo Installing SAM's engine ^(PySAM^), only the first time...
  py -m pip install --user -r requirements.txt
)
py server.py
pause
