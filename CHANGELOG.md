# 1.3.0 — 2026-12-01

- Phát hành vào custom-theme-antigravity với source, payload build sẵn và hướng dẫn riêng Windows/macOS/Linux.
- Thêm launcher Node thống nhất, tự tạo cấu hình Terra Amber lần đầu; không ghi đè cấu hình cá nhân.
- Build/test/check/package commands chạy đa nền tảng; lockfile và CI Ubuntu/macOS/Windows.
- Installer không ép người dùng cài Python chỉ vì timestamp payload đổi sau clone.
- Giữ attribution MIT của upstream và các kiểm thử hồi quy đã có.

# 1.2.4 — 2026-12-01

- Terra Amber: tăng phân tách card/nền bằng nền card sáng hơn và viền vàng đất mảnh; tăng nhẹ màu nhấn tiêu đề.
- Giữ cỡ chữ 16 px, bề mặt phẳng, không bóng/glow/animation mới. Tương phản chữ chính trên card khoảng 9,9:1.

# 1.2.3 — 2026-12-01

- Nâng sáng nền Terra Amber và tăng tương phản nhãn phụ.
- Chữ nội dung/Markdown 16 px, code block 15 px; giữ bố cục gọn, nền phẳng, không glow.

# 1.2.2 — 2026-12-01

- Terra Amber: code block 14 px và inline code 0,92 em để dễ đọc; giữ nguyên cỡ chữ nội dung 15 px, nền phẳng và bố cục compact.
- Đo hiệu năng bật/tắt theme trên hội thoại 100 đoạn: không có long task trên 50 ms trong mẫu, frame p95 16,8 ms ở cả hai chế độ. Không coi số đo này là bảo đảm trên mọi phần cứng hoặc bộ gõ.

# 1.2.1 — 2026-12-01

- Terra Amber chuyển sang bề mặt phẳng: bỏ nền loang, glow và bóng trang trí, ô nhập chỉ còn viền đơn.
- Giữ màu đất nhẹ, giảm sắc vàng trong chữ.
- Thu hẹp phạm vi biến chiều rộng vào cột chat/composer; không áp lên layout/tab toàn ứng dụng.
- Trên pane rộng, dùng khoảng chừa native của Overview để không che chữ; pane hẹp giữ bố cục responsive.

# 1.2.0 — 2026-12-01

- Thêm Terra Amber: nền cacao, chữ be, nhấn vàng đồng/cam đất, không live blur hoặc animation bố cục.
- Terra Amber dùng cột chat tối đa 1120 px, padding 14 × 16 px, dòng 1,6 và khoảng cách gọn.
- Giữ nguyên Midnight Obsidian và WLOP Cosmic để có thể đổi lại.

# 1.1.1 — 2026-12-01

- Midnight Obsidian: bỏ sọc accent dài; card bo 18 px, viền dịu và đệm thoáng.
- Inline code dùng màu trung tính, giảm nền/viền dạng nhãn để câu trả lời dài ít rối.
- Bỏ họa tiết góc ở theme không có ornament; giảm bóng ngoài bubble.
- Ô nhập sync đồng bộ navy, giữ các tối ưu gõ và giới hạn animation.

# 1.1.0 — 2026-12-01

- Hợp nhất các bản sửa khung Electron, typing lag, cleanup và kiểu chữ chat.
- Không quét toàn trang khi gõ trong Lexical/composer hoặc khi stream nội dung câu trả lời.
- Không tự bấm các nút Working/Thought của ứng dụng.
- Chuẩn hóa cấu hình trước khi render/lưu; dùng chung schema cho engine và daemon.
- Đồng bộ nhiều trang không phản hồi vòng lặp; lưu file nguyên tử và đọc lại cấu hình chỉnh ngoài.
- Bootstrap chờ DOM, thay đăng ký navigation khi hot reload, giữ cấu hình mới nhất khi trang đang tải.
- Nhận preset mới sau build; giữ cơ chế gỡ bỏ và vòng đời kết nối có timeout.
- Hủy callback ảnh cũ theo vòng đời và thế hệ; giới hạn cache blur.
- Menu Overview rõ chữ hơn, nền đồng bộ, hover/focus có kiểm thử.
- Cài đặt hỗ trợ đường dẫn có khoảng trắng/ký tự đặc biệt; launcher Windows dùng Unicode.
- Không đưa cấu hình cá nhân, log, PID hoặc lịch sử Git vào gói phát hành.
