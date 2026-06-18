# Neon Velocity - 3-Lane Dodge & RP2040 LED Link

**Neon Velocity** là một dự án kết hợp giữa trò chơi Web chạy bằng đồ họa HTML5 Canvas và mạch vi điều khiển **RP2040 (Raspberry Pi Pico / Pico 2)** thông qua **Web Serial API**. Trò chơi mang phong cách tối Cyberpunk hiện đại, mang lại trải nghiệm tương tác phần cứng thời gian thực độc đáo.

---

## 🎮 Tính năng của Trò chơi

1. **Lối chơi 3 làn đường**: Điều khiển xe né tránh các mũi tên năng lượng di chuyển nhanh dọc theo 3 làn đường nằm ngang.
2. **Cơ chế điều khiển**:
   - Nhấn **A** (hoặc **W**, phím **Mũi tên lên**): Chuyển xe LÊN làn trên.
   - Nhấn **S** (hoặc phím **Mũi tên xuống**): Chuyển xe XUỐNG làn dưới.
   - Nhấn giữ **Space**: Tăng tốc độ bay của các mũi tên lên gấp 2.5 lần để tăng độ khó và nhân điểm số.
3. **Phản hồi phần cứng thời gian thực**:
   - Mỗi lần nhấn **A** (lên làn), đèn LED Trái kết nối ở chân **GP15** sẽ chớp nháy sáng 1 lần (150ms).
   - Mỗi lần nhấn **S** (xuống làn), đèn LED Phải kết nối ở chân **GP16** sẽ chớp nháy sáng 1 lần (150ms).
4. **Cấu hình tùy biến**: Người chơi có thể tự điều chỉnh thời gian xuất hiện của mũi tên (ms) trực tiếp trên trang web.
5. **Hiển thị Số nguyên (Int)**: Toàn bộ thông số như Điểm số, Vòng quay RPM ảo, Tốc độ mũi tên, Tần số chớp tắt được chuẩn hóa dạng số nguyên dễ quan sát.

---

## 🔌 Cấu hình phần cứng RP2040

### 1. Linh kiện cần chuẩn bị
* 1 Board mạch **RP2040** (hoặc Raspberry Pi Pico / Pico 2).
* 2 Đèn LED (Màu tùy chọn, ví dụ: Xanh và Đỏ).
* 2 Điện trở hạn dòng (~220Ω đến 330Ω).
* Dây cắm và cáp USB kết nối máy tính.

### 2. Sơ đồ đấu nối dây
```
[GP15] ---> [Điện trở 220Ω] ---> [LED Trái (Anode - Cực dương)] ---> [GND]
[GP16] ---> [Điện trở 220Ω] ---> [LED Phải (Anode - Cực dương)] ---> [GND]
```
*(Cực âm/chân ngắn của cả 2 LED đều đấu chung vào bất kỳ chân GND nào trên mạch Pico).*

---

## 🚀 Hướng dẫn cài đặt & Chạy ứng dụng

### Bước 1: Nạp chương trình cho RP2040
1. Mở phần mềm **Arduino IDE** trên máy tính.
2. Cài đặt thư viện hỗ trợ RP2040 (khuyên dùng gói của *Earle Philhower* hoặc gói *Arduino Mbed OS*).
3. Mở tệp nguồn `rp2040_firmware.ino` trong thư mục dự án.
4. Chọn đúng Board mạch (ví dụ: **Raspberry Pi Pico** hoặc **Raspberry Pi Pico 2** tùy mạch của bạn) và cổng COM tương ứng.
5. Nhấn **Upload** để nạp chương trình vào mạch.

### Bước 2: Phân quyền cổng Serial (Chỉ dành cho người dùng Linux/Ubuntu)
Mở Terminal của máy tính và chạy lệnh sau để cấp quyền truy cập cổng USB Serial cho trình duyệt web:
```bash
sudo chmod 666 /dev/ttyACM0
```
*(Nếu mạch của bạn nhận cổng khác ví dụ `/dev/ttyACM1` hoặc `/dev/ttyUSB0`, hãy thay thế đường dẫn tương ứng).*

### Bước 3: Khởi chạy máy chủ Web Cục bộ (Local Web Server)
Mở thư mục chứa code và khởi chạy máy chủ cục bộ bằng lệnh Python (mặc định đã được tích hợp sẵn trên Linux/macOS):
```bash
python3 -m http.server 8000
```
Sau đó, mở trình duyệt web hỗ trợ Web Serial (như **Google Chrome** hoặc **Microsoft Edge**) và truy cập địa chỉ:
👉 **[http://localhost:8000](http://localhost:8000)**

---

## 📂 Cấu trúc thư mục dự án
```
Tài liệu/
├── index.html            # Giao diện chính của game & bảng điều khiển
├── style.css             # Thiết kế giao diện phong cách Cyberpunk (Neon)
├── game.js               # Logic game, Canvas và kết nối Web Serial API
├── rp2040_firmware.ino   # Chương trình Arduino C++ cho RP2040
├── rp2040_test.ino       # Chương trình test phần cứng độc lập (không cần Web)
└── README.md             # Tài liệu hướng dẫn sử dụng (tệp này)
```

---

## 📝 Bản quyền & Đóng góp
Dự án được xây dựng và hỗ trợ bởi hệ thống trợ lý **Antigravity AI**. Mọi đóng góp hoặc phát triển thêm tính năng vui lòng gửi Pull Request hoặc tạo Issue trên kho lưu trữ mã nguồn của bạn.
