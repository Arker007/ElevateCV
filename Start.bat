@echo off
title ElevateCV Launcher
cd /d "%~dp0"
echo Starting ElevateCV...
echo.

if not exist "dist\" (
    echo [1/2] Dist folder is missing. Installing dependencies to compile...
    if not exist "node_modules\" (
        call npm install
    )
    echo Building production assets...
    call npm run build
) else (
    if not exist "node_modules\" (
        echo [1/2] Dependencies found.
    )
)

echo [2/2] Launching server on http://localhost:3000...
start http://localhost:3000
node dist/server.cjs
pause
