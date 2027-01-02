@echo off
setlocal
cd /d "%~dp0"
set MODEL=llama3.2
where ollama >nul 2>nul
if errorlevel 1 (
  echo Ollama was not found. Install it from https://ollama.com/download
  pause
  exit /b 1
)
ollama list | findstr /B /C:"%MODEL%" >nul
if errorlevel 1 (
  echo Downloading Ollama model %MODEL% ...
  ollama pull %MODEL%
)
echo Starting Amadeus local AI...
echo Open http://127.0.0.1:9502/#/app
start "" http://127.0.0.1:9502/#/app
node server.mjs
pause
