import json
import re
import time
from datetime import datetime, timedelta
from pathlib import Path

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

DATA_DIR = Path("data")
CACHE_FILE = DATA_DIR / "insider_trades.json"

CAFEF_API = "https://s.cafef.vn/Ajax/PageNew/DataHistory/GDCoDong.ashx"
TCBS_API = "https://apipubaws.tcbs.com.vn/tcanalysis/v1/company/{ticker}/insider-dealing"

TOP_TICKERS = [
    "FPT", "HPG", "MWG", "SSI", "TCB", "VHM", "VIC", "VNM", "VCB", "BID",
    "CTG", "MBB", "ACB", "VPB", "STB", "HDB", "VIB", "TPB", "SHB", "MSN",
    "GAS", "PLX", "POW", "GVR", "SAB", "VJC", "VRE", "BVH", "VND", "VCI",
    "HCM", "SHS", "DIG", "DXG", "NVL", "PDR", "KDH", "NLG", "DGC", "PNJ",
]

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8",
}


def create_session() -> requests.Session:
    session = requests.Session()
    retries = Retry(
        total=3,
        backoff_factor=1.5,
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=["GET", "POST"],
    )
    adapter = HTTPAdapter(max_retries=retries)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    session.headers.update(HEADERS)
    return session


def parse_date(raw_date) -> str | None:
    if not raw_date:
        return None
    s = str(raw_date).strip()
    match = re.search(r"/Date\((-?\d+)", s)
    if match:
        ts = int(match.group(1)) / 1000.0
        return (datetime.utcfromtimestamp(ts) + timedelta(hours=7)).strftime("%Y-%m-%d")
    s_clean = s[:10]
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(s_clean, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def to_float(val) -> float:
    if val is None or val == "":
        return 0.0
    try:
        return float(str(val).replace(",", "").strip())
    except ValueError:
        return 0.0


def fetch_from_cafef(pages: int = 12, page_size: int = 50) -> list[dict]:
    """Nguồn 1: Lấy giao dịch nội bộ & cổ đông lớn toàn thị trường từ CafeF."""
    session = create_session()
    session.headers.update({"Referer": "https://s.cafef.vn/lich-su-giao-dich-noi-bo.chn"})
    records = []
    cutoff_date = (datetime.now() - timedelta(days=365)).strftime("%Y-%m-%d")

    for page in range(1, pages + 1):
        try:
            params = {
                "Symbol": "",
                "StartDate": "",
                "EndDate": "",
                "PageIndex": page,
                "PageSize": page_size,
            }
            resp = session.get(CAFEF_API, params=params, timeout=20)
            if resp.status_code != 200:
                print(f"[WARN] CafeF trang {page} trả về HTTP {resp.status_code}")
                break

            payload = resp.json()
            data_block = payload.get("Data", payload)
            rows = data_block.get("Data", []) if isinstance(data_block, dict) else data_block
            if not rows or not isinstance(rows, list):
                break

            stop_paging = False
            for row in rows:
                real_buy = to_float(row.get("RealBuyVolume") or row.get("BuyVolume"))
                real_sell = to_float(row.get("RealSellVolume") or row.get("SellVolume"))
                executed_vol = real_buy if real_buy > 0 else real_sell

                # Bỏ qua các lệnh mới chỉ "Đăng ký" (khối lượng thực hiện thực tế = 0)
                if executed_vol <= 0:
                    continue

                trade_type = "BUY" if real_buy >= real_sell else "SELL"
                end_dt = parse_date(
                    row.get("RealEndDate")
                    or row.get("DateEnd")
                    or row.get("DateUpdate")
                    or row.get("PublishedDate")
                )
                if not end_dt:
                    continue
                if end_dt < cutoff_date:
                    stop_paging = True
                    continue

                ticker = str(row.get("Stock") or row.get("Symbol") or "").strip().upper()
                if len(ticker) != 3 or not ticker.isalnum():
                    continue

                name = str(row.get("TransactionMan") or row.get("Name") or "").strip()
                role = str(
                    row.get("TransactionManPosition")
                    or row.get("Position")
                    or "Cổ đông nội bộ / Cổ đông lớn"
                ).strip()
                if not name:
                    continue

                records.append(
                    {
                        "id": f"{ticker}_{name}_{end_dt}_{trade_type}_{int(executed_vol)}",
                        "ticker": ticker,
                        "investor_name": name,
                        "role": role,
                        "trade_type": trade_type,
                        "executed_volume": int(executed_vol),
                        "end_date": end_dt,
                        "status": "COMPLETED",
                        "source": "CAFEF",
                    }
                )

            if stop_paging:
                break
            time.sleep(0.4)
        except Exception as exc:
            print(f"[WARN] Lỗi khi cào CafeF trang {page}: {exc}")
            break

    return records


def fetch_from_tcbs() -> list[dict]:
    """Nguồn 2 (dự phòng): Lấy giao dịch nội bộ thật từ TCBS AWS API cho 40 mã lớn."""
    session = create_session()
    records = []
    cutoff_date = (datetime.now() - timedelta(days=365)).strftime("%Y-%m-%d")

    for ticker in TOP_TICKERS:
        try:
            url = TCBS_API.format(ticker=ticker)
            resp = session.get(url, params={"page": 0, "size": 15}, timeout=15)
            if resp.status_code != 200:
                continue
            rows = resp.json()
            if not isinstance(rows, list):
                continue

            for row in rows:
                qty = abs(to_float(row.get("dealQuantity")))
                if qty <= 0:
                    continue
                end_dt = parse_date(row.get("dealAnnounceDate"))
                if not end_dt or end_dt < cutoff_date:
                    continue

                action_raw = str(row.get("dealAction") or "").lower()
                if "mua" in action_raw or action_raw == "0":
                    trade_type = "BUY"
                elif "bán" in action_raw or "ban" in action_raw or action_raw == "1":
                    trade_type = "SELL"
                else:
                    trade_type = "BUY" if to_float(row.get("dealQuantity")) > 0 else "SELL"

                name = str(
                    row.get("insiderName")
                    or row.get("traderName")
                    or row.get("name")
                    or f"Nội bộ {ticker}"
                ).strip()
                role = str(
                    row.get("position")
                    or row.get("dealMethod")
                    or "Cổ đông nội bộ"
                ).strip()

                records.append(
                    {
                        "id": f"{ticker}_{name}_{end_dt}_{trade_type}_{int(qty)}",
                        "ticker": ticker,
                        "investor_name": name,
                        "role": role,
                        "trade_type": trade_type,
                        "executed_volume": int(qty),
                        "end_date": end_dt,
                        "status": "COMPLETED",
                        "source": "TCBS",
                    }
                )
            time.sleep(0.15)
        except Exception:
            continue

    return records


def merge_and_save(new_records: list[dict], is_real_data: bool) -> list[dict]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    existing = []
    if CACHE_FILE.exists():
        try:
            existing = json.loads(CACHE_FILE.read_text(encoding="utf-8"))
        except Exception:
            existing = []

    # Tự động loại bỏ dữ liệu mẫu cũ (không có trường 'source') ngay khi đã có dữ liệu thật
    if is_real_data:
        existing = [x for x in existing if x.get("source") in ("CAFEF", "TCBS", "VIETSTOCK")]

    cutoff_keep = (datetime.now() - timedelta(days=400)).strftime("%Y-%m-%d")
    merged_map = {item["id"]: item for item in existing if item.get("end_date", "") >= cutoff_keep}
    for item in new_records:
        merged_map[item["id"]] = item

    merged_list = sorted(merged_map.values(), key=lambda x: x["end_date"], reverse=True)
    CACHE_FILE.write_text(json.dumps(merged_list, ensure_ascii=False, indent=2), encoding="utf-8")
    return merged_list


def main():
    print("[INFO] Bắt đầu thu thập giao dịch nội bộ thật từ CafeF...")
    records = fetch_from_cafef(pages=12, page_size=50)
    is_real = len(records) > 0

    if not records:
        print("[WARN] CafeF không phản hồi, chuyển sang nguồn dự phòng TCBS (40 mã lớn)...")
        records = fetch_from_tcbs()
        is_real = len(records) > 0

    if not records:
        print("[ERROR] Cả CafeF và TCBS đều không lấy được dữ liệu, giữ nguyên cache hiện tại.")
        return

    tickers_count = len({r["ticker"] for r in records})
    print(f"[INFO] Thu thập thành công {len(records)} giao dịch thật của {tickers_count} mã cổ phiếu.")
    final_data = merge_and_save(records, is_real_data=is_real)
    print(f"[SUCCESS] Tổng số giao dịch thật trong cache: {len(final_data)} -> {CACHE_FILE}")


if __name__ == "__main__":
    main()
