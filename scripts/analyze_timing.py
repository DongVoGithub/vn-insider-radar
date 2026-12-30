import json
import math
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd
import requests

CACHE_FILE = Path("data/insider_trades.json")
OUTPUT_FILE = Path("public/data/dashboard_data.json")

ORG_KEYWORDS = [
    "công ty", "tnhh", "cp ", "cổ phần", "quỹ", "fund", "capital",
    "investment", "bank", "ngân hàng", "tập đoàn", "group", "holdings",
    "ltd", "inc", "tổ chức", "chứng khoán", "bảo hiểm", "manage",
]


def classify_entity(name: str, role: str) -> str:
    text = f"{name} {role}".lower()
    return "ORGANIZATION" if any(kw in text for kw in ORG_KEYWORDS) else "INDIVIDUAL"


def _format_ohlcv(df: pd.DataFrame) -> pd.DataFrame:
    for col in ["open", "high", "low", "close"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    if df["close"].median() < 1000:
        for col in ["open", "high", "low", "close"]:
            df[col] = df[col] * 1000.0
    df["volume"] = pd.to_numeric(df["volume"], errors="coerce").fillna(0)
    df = df.dropna(subset=["close"]).sort_values("time").drop_duplicates("time")
    return df[["time", "open", "high", "low", "close", "volume"]].reset_index(drop=True)


def fetch_stock_history(ticker: str, start_date: str, end_date: str) -> pd.DataFrame:
    """Lấy giá lịch sử thực tế đã điều chỉnh từ DNSE -> VNDirect -> Yahoo Finance."""
    start_ts = int(datetime.strptime(start_date, "%Y-%m-%d").timestamp())
    end_ts = int(datetime.strptime(end_date, "%Y-%m-%d").timestamp()) + 86400
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

    # Nguồn 1 & 2: API biểu đồ công khai của DNSE và VNDirect
    udf_sources = [
        (
            "DNSE",
            "https://services.entrade.com.vn/chart-api/v2/ohlcs/stock",
            {"from": start_ts, "to": end_ts, "symbol": ticker, "resolution": "1D"},
        ),
        (
            "VNDirect",
            "https://dchart-api.vndirect.com.vn/dchart/history",
            {"from": start_ts, "to": end_ts, "symbol": ticker, "resolution": "D"},
        ),
    ]

    for name, url, params in udf_sources:
        try:
            resp = requests.get(url, params=params, headers=headers, timeout=15)
            if resp.status_code == 200:
                data = resp.json()
                if data.get("t") and data.get("c"):
                    df = pd.DataFrame(
                        {
                            "time": (pd.to_datetime(data["t"], unit="s") + pd.Timedelta(hours=7)).strftime("%Y-%m-%d"),
                            "open": data["o"],
                            "high": data["h"],
                            "low": data["l"],
                            "close": data["c"],
                            "volume": data["v"],
                        }
                    )
                    df = _format_ohlcv(df)
                    if not df.empty:
                        print(f"[INFO] {ticker}: Giá thật từ {name} ({len(df)} phiên, gần nhất: {df['close'].iloc[-1]:,.0f} VNĐ)")
                        return df
        except Exception as exc:
            print(f"[WARN] {name} lỗi với {ticker}: {exc}")

    # Nguồn 3: Yahoo Finance ({ticker}.VN) - luôn mở cho IP quốc tế của GitHub Actions
    try:
        yf_url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}.VN"
        resp = requests.get(
            yf_url,
            params={"period1": start_ts, "period2": end_ts, "interval": "1d"},
            headers=headers,
            timeout=15,
        )
        if resp.status_code == 200:
            res = resp.json()["chart"]["result"][0]
            ts_list = res.get("timestamp", [])
            quote = res["indicators"]["quote"][0]
            if ts_list and quote.get("close"):
                df = pd.DataFrame(
                    {
                        "time": (pd.to_datetime(ts_list, unit="s") + pd.Timedelta(hours=7)).strftime("%Y-%m-%d"),
                        "open": quote["open"],
                        "high": quote["high"],
                        "low": quote["low"],
                        "close": quote["close"],
                        "volume": quote["volume"],
                    }
                )
                df = _format_ohlcv(df)
                if not df.empty:
                    print(f"[INFO] {ticker}: Giá thật từ Yahoo Finance ({len(df)} phiên, gần nhất: {df['close'].iloc[-1]:,.0f} VNĐ)")
                    return df
    except Exception as exc:
        print(f"[WARN] Yahoo Finance lỗi với {ticker}: {exc}")

    print(f"[WARN] Tất cả nguồn giá thật đều lỗi cho {ticker}, tạm dùng giá mô phỏng.")
    return generate_synthetic_prices(ticker, start_date, end_date)


