# Kế hoạch: DMoney cho Android (APK, dùng được offline)

## 1. Mục tiêu

- Có file APK cài trực tiếp cho dùng cá nhân, sẵn sàng đưa lên Google Play sau này.
- Nghiệp vụ giống bản web.
- Người dùng chọn một trong hai chế độ lưu dữ liệu, đổi được trong Cài đặt.
- Giao diện thiết kế riêng cho Android, không sao chép bản web.
- Bản web trên Vercel và database Supabase tiếp tục chạy.

### Hai chế độ

| | Chỉ trên máy | Đồng bộ |
|---|---|---|
| Đăng nhập | Không | Magic Link |
| Dữ liệu | Chỉ ở điện thoại | Điện thoại và Supabase, dùng chung với web |
| Khi mất mạng | Dùng đầy đủ | Dùng đầy đủ, gửi lên khi có mạng |
| Gỡ app | Mất dữ liệu nếu chưa xuất file sao lưu | Giữ phần đã đồng bộ |

## 2. Phương án

**Chọn Capacitor**: đóng gói chính mã Vue hiện tại thành app Android.

| Phương án | Đánh giá |
|---|---|
| Capacitor | Giữ được `App.vue`, `utils/`, tests và Supabase. Một mã nguồn cho web và APK. |
| TWA (bọc trang Vercel) | Nhanh nhất, nhưng phụ thuộc trang web và service worker; không giải quyết ghi sổ offline. |
| Viết lại bằng Kotlin hoặc Flutter | Phải viết lại toàn bộ và duy trì hai bộ nghiệp vụ. |

APK chứa sẵn giao diện nên không cần Vercel để chạy.

## 3. Việc phải sửa trước (đã sửa)

1. Ô điền sẵn (số dư, lịch trả, trả nợ tháng này) bị nhân số tiền lên khi dùng đơn vị `k`.
2. Màn hình nợ vẫn tính theo `k` khi đã chọn đơn vị `đ`.
3. Dữ liệu không tải theo trang nên số dư có thể sai khi vượt giới hạn dòng của Supabase.

Phát hiện thêm khi thử, cũng đã sửa:

- Nút **+ Thêm lịch** trong màn hình nợ báo lỗi và không mở form.
- Ở đơn vị `k`, nhập `12,5` bị hiểu là `125k`.

## 4. Thiết kế offline

### Nguyên tắc

- Giao diện luôn đọc và ghi trên máy (IndexedDB), nên mở app không phải chờ mạng. Chế độ trên máy lưu cả sổ trong một bản ghi, không cần thư viện; khi làm đồng bộ sẽ xem lại có cần tách bảng không.
- **Toàn bộ nghiệp vụ chạy được trên máy**, kể cả nợ. Đây là nền chung của cả hai chế độ.
- Chế độ chỉ trên máy: thao tác áp thẳng vào dữ liệu cục bộ, không có hàng đợi, không gọi Supabase.
- Chế độ đồng bộ: Supabase là dữ liệu gốc. Máy giữ **bản chụp từ server** và **hàng đợi thao tác chưa gửi**; dữ liệu hiển thị = bản chụp + hàng đợi.

```text
App.vue → repository ─┬─ IndexedDB (snapshot + outbox)
                      └─ sync → supabase.js → Supabase
```

### Đồng bộ (chỉ ở chế độ đồng bộ)

1. Kích hoạt khi mở app, khi app quay lại foreground, khi có mạng lại, và sau mỗi thao tác.
2. Gửi hàng đợi theo đúng thứ tự.
3. Gửi xong thì tải lại toàn bộ (có phân trang) và thay bản chụp. Dữ liệu cá nhân nhỏ nên chưa cần đồng bộ từng phần.
4. Lỗi mạng: giữ lại, thử sau. Server từ chối (ví dụ trả nợ vượt dư nợ vì đã trả trên web): giữ thao tác trong danh sách "lỗi đồng bộ" để người dùng sửa hoặc bỏ, không tự xoá. Các thao tác phụ thuộc vào nó cũng tạm dừng.

### Thay đổi database (chỉ thêm, web cũ không bị ảnh hưởng)

- **ID do máy tạo** (`crypto.randomUUID()`) cho mọi bản ghi mới, để sửa hoặc xoá được trước khi đồng bộ.
- **Gửi lại không bị trùng**: insert bỏ qua nếu ID đã có.
- **Giữ đúng giờ ghi**: gửi `created_at` và `occurred_at` lúc người dùng thao tác, không phải lúc đồng bộ.
- **RPC nợ phiên bản mới**, tên mới (ví dụ `pay_debt_v2`), nhận `p_op_id` và `p_occurred_at`; lưu `op_id` đã xử lý trong bảng `applied_ops` có RLS theo user. Cần vì RPC hiện tại tự sinh ID, dùng `now()` và gửi lại sẽ ghi hai lần.
- **Chuyển tiền** ghi cả hai dòng trong một lệnh insert.

