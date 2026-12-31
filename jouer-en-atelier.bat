@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Installe d abord Node.js : https://nodejs.org & pause & exit /b)
start "" http://localhost:8080
node --no-warnings serveur/local.mjs
pause
