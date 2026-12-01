# Custom Theme for Antigravity

Theme giao diện Antigravity với **Terra Amber**: nâu đất ấm, card rõ, chữ nội dung 16 px, code 15 px, nền phẳng, không glow hay bóng trang trí. Có thêm Midnight Obsidian và WLOP Cosmic. Đổi theme trực tiếp bằng nút **Custom theme** ở sidebar.

Bộ này chạy bằng daemon CDP cục bộ, không sửa binary Antigravity. Gói gồm source, payload build sẵn, cài/gỡ đa nền tảng, cấu hình mẫu và kiểm thử.

## Bắt đầu nhanh

Cài **Node.js 22 trở lên**, Git và Antigravity. Nếu chỉ chạy bản đã build, không cần Python hay `npm install`.

```sh
git clone https://github.com/phamquangkhanh2999/custom-theme-antigravity.git
cd custom-theme-antigravity
node --version
node scripts/start.js
```

**Trước khi chạy daemon**, mở Antigravity với `--remote-debugging-port=0`; xem cách mở ứng dụng bên dưới. `node scripts/start.js` chạy ở foreground, giữ cửa sổ terminal mở. Nhấn Ctrl+C để dừng daemon. Lần đầu sẽ tạo `theme_config.json` từ file mẫu Terra Amber; không chép đè cấu hình đã có.

## Windows

1. Cài Node.js 22+ và đóng hẳn Antigravity nếu đang chạy (kể cả biểu tượng khay hệ thống).
2. Mở PowerShell tại thư mục repo, chạy:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-win.ps1
```

Installer tạo launcher chạy ẩn và shortcut Startup, hỗ trợ đường dẫn có dấu. Nó thêm cờ debug vào shortcut Antigravity tìm thấy trong Desktop/Start Menu/Startup/Taskbar. Mở lại Antigravity từ shortcut đã sửa. Nếu pin taskbar cũ vẫn không có cờ, bỏ pin và pin lại từ Start Menu.

Nếu không dùng shortcut, chạy executable ở đúng vị trí cài trên máy:

```powershell
& 'C:\path\to\Antigravity.exe' --remote-debugging-port=0
```

Dùng `-NoStartup` nếu chỉ muốn chạy daemon ẩn cho phiên hiện tại. Không cần quyền Administrator.

## macOS

1. Cài Node.js 22+; thoát hoàn toàn Antigravity bằng **Cmd+Q**.
2. Mở ứng dụng với cổng debug:

```sh
open -a Antigravity --args --remote-debugging-port=0
```

3. Trong thư mục repo:

```sh
bash scripts/install-unix.sh
```

Installer tạo LaunchAgent `~/Library/LaunchAgents/io.antigravity.custom-theme.plist`. Giữ repo ở vị trí cố định. Nếu dùng Node từ nvm và sau đó xóa phiên bản Node đó, chạy lại installer để cập nhật đường dẫn.

## Linux

Thoát hẳn Antigravity rồi mở executable đúng với bản cài của bạn:

```sh
antigravity --remote-debugging-port=0
# Một số bản cài đặt dùng lệnh antigravity-ide.
bash scripts/install-unix.sh
```

Installer dùng systemd user nếu có; nếu không, chạy nền bằng nohup. Muốn tự giữ cờ debug, thêm nó vào dòng `Exec=` của launcher `.desktop` đang dùng. Installer này không tự sửa mọi launcher Linux.

```sh
bash scripts/install-unix.sh status
bash scripts/install-unix.sh stop
bash scripts/install-unix.sh --foreground
```

Chế độ `--foreground` dừng service theme cũ trước để tránh hai daemon cạnh tranh.

## Xác minh sau cài

```sh
node scripts/verify_cdp.js
```

Cần thấy `themeActive: true`, preset đang chọn và dòng `PASS`. Với Terra Amber phẳng, `shellBgImagePresent: false` là bình thường. `hasLiveBlurRule` phải là `false`.

Các biến tùy chọn:

- `AGY_PORT_FILE`: đường dẫn file `DevToolsActivePort` nếu profile app nằm nơi khác.
- `AGY_CONFIG_PATH`: đường dẫn cấu hình riêng; thư mục cha cần tồn tại.
- `AGY_REBUILD=1`: yêu cầu installer build lại, cần Python 3.10+.

## Cách dùng

- **Custom theme → Preset**: chọn Terra Amber, Midnight Obsidian hoặc WLOP Cosmic.
- **Input style → Synced**: ô nhập đồng bộ màu preset; Amber Gold là kiểu vàng riêng.
- Import/Export JSON trong Theme Studio để chuyển lựa chọn sang máy khác. Có thể chép `theme_config.json` bằng tay; file này không đưa lên Git.
- Terra dùng cột chat tối đa 1120 px, đệm gọn và chừa vùng Overview khi pane đủ rộng. Chữ nhỏ/lớn tùy màn hình; có thể dùng menu View → Zoom của Antigravity.

Theme hỗ trợ độ dễ đọc, không thay thế kính đúng độ hoặc bảo đảm hết mỏi mắt. Màu hợp sở thích không phải một tác dụng sức khỏe được xác minh.

## Gỡ bỏ hoặc nâng cấp

```sh
node scripts/uninstall.js
```

Gỡ tự khởi động, dừng đúng daemon và dọn theme khỏi trang CDP kết nối được. Không xóa chat, source hoặc cấu hình. Nếu app đang đóng, giao diện mặc định trở lại ở lần mở sau.

Để nâng cấp:

```sh
git pull --ff-only
# Windows: chạy lại install-win.ps1
# macOS/Linux:
bash scripts/install-unix.sh
```

Cấu hình cá nhân được giữ. Nếu bạn đã sửa source/preset, commit hoặc sao lưu trước khi pull.

## Build, test và đóng gói

Chỉ người phát triển mới cần Python **3.10+** và dependency kiểm thử:

```sh
npm ci
npx playwright install chromium
npm run build
npm run check
npm test
npm run release
```

`npm run build` tự tìm `python3`/`python` hoặc Windows `py -3`. Pillow là tùy chọn khi nén ảnh. ZIP và SHA-256 được tạo dưới `release/`, không chứa cấu hình cá nhân, log, PID hay thư mục Git. Payload build sẵn được theo dõi trong Git để clone là có thể chạy.

Xem [khắc phục lỗi](docs/TROUBLESHOOTING.md), [kiểm thử và giới hạn](VALIDATION.md), [schema preset](references/theme-schema.md), [ghi nhận thay đổi](CHANGELOG.md).

## Tình trạng nền tảng

- Linux: đã dùng trực tiếp trên Antigravity, có browser/daemon end-to-end tests.
- Windows/macOS: có installer và CI matrix; **không coi là đã xác minh chạy thật cho đến khi workflow trên repo báo đạt**. CI kiểm thử browser/daemon và parse installer, không thay thế thử trên desktop Antigravity thật.
- Runtime không cần npm dependencies; Playwright chỉ dùng khi phát triển/kiểm thử.

Nguồn gốc và giấy phép: [NOTICE](NOTICE.md), [MIT](LICENSE).
