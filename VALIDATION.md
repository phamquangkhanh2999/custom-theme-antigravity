# Xác minh bản 1.3.0

Bản phát hành chuẩn hóa cách build/chạy/cài và đóng gói bản giao diện 1.2.4 đã chọn. Runtime dùng Node 22+, không cần npm install. Python 3.10+ chỉ cần khi build lại.

## Kiểm tra local

- Local Linux: **35/35 kiểm thử đạt** bằng Chrome thật, Node 24 và Python 3.14; cú pháp JavaScript/JSON/Bash, payload build, browser DOM/CSS, daemon hai trang, đồng bộ/navigation/hot reload, gõ và teardown, Overview, installer đường dẫn đặc biệt.
- ZIP kiểm tra checksum và không chứa cấu hình cá nhân, log, PID hoặc lịch sử Git.
- Chi tiết kết quả local và CI được cập nhật trong quá trình phát hành; không suy diễn kết quả Windows/macOS từ Linux.

## CI đa nền tảng

`.github/workflows/test.yml` chạy trên Ubuntu, macOS, Windows với Node 22, Python 3.12 và Chromium. Workflow build, check, test browser/daemon và parse PowerShell trên Windows. Installer autostart thật và Antigravity desktop thật trên macOS/Windows vẫn cần kiểm tra bằng máy tương ứng.

## Giới hạn

Không cam kết hết mỏi mắt, không bảo đảm FPS trên mọi phần cứng, không coi composition mô phỏng là kiểm thử mọi bộ gõ OS. Native resize recovery là workaround có giới hạn. Xem references/performance-check.md cho mẫu đo Linux trước đây và các giới hạn của nó.
