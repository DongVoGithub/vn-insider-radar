@echo off
chcp 65001 >nul
echo ===================================================
echo   VN INSIDER RADAR - TU DONG CAI DAT (WINDOWS)
echo ===================================================

echo.
echo [1/4] Khoi tao moi truong Python...
python -m venv .venv
call .venv\Scripts\activate.bat
pip install -r requirements.txt

echo.
echo [2/4] Chay Data Pipeline tao du lieu moi nhat...
python scripts/fetch_vietstock.py
python scripts/analyze_timing.py

echo.
echo [3/4] Cai dat thu vien Frontend (Node.js)...
call npm install

echo.
echo [4/4] Hoan tat cai dat!
set /p RUN_DEV="Ban co muon mo Web Dashboard ngay bay gio khong? (y/n): "
if /i "%RUN_DEV%"=="y" (
    call npm run dev
)
pause