def generate_synthetic_prices(ticker: str, start_date: str, end_date: str) -> pd.DataFrame:
    seed = sum(ord(c) for c in ticker)
    rng = np.random.default_rng(seed)
    dates = pd.bdate_range(start=start_date, end=end_date)

    base_map = {
        "FPT": 110000, "HPG": 26500, "MWG": 52000,
        "SSI": 29000, "TCB": 22500, "VHM": 42000,
    }
    price = float(base_map.get(ticker, 30000))
    rows = []
    for dt in dates:
        drift = 0.0006 if ticker in ("FPT", "TCB", "HPG") else 0.0002
        shock = rng.normal(drift, 0.017)
        open_p = price
        close_p = max(5000.0, open_p * (1 + shock))
        high_p = max(open_p, close_p) * (1 + abs(rng.normal(0, 0.008)))
        low_p = min(open_p, close_p) * (1 - abs(rng.normal(0, 0.008)))
        vol = int(rng.integers(1_500_000, 12_000_000))
        rows.append(
            {
                "time": dt.strftime("%Y-%m-%d"),
                "open": round(open_p, 0),
                "high": round(high_p, 0),
                "low": round(low_p, 0),
                "close": round(close_p, 0),
                "volume": vol,
            }
        )
        price = close_p
    return pd.DataFrame(rows)


def compute_trade_roi(trade: dict, price_df: pd.DataFrame):
    if price_df.empty:
        return None

    dates = price_df["time"].tolist()
    closes = price_df["close"].tolist()
    end_date = trade["end_date"]

    idx_0 = None
    for i, d in enumerate(dates):
        if d >= end_date:
            idx_0 = i
            break
    if idx_0 is None:
        idx_0 = len(dates) - 1

    p0 = float(closes[idx_0])
    if p0 <= 0:
        return None

    def get_roi(offset: int):
        target_idx = min(idx_0 + offset, len(dates) - 1)
        is_mature = (idx_0 + offset) <= (len(dates) - 1)
        p_t = float(closes[target_idx])
        if trade["trade_type"] == "BUY":
            roi = ((p_t - p0) / p0) * 100.0
        else:
            roi = ((p0 - p_t) / p0) * 100.0
        return round(roi, 2), is_mature

    roi_15, m15 = get_roi(15)
    roi_30, m30 = get_roi(30)
    roi_60, m60 = get_roi(60)

    value_vnd = float(trade["executed_volume"]) * p0
    value_billion = round(value_vnd / 1e9, 2)

    return {
        **trade,
        "investor_key": f"{trade['investor_name']} - {trade['ticker']}",
        "entity_type": classify_entity(trade["investor_name"], trade["role"]),
        "t0_date": dates[idx_0],
        "p0": round(p0, 0),
        "value_vnd": round(value_vnd, 0),
        "value_billion": value_billion,
        "roi_15": roi_15,
        "roi_30": roi_30,
        "roi_60": roi_60,
        "is_mature_60": m60,
        "is_win": roi_60 > 0 if m60 else roi_30 > 0,
    }


def calculate_timing_score(trades: list) -> dict:
    n = len(trades)
    total_vol = sum(t["executed_volume"] for t in trades)
    total_val_vnd = sum(t["value_vnd"] for t in trades)
    total_val_bn = round(total_val_vnd / 1e9, 2)

    wins = sum(1 for t in trades if t["is_win"])
    win_rate = round((wins / n) * 100.0, 1) if n > 0 else 0.0

    avg_roi_15 = round(sum(t["roi_15"] for t in trades) / n, 2)
    avg_roi_30 = round(sum(t["roi_30"] for t in trades) / n, 2)
    avg_roi_60 = round(sum(t["roi_60"] for t in trades) / n, 2)

    blended_roi = 0.4 * avg_roi_30 + 0.6 * avg_roi_60
    roi_norm = max(0.0, min(100.0, ((blended_roi + 25.0) / 60.0) * 100.0))

    val_score = 0.0
    if total_val_bn > 0:
        val_score = max(0.0, min(100.0, (math.log10(max(total_val_bn, 0.5) + 1) / math.log10(501)) * 100.0))

    raw_score = 0.40 * win_rate + 0.40 * roi_norm + 0.20 * val_score
    confidence = 1.0 if (n >= 2 or total_val_bn >= 10.0) else 0.85
    final_score = round(max(0.0, min(100.0, raw_score * confidence)), 1)

    return {
        "total_trades": n,
        "buy_count": sum(1 for t in trades if t["trade_type"] == "BUY"),
        "sell_count": sum(1 for t in trades if t["trade_type"] == "SELL"),
        "total_volume": total_vol,
        "total_value_billion": total_val_bn,
        "win_rate": win_rate,
        "avg_roi_15": avg_roi_15,
        "avg_roi_30": avg_roi_30,
        "avg_roi_60": avg_roi_60,
        "timing_score": final_score,
    }


