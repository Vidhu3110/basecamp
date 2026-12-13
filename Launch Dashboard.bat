@echo off
title BaseCamp Dashboard Launcher
color 0A
cls

echo.
echo  ==========================================
echo   BaseCamp Dashboard  ^|  Quick Launcher
echo  ==========================================
echo.

:: ── Resolve script directory ──────────────────────────────────────────────────
set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"

:: ── Find Python ──────────────────────────────────────────────────────────────
set "PYTHON="
if exist "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" (
    set "PYTHON=%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
    goto :found_python
)
if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" (
    set "PYTHON=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
    goto :found_python
)
if exist "%LOCALAPPDATA%\Programs\Python\Python311\python.exe" (
    set "PYTHON=%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
    goto :found_python
)
if exist "%LOCALAPPDATA%\Programs\Python\Python310\python.exe" (
    set "PYTHON=%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
    goto :found_python
)
if exist "C:\Python313\python.exe" (
    set "PYTHON=C:\Python313\python.exe"
    goto :found_python
)
if exist "C:\Python312\python.exe" (
    set "PYTHON=C:\Python312\python.exe"
    goto :found_python
)
:: Fallback 1: try PATH (filtering out WindowsApps)
for /f "delims=" %%i in ('where python 2^>nul') do (
    echo %%i | findstr /i "WindowsApps" >nul
    if errorlevel 1 (
        set "PYTHON=%%i"
        goto :found_python
    )
)
:: Fallback 2: try py launcher
where py >nul 2>&1
if %errorlevel% == 0 (
    set "PYTHON=py"
    goto :found_python
)
echo  [ERROR] Python not found. Install Python from python.org
pause & exit /b 1

:found_python
echo  [OK] Python : %PYTHON%

:: ── Find Node.js ─────────────────────────────────────────────────────────────
set "NODE="
if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE=C:\Program Files\nodejs\node.exe"
    set "NODE_DIR=C:\Program Files\nodejs"
    goto :found_node
)
if exist "C:\Program Files (x86)\nodejs\node.exe" (
    set "NODE=C:\Program Files (x86)\nodejs\node.exe"
    set "NODE_DIR=C:\Program Files (x86)\nodejs"
    goto :found_node
)
where node >nul 2>&1
if %errorlevel% == 0 (
    for /f "delims=" %%i in ('where node') do set "NODE=%%i"
    for %%i in ("%NODE%") do set "NODE_DIR=%%~dpi"
    goto :found_node
)
echo  [ERROR] Node.js not found. Install from https://nodejs.org
pause & exit /b 1

:found_node
:: Add Node dir to PATH so node_modules/.bin tools work
set "PATH=%NODE_DIR%;%PATH%"

:: Locate npm (try npm-cli.js first, fallback to calling npm from PATH)
set "NPM_CLI=%NODE_DIR%\node_modules\npm\bin\npm-cli.js"
set "USE_NPM_CLI=1"
if not exist "%NPM_CLI%" (
    set "USE_NPM_CLI=0"
    where npm >nul 2>&1
    if %errorlevel% neq 0 (
        echo  [ERROR] npm not found. Install Node.js from https://nodejs.org
        pause & exit /b 1
    )
)

echo  [OK] Node   : %NODE%
if "%USE_NPM_CLI%" == "1" (
    echo  [OK] npm    : %NPM_CLI%
    set "NPM_EXEC="%NODE%" "%NPM_CLI%""
) else (
    echo  [OK] npm    : found in PATH
    set "NPM_EXEC=call npm"
)

:: ── Install Python deps if needed ─────────────────────────────────────────────
echo.
echo  Checking Python dependencies...
"%PYTHON%" -m pip show fastapi >nul 2>&1
if %errorlevel% neq 0 (
    echo  Installing Python packages...
    "%PYTHON%" -m pip install -r "%BACKEND%\requirements.txt" --quiet
    if %errorlevel% neq 0 (
        echo  [ERROR] pip install failed. Check your internet connection.
        pause & exit /b 1
    )
    echo  [OK] Python packages installed.
) else (
    echo  [OK] Python packages already installed.
)

:: ── Install Node deps if needed ───────────────────────────────────────────────
echo.
echo  Checking Node.js dependencies...
if not exist "%FRONTEND%\node_modules" (
    echo  Installing Node packages (first time, may take a minute)...
    pushd "%FRONTEND%"
    %NPM_EXEC% install --silent
    if %errorlevel% neq 0 (
        echo  [ERROR] npm install failed.
        popd & pause & exit /b 1
    )
    popd
    echo  [OK] Node packages installed.
) else (
    echo  [OK] Node packages already installed.
)

:: ── Kill any previous instances ───────────────────────────────────────────────
echo.
echo  Stopping any previous server instances...
taskkill /f /fi "WINDOWTITLE eq BaseCamp Backend" >nul 2>&1
taskkill /f /fi "WINDOWTITLE eq BaseCamp Frontend" >nul 2>&1

:: ── Start Backend ─────────────────────────────────────────────────────────────
echo.
echo  Starting Backend  (http://127.0.0.1:8000) ...
start "BaseCamp Backend" /D "%BACKEND%" cmd /k ^
    ""title BaseCamp Backend && color 0B && "%PYTHON%" -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload""

:: Small delay so backend registers before frontend starts
timeout /t 2 /nobreak >nul

:: ── Start Frontend ────────────────────────────────────────────────────────────
echo  Starting Frontend (https://localhost:5174)  ...
start "BaseCamp Frontend" /D "%FRONTEND%" cmd /k ^
    ""title BaseCamp Frontend && color 0D && set PATH=%NODE_DIR%;%PATH% && %NPM_EXEC% run dev""

:: ── Wait then open browser ────────────────────────────────────────────────────
echo.
echo  Waiting for servers to be ready...
timeout /t 4 /nobreak >nul
echo  Opening browser...
start "" "https://localhost:5174"

echo.
echo  ==========================================
echo   Both servers are running!
echo   Backend  : http://127.0.0.1:8000
echo   Frontend : https://localhost:5174
echo   API Docs : http://127.0.0.1:8000/docs
echo  ==========================================
echo.
echo  Close the Backend / Frontend windows to stop the servers.
echo  Press any key to close this launcher window...
pause >nul
