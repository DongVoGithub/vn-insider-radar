# VN Insider Radar

Hệ thống theo dõi giao dịch nội bộ & cổ đông lớn từ Vietstock Finance, chấm điểm Market Timing Score bằng `vnstock`, hiển thị trên Dashboard Dark Mode (TradingView Lightweight Charts) và tự động chạy 100% miễn phí trên GitHub Actions + GitHub Pages.

## Cài đặt nhanh 1-click trên máy cá nhân
- **Windows:** Giải nén và nhấn đúp vào file `auto_setup.bat`
- **macOS / Linux:** Mở Terminal trong thư mục dự án và chạy:
  ```bash
  chmod +x auto_setup.sh && ./auto_setup.sh
  ```

## Đưa lên GitHub để tự chạy 18:00 hằng ngày
1. Tạo 1 repository mới tên `vn-insider-radar` trên GitHub.
2. Push thư mục này lên:
   ```bash
   git init
   git add .
   git commit -m "init: VN Insider Radar"
   git branch -M main
   git remote add origin https://github.com/<USERNAME>/vn-insider-radar.git
   git push -u origin main
   ```
3. Vào **Settings -> Secrets and variables -> Actions**, thêm 3 biến: `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `RECIPIENT_EMAIL`.
4. Vào **Settings -> Pages** -> Source: **GitHub Actions**.
5. Vào **Settings -> Actions -> General** -> Workflow permissions: **Read and write permissions**.
6. Vào tab **Actions** -> bấm **Run workflow** để chạy ngay lập tức.