def main():
    if not CACHE_FILE.exists():
        raise FileNotFoundError(f"Không tìm thấy {CACHE_FILE}. Hãy chạy fetch_vietstock.py trước.")

    raw_trades = json.loads(CACHE_FILE.read_text(encoding="utf-8"))
    clean_trades = [t for t in raw_trades if t.get("executed_volume", 0) > 0]

    tickers = sorted({t["ticker"] for t in clean_trades})
    start_date = (datetime.now() - timedelta(days=420)).strftime("%Y-%m-%d")
    end_date = datetime.now().strftime("%Y-%m-%d")

    price_dfs = {}
    price_series_export = {}

    print(f"[INFO] Đang tải lịch sử giá cho {len(tickers)} mã cổ phiếu: {', '.join(tickers)}")
    for ticker in tickers:
        df = fetch_stock_history(ticker, start_date, end_date)
        price_dfs[ticker] = df
        price_series_export[ticker] = df.to_dict(orient="records")

    enriched_trades = []
    for t in clean_trades:
        res = compute_trade_roi(t, price_dfs[t["ticker"]])
        if res:
            enriched_trades.append(res)

    grouped = {}
    for t in enriched_trades:
        grouped.setdefault(t["investor_key"], []).append(t)

    leaderboard = []
    for key, t_list in grouped.items():
        metrics = calculate_timing_score(t_list)
        sample = t_list[0]
        leaderboard.append(
            {
                "investor_key": key,
                "investor_name": sample["investor_name"],
                "ticker": sample["ticker"],
                "role": sample["role"],
                "entity_type": sample["entity_type"],
                **metrics,
                "latest_trade_date": max(x["end_date"] for x in t_list),
            }
        )

    leaderboard.sort(key=lambda x: (x["timing_score"], x["total_value_billion"]), reverse=True)

    rank_lookup = {}
    for idx, item in enumerate(leaderboard, start=1):
        item["rank"] = idx
        rank_lookup[item["investor_key"]] = {
            "rank": idx,
            "timing_score": item["timing_score"],
            "win_rate": item["win_rate"],
        }

    cutoff_7d = (datetime.now() - timedelta(days=7)).strftime("%Y-%m-%d")
    recent_trades = []
    for t in sorted(enriched_trades, key=lambda x: x["end_date"], reverse=True):
        if t["end_date"] >= cutoff_7d:
            hist = rank_lookup.get(t["investor_key"], {})
            rank = hist.get("rank")
            score = hist.get("timing_score", 0)
            badge = None
            if rank and rank <= 3:
                badge = f"Top #{rank} Cá mập"
            elif score >= 75:
                badge = f"Nhạy sóng ({score}đ)"
            recent_trades.append(
                {
                    **t,
                    "historical_rank": rank,
                    "historical_score": score,
                    "badge": badge,
                }
            )

    dashboard_payload = {
        "metadata": {
            "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S UTC+7"),
            "total_trades": len(enriched_trades),
            "total_investors": len(leaderboard),
            "total_tickers": len(tickers),
            "recent_7d_count": len(recent_trades),
        },
        "leaderboard": leaderboard,
        "recent_trades": recent_trades,
        "all_trades": enriched_trades,
        "price_series": price_series_export,
    }

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_FILE.write_text(
        json.dumps(dashboard_payload, ensure_ascii=False), encoding="utf-8"
    )
    print(f"[SUCCESS] Đã xuất dữ liệu dashboard tại {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
