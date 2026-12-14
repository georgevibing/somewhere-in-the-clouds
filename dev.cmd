@echo off
rem The monorepo's one entry point on Windows: dev help (PowerShell: .\dev help). See tools/dev.py.
where py >nul 2>&1 && (py -3 "%~dp0tools\dev.py" %* & exit /b)
python "%~dp0tools\dev.py" %*
