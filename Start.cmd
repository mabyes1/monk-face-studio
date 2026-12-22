@echo off
setlocal
cd /d "%~dp0"
set "OPENBLAS_NUM_THREADS=1"
if not exist ".venv\Scripts\python.exe" (
  where uv >nul 2>&1
  if errorlevel 1 (
    echo Please install uv first. See README.md for setup instructions.
    echo winget install --id astral-sh.uv -e
    goto failed
  )
  uv venv --python 3.13 .venv || goto failed
)
if not exist ".venv\studio-ready" (
  uv pip install --python ".venv\Scripts\python.exe" -r requirements.txt || goto failed
  echo installed>.venv\studio-ready
)
".venv\Scripts\python.exe" -X utf8 -B photo_atelier.py %*
if errorlevel 1 goto failed
exit /b 0
:failed
pause
exit /b 1
