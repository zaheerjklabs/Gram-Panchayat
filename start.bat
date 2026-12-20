@echo off
title Panchayat Digital Library - Launcher
color 0A

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "FRONTEND_DIR=%ROOT_DIR%frontend"

echo ========================================================
echo      Gram Panchayat Digital Library - Starting Up
echo ========================================================
echo.

REM Verify backend virtual environment
if not exist "%BACKEND_DIR%\.venv\Scripts\uvicorn.exe" (
    color 0C
    echo [ERROR] Backend virtual environment not found at:
    echo   %BACKEND_DIR%\.venv\Scripts\uvicorn.exe
    echo.
    echo Please create it first:
    echo   cd backend ^&^& python -m venv .venv ^&^& .\.venv\Scripts\pip install -r requirements.txt
    echo.
    pause
    exit /b 1
)

REM Verify frontend dependencies
if not exist "%FRONTEND_DIR%\node_modules" (
    echo [INFO] Installing frontend dependencies ^(first run^)...
    pushd "%FRONTEND_DIR%"
    call npm install
    if errorlevel 1 (
        color 0C
        echo [ERROR] npm install failed. Please check Node.js and your internet connection.
        popd
        pause
        exit /b 1
    )
    popd
)

echo [1/3] Starting FastAPI Backend ^(port 8000^)...
start "Panchayat Library - Backend API" cmd /k "cd /d ""%BACKEND_DIR%"" && .\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000"

echo [2/3] Starting React Frontend ^(port 5173^)...
start "Panchayat Library - Frontend UI" cmd /k "cd /d ""%FRONTEND_DIR%"" && npm run dev"

echo [3/3] Waiting for servers to initialize...
timeout /t 4 /nobreak >nul

echo.
echo ========================================================
echo   Panchayat Digital Library is now running!
echo.
echo   Frontend UI : http://localhost:5173
echo   Backend API : http://127.0.0.1:8000/docs
echo.
echo   Demo Admin  : admin / Admin@123
echo   Demo Member : GPL-M-0001 / Member@123
echo ========================================================
echo.
echo Opening http://localhost:5173 in your default browser...
start "" "http://localhost:5173"

echo Keep the Backend and Frontend windows open while using the app.
echo You can close THIS launcher window safely.
echo.
pause
