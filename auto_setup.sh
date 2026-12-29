#!/usr/bin/env bash
set -e

echo "==================================================="
echo "  VN INSIDER RADAR - TU DONG CAI DAT (MAC/LINUX)"
echo "==================================================="

echo ""
echo "[1/4] Khoi tao moi truong Python..."
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

echo ""
echo "[2/4] Chay Data Pipeline tao du lieu moi nhat..."
python scripts/fetch_vietstock.py
python scripts/analyze_timing.py

echo ""
echo "[3/4] Cai dat thu vien Frontend (Node.js)..."
npm install

echo ""
echo "[4/4] Hoan tat cai dat!"
read -p "Ban co muon mo Web Dashboard ngay bay gio khong? (y/n): " RUN_DEV
if [[ "$RUN_DEV" == "y" || "$RUN_DEV" == "Y" ]]; then
  npm run dev
fi
