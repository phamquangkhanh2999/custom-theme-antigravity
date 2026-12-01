# Khắc phục lỗi

## Không thấy Custom theme

1. Kiểm tra `node --version` là 22+.
2. Thoát hẳn Antigravity, mở lại với `--remote-debugging-port=0`. Thêm cờ khi app đã mở thường không có hiệu lực.
3. Chạy `node scripts/start.js` để thấy log ở terminal; hoặc xem `daemon.log` nếu chạy service.
4. Chạy `node scripts/verify_cdp.js` khi app đã tải xong.

File cổng thông thường:

- Windows: `%APPDATA%\Antigravity\DevToolsActivePort`
- macOS: `~/Library/Application Support/Antigravity/DevToolsActivePort`
- Linux: `~/.config/Antigravity/DevToolsActivePort`

Tên thư mục có thể là `antigravity` thường. Có thể đặt `AGY_PORT_FILE` trước khi chạy daemon. Chỉ mở cổng debug trên localhost, không phơi ra mạng ngoài.

## Service không chạy

### macOS

```sh
launchctl print gui/$(id -u)/io.antigravity.custom-theme
bash scripts/install-unix.sh
```

Giữ nguyên thư mục repo và executable Node đã dùng khi cài. Nếu chuyển repo hoặc nâng/xóa Node qua nvm, cài lại.

### Linux

```sh
systemctl --user status antigravity-custom-theme.service
journalctl --user -u antigravity-custom-theme.service -n 40
bash scripts/install-unix.sh
```

Đường dẫn chứa khoảng trắng, `%` hoặc dấu tiếng Việt được xử lý. Cần phiên đăng nhập có user service manager; headless/SSH có thể dùng foreground.

### Windows

Chạy lại PowerShell installer, xem `daemon.log`. VBS launcher được ghi Unicode. Nếu app update làm mất cờ debug, sửa/chạy lại shortcut từ Start Menu. `-NoStartup` chỉ bỏ tạo tự khởi động, daemon vẫn chạy ẩn.

## Đã chạy rồi / stale PID

Chạy `node scripts/process-control.js stop .` rồi `node scripts/start.js`. Công cụ chỉ dừng đúng daemon thuộc thư mục hiện tại. Không tự kill PID nếu không biết nó thuộc tiến trình nào.

## Gõ chậm hoặc bố cục sai

Terra dùng nền phẳng, không blur/glow, không quét theme toàn trang khi gõ. Thử `node scripts/uninstall.js` để đối chiếu với app gốc; nếu app vẫn chậm, kiểm tra tải CPU, extension và file editor lớn. Không mất bản nháp chỉ vì dừng daemon/gỡ style.

Nếu khung native bị giữ ở kích thước cũ, thu cửa sổ khỏi trạng thái phóng to rồi phóng to lại. Theme có một lần phục hồi có điều kiện; không lặp resize liên tục.

## Thay source nhưng không thấy cập nhật

```sh
npm run build
```

Installer ưu tiên payload build sẵn, không build chỉ vì thời gian file đổi khi clone/extract. Có thể dùng `AGY_REBUILD=1` khi chạy installer. Daemon hot reload payload và thay bootstrap cho lần navigation tiếp theo. Không chèn trực tiếp engine/core.js chưa build.