### Quy tắc theo thao tác

| Thao tác | Offline | Ghi chú |
|---|---|---|
| Thu, chi, điều chỉnh, chuyển tiền | Có | Điều chỉnh lưu **số chênh lệch** như hiện nay. Nếu web cũng ghi trong lúc đó, số dư cuối sẽ khác số đã đặt. |
| Xoá giao dịch | Có | Xoá chuyển tiền thì xoá cả cặp. |
| Thẻ, sự kiện | Có | Giao dịch của sự kiện lọc từ `entries` theo `event_id`. Thẻ mặc định: chế độ trên máy tạo ngay; chế độ đồng bộ chỉ tạo khi server chưa có thẻ nào. |
| Khoản nợ, thanh toán, lịch trả | Có | Viết lại logic RPC thành hàm thuần trong `src/utils/`, có test đối chiếu với SQL. |
| Đăng nhập, đăng xuất | Không | Đăng xuất khi còn thao tác chưa gửi phải cảnh báo. |

### Chọn và đổi chế độ

**Lần đầu mở app**: một màn hình hỏi "Chỉ lưu trên máy" hay "Đồng bộ với tài khoản", kèm một câu giải thích mỗi lựa chọn. Chỉ nhánh đồng bộ mới hiện đăng nhập.

**Trên máy → Đồng bộ** (trong Cài đặt):

1. Đăng nhập.
2. Nếu tài khoản trống: tải toàn bộ dữ liệu máy lên.
3. Nếu tài khoản đã có dữ liệu: hỏi **Gộp cả hai** hay **Dùng dữ liệu tài khoản** (dữ liệu máy được xuất ra file sao lưu trước). Gộp có thể làm trùng giao dịch đã nhập ở cả hai nơi, phải nói rõ trước khi chọn.
4. Tải lên theo thứ tự: sự kiện, thẻ (trùng tên thì dùng thẻ sẵn có), giao dịch, khoản nợ, lịch sử nợ, lịch trả. Giữ nguyên ID để chạy lại không bị trùng.
5. Chỉ chuyển chế độ khi đã tải xong; lỗi giữa chừng thì vẫn ở chế độ trên máy.

**Đồng bộ → Trên máy**: gửi hết hàng đợi, giữ một bản dữ liệu trên điện thoại, đăng xuất. Dữ liệu trên tài khoản không bị xoá.

### Sao lưu

Xuất và nhập file JSON trong Cài đặt. Bắt buộc phải có cho chế độ chỉ trên máy.

### Phiên đăng nhập khi offline

Access token hết hạn sau một thời gian. Khi offline không làm mới được, app không được vì thế mà đẩy về màn hình đăng nhập: nếu máy đã từng đăng nhập thì mở dữ liệu cục bộ, chỉ yêu cầu đăng nhập lại khi server từ chối token. Dữ liệu cục bộ tách theo `user_id`.

## 5. Đăng nhập trên Android (chế độ đồng bộ)

Magic Link hiện quay về `window.location.origin`, trong APK địa chỉ này không mở lại được app.

- Dùng deep link `com.spduyvn.dmoney://auth-callback` với PKCE.
- Thêm URL này vào **Supabase → Authentication → URL Configuration → Redirect URLs**.
- Người dùng phải mở email trên chính điện thoại đã bấm gửi.
- Dùng cùng email với bản web để thấy cùng dữ liệu.

## 6. Giao diện Android

Thiết kế riêng, có bộ component riêng; chỉ dùng chung nghiệp vụ với web.

- **Điều hướng dưới**: Tổng quan · Giao dịch · Nợ · Báo cáo. Sự kiện và Cài đặt vào từ Tổng quan.
- **Tổng quan**: tổng số dư, ba nguồn tiền, thu chi hôm nay, khoản cần trả sắp tới, trạng thái đồng bộ.
- **Nút +**: mở màn hình ghi nhanh với bàn phím số lớn, chọn thẻ và nguồn tiền bằng chip.
- **Giao dịch**: danh sách cuộn nhóm theo ngày thay cho phân trang; tìm kiếm và lọc; chuyển sang dạng lịch.
- **Chi tiết và xác nhận**: bottom sheet. Nút Back đóng sheet trước khi thoát.
- Chủ đề sáng và tối theo hệ thống; vùng chạm tối thiểu 48dp; chừa status bar và thanh cử chỉ; font đóng gói sẵn.

Trước khi code giao diện sẽ làm mockup các màn hình chính để bạn duyệt.

