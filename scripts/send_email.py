import json
import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path

DASHBOARD_FILE = Path("public/data/dashboard_data.json")


def build_html_report(data: dict) -> str:
    meta = data["metadata"]
    top5 = data["leaderboard"][:5]
    recent = data["recent_trades"][:10]

    top5_rows = ""
    for item in top5:
        score_color = "#10b981" if item["timing_score"] >= 70 else "#f59e0b"
        top5_rows += f"""
        <tr>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;font-weight:bold;color:#f59e0b;">#{item['rank']}</td>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;">
                <div style="font-weight:600;color:#ffffff;">{item['investor_name']}</div>
                <div style="font-size:12px;color:#9ca3af;">{item['ticker']} • {item['role']}</div>
            </td>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;text-align:right;color:#e5e7eb;">{item['total_value_billion']:,.1f} tỷ</td>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;text-align:right;color:#10b981;">{item['win_rate']}%</td>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;text-align:right;color:#e5e7eb;">{item['avg_roi_60']:+.1f}%</td>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;text-align:right;font-weight:bold;color:{score_color};">{item['timing_score']}/100</td>
        </tr>
        """

    recent_rows = ""
    for t in recent:
        action_color = "#10b981" if t["trade_type"] == "BUY" else "#ef4444"
        action_label = "MUA RÒNG" if t["trade_type"] == "BUY" else "BÁN RÒNG"
        badge_html = (
            f'<span style="background:#f59e0b22;color:#f59e0b;border:1px solid #f59e0b55;padding:2px 6px;border-radius:4px;font-size:11px;margin-left:6px;">{t["badge"]}</span>'
            if t.get("badge")
            else ""
        )
        recent_rows += f"""
        <tr>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;color:#9ca3af;font-size:12px;">{t['end_date']}</td>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;font-weight:bold;color:#60a5fa;">{t['ticker']}</td>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;color:#ffffff;">
                {t['investor_name']}{badge_html}
                <div style="font-size:12px;color:#9ca3af;">{t['role']}</div>
            </td>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;font-weight:bold;color:{action_color};">{action_label}</td>
            <td style="padding:10px;border-bottom:1px solid #2a2e39;text-align:right;color:#e5e7eb;">{t['value_billion']:,.2f} tỷ</td>
        </tr>
        """

    if not recent_rows:
        recent_rows = '<tr><td colspan="5" style="padding:16px;text-align:center;color:#9ca3af;">Không có giao dịch nội bộ mới hoàn tất trong 7 ngày qua.</td></tr>'

    return f"""
    <html>
    <body style="margin:0;padding:20px;background-color:#0b0e14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e5e7eb;">
      <div style="max-width:720px;margin:0 auto;background-color:#131722;border:1px solid #2a2e39;border-radius:12px;overflow:hidden;">
        <div style="padding:24px;background:linear-gradient(135deg,#131722 0%,#1e293b 100%);border-bottom:1px solid #2a2e39;">
          <h1 style="margin:0;font-size:20px;color:#ffffff;">VN Insider Radar — Báo cáo Giao dịch Nội bộ</h1>
          <p style="margin:6px 0 0;font-size:13px;color:#9ca3af;">Cập nhật tự động lúc {meta['last_updated']} • Tổng {meta['total_trades']} giao dịch / {meta['total_tickers']} mã CK</p>
        </div>
        <div style="padding:20px;">
          <h2 style="font-size:15px;color:#f59e0b;margin:0 0 12px;">TOP 5 CÁ MẬP NHẠY SÓNG (TIMING SCORE CAO NHẤT)</h2>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead>
              <tr style="color:#9ca3af;text-align:left;border-bottom:1px solid #374151;">
                <th style="padding:8px;">Hạng</th>
                <th style="padding:8px;">Nhà đầu tư / Mã CK</th>
                <th style="padding:8px;text-align:right;">Giá trị</th>
                <th style="padding:8px;text-align:right;">Win-rate</th>
                <th style="padding:8px;text-align:right;">ROI T+60</th>
                <th style="padding:8px;text-align:right;">Điểm</th>
              </tr>
            </thead>
            <tbody>{top5_rows}</tbody>
          </table>
          <h2 style="font-size:15px;color:#60a5fa;margin:28px 0 12px;">GIAO DỊCH HOÀN TẤT 7 NGÀY GẦN NHẤT</h2>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead>
              <tr style="color:#9ca3af;text-align:left;border-bottom:1px solid #374151;">
                <th style="padding:8px;">Ngày</th>
                <th style="padding:8px;">Mã</th>
                <th style="padding:8px;">Người thực hiện</th>
                <th style="padding:8px;">Loại</th>
                <th style="padding:8px;text-align:right;">Giá trị</th>
              </tr>
            </thead>
            <tbody>{recent_rows}</tbody>
          </table>
        </div>
      </div>
    </body>
    </html>
    """


def main():
    gmail_user = os.getenv("GMAIL_USER")
    gmail_pass = os.getenv("GMAIL_APP_PASSWORD")
    recipient = os.getenv("RECIPIENT_EMAIL")

    if not all([gmail_user, gmail_pass, recipient]):
        print("[SKIP] Thiếu biến môi trường GMAIL_USER / GMAIL_APP_PASSWORD / RECIPIENT_EMAIL. Bỏ qua gửi email.")
        return

    if not DASHBOARD_FILE.exists():
        print("[ERROR] Không tìm thấy dashboard_data.json.")
        return

    data = json.loads(DASHBOARD_FILE.read_text(encoding="utf-8"))
    html_body = build_html_report(data)

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"[VN Insider Radar] Báo cáo giao dịch nội bộ ngày {data['metadata']['last_updated'][:10]}"
    msg["From"] = f"VN Insider Radar <{gmail_user}>"
    msg["To"] = recipient
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20) as server:
            server.login(gmail_user, gmail_pass)
            server.sendmail(gmail_user, [r.strip() for r in recipient.split(",")], msg.as_string())
        print(f"[SUCCESS] Đã gửi báo cáo email thành công tới {recipient}")
    except Exception as exc:
        print(f"[ERROR] Gửi email thất bại: {exc}")


if __name__ == "__main__":
    main()
