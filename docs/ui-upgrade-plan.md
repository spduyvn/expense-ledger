# Plan nâng cấp giao diện DMoney

Mục tiêu: giao diện hiện đại, thoáng, một ngôn ngữ thiết kế chung cho web và Android, chọn được 3 cỡ chữ.

## 1. Hiện trạng

Phần Android được xem bằng `vite --mode android` trên trình duyệt (375×812, chế độ lưu trên máy), chưa xem trên máy thật. Phần web mới đọc code, chưa chạy.

| Vấn đề | Nơi | Mức độ |
|---|---|---|
| Màn Ghi giao dịch: 7 thẻ đẩy ô Ghi chú và công tắc "Tính vào thu chi ngày" xuống khuất sau bàn phím số | Android | Cao |
| Toast lỗi lặp lại, xếp chồng và che số tiền đang nhập | Android | Cao |
| Cỡ chữ viết cứng bằng px, nhiều chỗ 8–11px, nên chưa phóng to được | Web, Android | Cao |
| Font khai báo (Be Vietnam Pro, Inter, Newsreader) không được nạp, app đang dùng font dự phòng của máy | Web, Android | Cao |
| Tổng quan là chuỗi khối giống nhau, sát nhau (gap 12px), thiếu thứ bậc | Android | Vừa |
| "Sự kiện (0)" nằm lẻ cuối trang; nút "Tải lại dữ liệu" hiện cả khi sổ chỉ đang trống | Android | Vừa |
| 5 kiểu giao diện chồng CSS lên nhau, hàng trăm mã màu viết cứng | Web | Vừa |

## 2. Hướng thiết kế

Phong cách tối giản, thoáng (Minimalism / Swiss), giữ màu đồng làm điểm nhận diện.

### Màu (dùng chung, có sáng và tối)

| Token | Sáng | Tối |
|---|---|---|
| `--bg` | `#F7F6F2` | `#0F141A` |
| `--card` | `#FFFFFF` | `#1A222B` |
| `--ink` | `#1C1B1A` | `#EEF2F6` |
| `--muted` | `#5C5952` | `#A9B5C1` |
| `--line` | `#E7E4DC` | `#2C3742` |
| `--accent` | `#8A6420` | `#F2C46D` |
| `--green` (thu) | `#0F6B4F` | `#7ED9B3` |
| `--red` (chi) | `#B4461F` | `#FFA585` |

Phải đo lại tương phản (tối thiểu 4.5:1 cho chữ) khi triển khai.

### Chữ

- Be Vietnam Pro, đóng gói sẵn trong app để dùng được khi mất mạng (gói `@fontsource/be-vietnam-pro`).
- Be Vietnam Pro không có chữ số đều cột (tabular), nên cột số tiền được căn phải.
- Thang chữ theo rem: 0.8125 (chú thích) · 0.9375 (phụ) · 1 (nội dung) · 1.25 (tiêu đề khối) · 1.5 (tiêu đề trang) · 2.25 (số dư).

### Khoảng cách

- Thang 4 · 8 · 12 · 16 · 24 · 32.
- Giữa các khối 24px, trong thẻ 20px, lề màn hình 20px.
- Bo góc 12px (nút, ô nhập) và 20px (thẻ). Vùng chạm tối thiểu 44px.

## 3. Ba cỡ chữ

| Lựa chọn | Cỡ gốc | `html { font-size }` |
|---|---|---|
| Nhỏ | 15px | 93.75% |
| Vừa (mặc định) | 16px | 100% |
| Lớn | 18px | 112.5% |

- Thêm `textSize` (`sm` / `md` / `lg`) vào `src/core/usePreferences.js`, lưu khoá `dmoney-text-size`, gắn `data-text-size` lên `<html>`. Web và Android dùng chung logic.
- Cài đặt có 3 nút chọn, kèm dòng xem trước.
- Đổi toàn bộ `font-size` từ px sang rem. Chú thích không nhỏ hơn 12px, ô nhập không nhỏ hơn 16px.
- Chiều cao nút và hàng dùng `min-height`, không cố định `height`.
- Chỗ dễ vỡ cần kiểm tra ở cỡ Lớn: lịch 7 cột, 3 ô nguồn tiền, thanh tab, bàn phím số, số tiền hàng tỷ.
- Kiểm tra trên máy thật khi hệ thống Android cũng đặt chữ lớn, vì hai mức phóng có thể cộng dồn.

## 4. Các giai đoạn

Mỗi giai đoạn là một hoặc vài commit riêng, chạy `npm run build` và `npm test` trước khi commit.

### Giai đoạn 1 — Nền tảng

- Tạo `src/styles/tokens.css` (màu, chữ, khoảng cách, bo góc), cả hai entry cùng import.
- Nạp font.
- Cập nhật quy ước phong cách trong `AGENTS.md` và `CLAUDE.md`.

### Giai đoạn 2 — Cỡ chữ

- Làm mục 3 cho cả web và Android.

### Giai đoạn 3 — Màn hình Android

- **Ghi giao dịch:** thẻ và nguồn tiền thành hàng cuộn ngang; vùng nhập cuộn được, bàn phím số và nút Ghi sổ neo đáy; thu bàn phím số khi đang gõ ghi chú.
- **Toast (đã làm):** popup ở đầu màn hình dùng chung web và Android, gộp thông báo trùng, tự ẩn, có thông báo thành công.
- **Tổng quan:** số dư và 3 nguồn tiền gộp một khối; nợ thành một dòng gọn; "Hôm nay" là phần chính; Sự kiện thành một mục rõ ràng; trạng thái trống có hướng dẫn.
- **Giao dịch, Nợ, Báo cáo, Cài đặt:** áp token mới, gom Cài đặt theo nhóm, biểu đồ có nhãn giá trị.
- Bỏ style inline, thay bằng class.

### Giai đoạn 4 — Web

- Chỉ còn một giao diện, có sáng / tối / theo hệ thống; bỏ gáy sổ và các file `appearance-*.css`.
- Máy rộng: hai cột (số dư và form bên trái, danh sách bên phải). Máy hẹp: một cột.
- Làm lại header, form ghi sổ, danh sách, hộp thoại, trang đăng nhập.

### Giai đoạn 5 — Kiểm tra

- 375 / 768 / 1280px × 3 cỡ chữ × sáng và tối.
- Không cuộn ngang, focus bàn phím rõ, tôn trọng `prefers-reduced-motion`.
- `npm run build`, `npm test`, `npm run build:android`, thử APK trên máy thật.

## 5. Ngoài phạm vi

Không đổi dữ liệu, schema Supabase, cách tính số dư hay logic trong `src/core/` (trừ tuỳ chọn cỡ chữ). Không thêm thư viện UI.

## 6. Ghi chú về gợi ý của skill

Dùng: phong cách Minimalism, mật độ thoáng, font Be Vietnam Pro. Không dùng: bố cục kiểu trang giới thiệu sản phẩm và cặp font viết tay Caveat / Quicksand mà công cụ đề xuất, vì không hợp app sổ thu chi.