Để hai giao diện dùng chung nghiệp vụ, phần logic trong `App.vue` phải tách ra composables. Đây là thay đổi chạm tới web, làm từng phần và kiểm tra web sau mỗi phần.

```text
src/core/      # nghiệp vụ, repository, sync (dùng chung)
src/web/       # giao diện hiện tại
src/mobile/    # giao diện Android
```

## 7. Các giai đoạn

| # | Nội dung | Xong khi | Ước lượng |
|---|---|---|---|
| 0 | Sửa 3 lỗi (đã xong); sao lưu database | Test và build pass | xong phần mã |
| 1 | Tách nghiệp vụ khỏi `App.vue`; thêm Capacitor; chốt application ID | Web chạy như cũ, APK debug mở được | đã xong |
| 2 | Mockup và giao diện Android | Bạn duyệt mockup; đủ màn hình trên máy thật | đã code, chờ thử trên máy thật |
| 3 | **Chế độ chỉ trên máy**: repository, IndexedDB, nợ cục bộ, sao lưu | Dùng đầy đủ không cần tài khoản. Có APK dùng cá nhân được | đã code, chờ thử trên máy thật |
| 4 | **Chế độ đồng bộ**: đăng nhập, hàng đợi, RPC v2, đổi chế độ | Offline rồi có mạng, web thấy đúng, không trùng | đã code, chờ chạy SQL và thử trên máy thật |
| 5 | APK release, ký, đánh phiên bản | Cài đè giữ nguyên dữ liệu | đã có script, chờ tạo khoá và thử cài đè |
| 6 | Google Play (khi cần) | Mục 10 | chưa ước lượng |

Ước lượng giai đoạn 1–5: 17–22 ngày làm việc của một người.

Giao diện và hai chế độ chỉ áp dụng cho Android. Web vẫn bắt buộc đăng nhập như hiện nay.

## 8. Kiểm thử

- `node --test`: logic áp hàng đợi, nợ, đơn vị tiền, nhập và xuất sao lưu.
- Đổi chế độ theo cả hai chiều, kể cả mất mạng giữa chừng và tài khoản đã có dữ liệu.
- Trên máy thật: chế độ máy bay; tắt app khi còn hàng đợi; mất mạng giữa lúc gửi; cùng sửa trên web và điện thoại; mở app sau nhiều ngày offline; hơn 1.000 giao dịch.

## 9. Môi trường build

Trên máy phát triển hiện có Android Studio, Android SDK, JDK 17 và Node 22.14.

- **Capacitor 9** (mới nhất, 9.1.1): cần Node 24 trở lên và Android Studio 2026.1.4 trở lên; theo tóm tắt tài liệu thì Android tối thiểu là API 26.
- **Capacitor 8**: chạy được với Node 22.
- Đề xuất: nâng lên Node 24 và dùng Capacitor 9. Cần kiểm tra phiên bản Android Studio đang cài, và để Gradle dùng JDK do Android Studio cung cấp.

## 10. Phát hành và bảo mật

**Làm ngay để sau này lên Play không phải làm lại**

- Chốt application ID (ví dụ `com.<tên-của-bạn>.dmoney`); không đổi được sau khi đã phát hành.
- Tạo keystore, không đưa vào git, sao lưu ở nơi an toàn.
- Build được cả APK và AAB; `versionCode` tăng mỗi bản.
- Dùng Play App Signing với chính keystore này nếu muốn bản cài trực tiếp cập nhật được từ Play.
- Chỉ xin quyền thật sự cần.

**Khi đưa lên Play** (kiểm tra lại chính sách tại thời điểm đó)

- Tài khoản nhà phát triển; tài khoản cá nhân mới có thể phải chạy thử nghiệm kín trước khi phát hành.
- Chính sách quyền riêng tư và khai báo Data safety.
- Vì có tạo tài khoản: phải cho xoá tài khoản trong app và qua một trang web. Cần thêm hàm phía server (Edge Function), không đặt service role key trong app.
- Magic Link phải dùng được với người lạ: cần SMTP riêng và cân nhắc chuyển sang Android App Links.

**Bảo mật**

- APK chỉ chứa anon key (giống bản web). Giữ nguyên RLS.
- Build với `VITE_APP_ENV=production`, nếu không app sẽ đăng nhập ẩn danh.
- Gỡ app hoặc xoá dữ liệu app sẽ mất dữ liệu chưa đồng bộ và toàn bộ dữ liệu ở chế độ chỉ trên máy chưa sao lưu.

## Đã quyết định

1. Dùng cá nhân, có khả năng mở rộng lên Google Play.
2. Giao diện Android khác web.
3. Người dùng chọn chế độ ở lần mở đầu tiên, đổi được trong Cài đặt; chỉ dùng offline thì không cần đăng nhập.
