# Đoàn Viên Số — Đăng ký, phê duyệt và cấp mã số Đoàn

Phiên bản này giữ lại giao diện Frontend (HTML/CSS/JS) hiện tại và bổ sung Backend Node.js + Express + SQLite cho luồng đăng ký tài khoản.

## 1. Chức năng đã có

- Đăng nhập bằng số điện thoại và mật khẩu thông qua hàm `loginUser()` trong `backend/services/authService.js`. Hàm kiểm tra file SQLite, bảng `users`, đối chiếu tài khoản và mật khẩu hash trong database, sau đó chỉ cấp JWT nếu tài khoản đã được phê duyệt.

- Đăng ký bằng họ tên, ngày sinh, số điện thoại, CCCD, chi đoàn, vai trò, trạng thái sinh hoạt và mật khẩu.
- Sau khi nhấn nút **Đăng ký** trên Frontend và Backend lưu hồ sơ thành công, hàm `printRegistrationInfo()` trong `backend/services/registrationService.js` tự động in thông tin hồ sơ ra Terminal chạy Backend. Mật khẩu không được in; CCCD chỉ hiển thị 4 số cuối để bảo vệ dữ liệu cá nhân.
- Đăng ký vai trò **Đoàn viên** sẽ chuyển vào hàng chờ của **Cán bộ chi đoàn cùng chi đoàn**.
- Đăng ký vai trò **Cán bộ chi đoàn** sẽ chuyển vào hàng chờ của **Bí thư**.
- Tài khoản ở trạng thái chờ hoặc bị từ chối không thể đăng nhập.
- Khi được duyệt, hệ thống tạo mã định danh dạng `DV + năm + ID 6 chữ số` (ví dụ `DV2026000003`) và lưu vào SQLite.
- Backend kiểm tra quyền duyệt; không dựa vào việc ẩn/hiện nút ở Frontend.
- Mật khẩu được băm bằng bcrypt. CCCD được mã hóa AES-256-GCM; hệ thống chỉ trả 4 số cuối cho màn hình duyệt.
- Dữ liệu lưu bền vững trong `data/doan-vien.sqlite`.

## 2. Cài đặt và chạy

Yêu cầu Node.js 18 trở lên.

1. Giải nén ZIP và mở thư mục `doan-vien-dang-ky` bằng VS Code.
2. Mở Terminal tại thư mục dự án.
3. Cài thư viện:

   ```bash
   cd backend
   npm install
   ```

4. Tạo file cấu hình môi trường:

   ```bash
   cp .env.example .env
   ```

   Mở `backend/.env`, thay `JWT_SECRET` và `APP_ENCRYPTION_KEY` bằng hai chuỗi bí mật ngẫu nhiên, mỗi chuỗi ít nhất 32 ký tự. Có thể tạo bằng lệnh:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Chạy lệnh hai lần và dùng hai kết quả khác nhau.

5. Khởi động server:

   ```bash
   npm run dev
   ```

6. Mở trình duyệt tại **http://localhost:3000**.

Không mở trực tiếp `index.html` bằng Live Server ở phiên bản này, vì Frontend cần gọi API Backend. Hãy truy cập qua địa chỉ `http://localhost:3000`.

## 3. Tài khoản kiểm thử được tạo lần đầu

Database tự tạo ba chi đoàn và hai tài khoản đã duyệt khi chạy lần đầu:

| Vai trò | Số điện thoại | Mật khẩu | Quyền |
|---|---|---|---|
| Bí thư | `0900000001` | `12345678` | Duyệt hồ sơ đăng ký cán bộ |
| Cán bộ Chi đoàn 1 | `0900000002` | `12345678` | Duyệt hồ sơ đăng ký đoàn viên thuộc Chi đoàn 1 |

Đây là tài khoản demo. Đổi mật khẩu và thay thông tin mẫu trước khi dùng thật.

## 4. Cách kiểm tra luồng đăng ký

### Kiểm tra đăng ký Đoàn viên

1. Đăng xuất nếu đang đăng nhập.
2. Chọn tab **Đăng ký**, nhập thông tin, chọn vai trò **Đoàn viên** và **Chi đoàn 1**.
3. Gửi đăng ký. Giao diện báo hồ sơ đang chờ cán bộ chi đoàn phê duyệt.
4. Đăng nhập bằng cán bộ `0900000002` / `12345678`.
5. Mở **Yêu cầu chờ duyệt**, kiểm tra thông tin và nhấn **Duyệt**.
6. Hệ thống tạo và hiển thị mã số Đoàn. Đăng xuất và đăng nhập bằng số điện thoại/mật khẩu vừa đăng ký.

### Kiểm tra đăng ký Cán bộ

1. Đăng ký tài khoản mới, chọn vai trò **Cán bộ chi đoàn**.
2. Đăng nhập bằng Bí thư `0900000001` / `12345678`.
3. Mở **Duyệt yêu cầu**, nhấn **Duyệt** ở hồ sơ cán bộ.
4. Hệ thống cấp mã số Đoàn. Tài khoản cán bộ có thể đăng nhập sau đó.

## 5. Kiểm tra chức năng đăng nhập và database

### Database được kiểm tra như thế nào?

- Khi Backend khởi động, `backend/database/db.js` tạo thư mục `data` và file `data/doan-vien.sqlite` nếu chưa có, sau đó chạy `backend/database/schema.sql` để tạo bảng.
- Khi đăng nhập, hàm `assertDatabaseReady()` trong `backend/services/authService.js` kiểm tra file database và bảng `users` có tồn tại, có thể truy vấn được hay không.
- Hàm `loginUser()` truy vấn số điện thoại trong bảng `users`, so sánh mật khẩu nhập vào với `password_hash` bằng bcrypt, rồi kiểm tra `account_status`.
- Chỉ tài khoản có `account_status = 'approved'` mới được cấp token đăng nhập. Tài khoản `pending`, `rejected` hoặc `suspended` không thể đăng nhập.

### Thử đăng nhập trên giao diện

1. Chạy Backend từ thư mục `backend` bằng `npm run dev` và mở `http://localhost:3000`.
2. Chọn tab **Đăng nhập**, nhập số điện thoại và mật khẩu.
3. Nhấn **Đăng nhập**. Frontend gửi `POST /api/auth/login`; khi thành công, token được lưu trong `localStorage` và giao diện chuyển vào ứng dụng. Nếu sai thông tin hoặc tài khoản chưa được duyệt, giao diện hiển thị thông báo tương ứng.
4. Có thể thử tài khoản mẫu được tạo tự động lần đầu: Bí thư `0900000001` / `12345678`, hoặc Cán bộ Chi đoàn 1 `0900000002` / `12345678`.

### Gọi API đăng nhập trực tiếp (tùy chọn)

Khi Backend đang chạy, dùng Terminal khác thực hiện:

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"0900000001","password":"12345678"}'
```

Nếu thành công, API trả về `token` và thông tin công khai của người dùng. Không trả về `password_hash` hoặc dữ liệu CCCD.

### Nếu database chưa tồn tại hoặc thiếu bảng

- Kiểm tra Backend có chạy được đến dòng `Đoàn Viên Số đang chạy tại http://localhost:3000` hay không.
- Kiểm tra file `data/doan-vien.sqlite` nằm ở thư mục gốc dự án (cùng cấp với `backend` và `frontend`).
- Khởi động lại Backend để `db.js` khởi tạo file và schema tự động. Không xóa file database nếu đang có dữ liệu thật.

## 6. Xem thông tin người dùng sau khi đăng ký (Terminal Backend)

1. Mở Terminal tại thư mục `backend` và khởi động Backend:

   ```bash
   npm run dev
   ```

2. Giữ Terminal này mở. Trên trình duyệt, truy cập `http://localhost:3000`, mở tab **Đăng ký**, điền thông tin và nhấn nút **Đăng ký**.
3. Nếu đăng ký thành công, quay lại Terminal đang chạy Backend. Hàm `printRegistrationInfo()` được gọi ngay sau khi hồ sơ được lưu vào SQLite và in thông tin tương tự:

   ```text
   ========== THÔNG TIN ĐĂNG KÝ NGƯỜI DÙNG ==========
   Mã người dùng: 4
   Họ và tên: Nguyễn Văn A
   Ngày sinh: 2002-05-20
   Số điện thoại: 0912345678
   CCCD: ••••••••1234
   Chi đoàn: Chi đoàn 1
   Vai trò đăng ký: Đoàn viên
   Trạng thái sinh hoạt: Đang ở địa phương
   Trạng thái tài khoản: pending
   ==================================================
   ```

   Đây là dữ liệu minh họa; kết quả thực tế phụ thuộc thông tin nhập ở form.

4. Hàm nằm trong `backend/services/registrationService.js` và được gọi bên trong `registerUser()` sau câu lệnh INSERT thành công. Vì vậy, chỉ khi người dùng nhấn Đăng ký và dữ liệu được lưu thành công thì thông tin mới được in.
5. Không in mật khẩu và không in toàn bộ CCCD. CCCD chỉ hiển thị 4 số cuối nhằm hạn chế lộ dữ liệu nhạy cảm.

## 7. Cấu trúc chính

```text
doan-vien-dang-ky/
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── backend/
│   ├── server.js
│   ├── package.json
│   ├── .env.example
│   ├── database/
│   │   ├── db.js
│   │   └── schema.sql
│   ├── services/registrationService.js
│   ├── services/authService.js
│   ├── middleware/auth.js
│   └── routes/
│       ├── auth.js
│       ├── approvals.js
│       ├── events.js
│       └── points.js
├── data/                  # SQLite được tạo tự động khi chạy
└── README.md
```

## 8. API được bổ sung

- `POST /api/auth/register` — tạo hồ sơ chờ duyệt.
- `POST /api/auth/login` — đăng nhập tài khoản đã được duyệt.
- `GET /api/auth/me` — lấy thông tin tài khoản hiện tại.
- `GET /api/approvals` — lấy hồ sơ chờ duyệt theo quyền.
- `POST /api/approvals/:id/approve` — phê duyệt và cấp mã số Đoàn.
- `POST /api/approvals/:id/reject` — từ chối hồ sơ.

## 9. Lưu ý phạm vi

Đây là bước triển khai chức năng đăng ký/phê duyệt đầu tiên. Các màn hình nghiệp vụ còn lại trong giao diện hiện tại vẫn còn dữ liệu demo và sẽ được nối Backend ở các giai đoạn tiếp theo. Tài khoản Bí thư/Cán bộ mẫu chỉ phục vụ chạy thử cục bộ; trước khi triển khai Internet cần bổ sung quy trình khởi tạo quản trị an toàn, HTTPS, sao lưu DB, giới hạn đăng nhập và quản lý mật khẩu.

## 10. Điểm rèn luyện, sự kiện và QR điểm danh (mới)

Phiên bản này bổ sung các bảng dữ liệu và API cho ba nghiệp vụ. Khi khởi động Backend, `db.js` chạy lại `schema.sql` với `CREATE TABLE IF NOT EXISTS`; các bảng mới được tạo tự động trong database SQLite hiện có, không cần xóa database cũ.

### 10.1. Các bảng mới

- `events`: sự kiện do cán bộ tạo, gồm tên, mô tả, địa điểm, thời gian, hạn đăng ký, điểm được cộng, chi đoàn và người tạo.
- `event_registrations`: lưu lượt đăng ký/hủy đăng ký của đoàn viên.
- `event_attendance`: lưu lượt điểm danh sau khi quét QR; cặp `event_id + user_id` là duy nhất nên không thể điểm danh hai lần.
- `point_records`: sổ ghi nhận điểm cộng/trừ, gồm điểm từ sự kiện và điểm cập nhật thủ công bởi cán bộ.

Điểm tổng hiển thị được giới hạn trong khoảng 0–100. Điểm sự kiện chỉ được cộng sau khi QR được xác thực và điểm danh thành công, không cộng ngay khi đăng ký.

### 10.2. Quy trình sử dụng

**Cán bộ chi đoàn**

1. Đăng nhập bằng tài khoản có vai trò `officer` đã được duyệt.
2. Mở **Quản lý hoạt động** → **Tạo hoạt động**.
3. Nhập tên, mô tả, địa điểm, thời gian bắt đầu/kết thúc, hạn đăng ký (nếu có) và số điểm rèn luyện (0–100).
4. Sự kiện được lưu vào bảng `events` và xuất hiện trong danh sách của chi đoàn.
5. Nhấn **Tạo QR điểm danh** ở sự kiện. Màn hình hiển thị mã QR đã được ký bằng JWT; mã chỉ dùng cho sự kiện đó và hết hạn 24 giờ sau khi sự kiện kết thúc.

**Đoàn viên**

1. Đăng nhập bằng tài khoản `member` đã được duyệt thuộc cùng chi đoàn.
2. Mở **Hoạt động Đoàn**, nhấn **Đăng ký tham gia**.
3. Khi đến sự kiện, nhấn **Quét QR điểm danh** và cho phép trình duyệt dùng camera. Hướng camera vào QR của cán bộ.
4. Nếu camera không khả dụng, có thể dán nội dung QR vào ô thủ công trong cửa sổ quét.
5. Backend xác thực chữ ký/thời hạn QR, chi đoàn, lượt đăng ký và thời gian điểm danh. Khi thành công, hệ thống ghi vào `event_attendance`, chuyển trạng thái đăng ký thành `attended` và cộng điểm vào `point_records`.
6. Mở **Điểm rèn luyện** để xem tổng điểm và lịch sử cộng/trừ; mở **Lịch sử tham gia** để xem trạng thái sự kiện.

Camera trên trình duyệt thường cần `localhost` hoặc HTTPS và người dùng phải cấp quyền camera. Thư viện quét QR được tải từ CDN nên cần kết nối Internet để tải thư viện ở trình duyệt.

### 10.3. Cập nhật điểm thủ công của cán bộ

Cán bộ mở **Đánh giá đoàn viên** để xem điểm thành viên trong chi đoàn. Chọn **Cập nhật điểm**, nhập hạng mục, số điểm cộng/trừ (từ -100 đến 100) và nội dung ghi nhận. Backend lưu một bản ghi mới trong `point_records`, không ghi đè lịch sử cũ.

### 10.4. API sự kiện và điểm rèn luyện

Tất cả API dưới đây cần JWT trong header `Authorization: Bearer <token>`.

| Phương thức | Endpoint | Quyền | Chức năng |
|---|---|---|---|
| `GET` | `/api/events` | Đã đăng nhập | Danh sách sự kiện trong chi đoàn |
| `POST` | `/api/events` | Cán bộ | Tạo sự kiện |
| `POST` | `/api/events/:id/register` | Đoàn viên | Đăng ký tham gia |
| `DELETE` | `/api/events/:id/register` | Đoàn viên | Hủy đăng ký |
| `GET` | `/api/events/:id/qr` | Cán bộ tạo sự kiện | Tạo QR điểm danh |
| `POST` | `/api/events/check-in` | Đoàn viên | Xác thực QR và điểm danh |
| `GET` | `/api/events/:id/attendees` | Cán bộ tạo sự kiện | Danh sách đã điểm danh |
| `GET` | `/api/events/history` | Đoàn viên | Lịch sử đăng ký/điểm danh |
| `GET` | `/api/points/me` | Đã đăng nhập | Điểm và lịch sử của bản thân |
| `GET` | `/api/points/team` | Cán bộ | Điểm đoàn viên trong chi đoàn |
| `POST` | `/api/points/:userId/manual` | Cán bộ | Cộng/trừ điểm thủ công |

Ví dụ tạo sự kiện:

```bash
curl -X POST http://localhost:3000/api/events \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Ngày Chủ nhật xanh","description":"Vệ sinh môi trường","location":"Công viên phường","startsAt":"2026-12-10T07:30","endsAt":"2026-12-10T10:30","registrationDeadline":"2026-12-09T23:59","points":10}'
```

Ví dụ xem điểm cá nhân:

```bash
curl http://localhost:3000/api/points/me \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### 10.5. Kiểm tra database bằng SQL

Mở `data/doan-vien.sqlite` bằng DB Browser for SQLite, tab **Execute SQL**, chạy:

```sql
-- Danh sách sự kiện
SELECT id, title, location, starts_at, ends_at, points, team_id, status
FROM events ORDER BY id DESC;

-- Đoàn viên đăng ký và trạng thái điểm danh
SELECT e.title, u.fullname, r.status, a.checked_in_at
FROM event_registrations r
JOIN events e ON e.id = r.event_id
JOIN users u ON u.id = r.user_id
LEFT JOIN event_attendance a ON a.event_id = e.id AND a.user_id = u.id
ORDER BY r.registered_at DESC;

-- Lịch sử điểm rèn luyện
SELECT u.fullname, p.points, p.category, p.description, p.created_at
FROM point_records p
JOIN users u ON u.id = p.user_id
ORDER BY p.created_at DESC;

-- Tổng điểm theo đoàn viên (điểm hiển thị tối đa 100)
SELECT u.id, u.fullname,
       MIN(100, MAX(0, COALESCE(SUM(p.points), 0))) AS total_points
FROM users u
LEFT JOIN point_records p ON p.user_id = u.id
WHERE u.role = 'member' AND u.account_status = 'approved'
GROUP BY u.id, u.fullname;
```

### 10.6. Lưu ý bảo mật và phạm vi

- Backend kiểm tra quyền và chi đoàn; không dựa vào việc ẩn/hiện nút ở Frontend.
- QR là token ký số, có mục đích `event_checkin`, chứa mã sự kiện/chi đoàn và có hạn sử dụng. Không dùng QR này như mã đăng nhập.
- Chỉ đoàn viên đã đăng ký sự kiện mới được điểm danh. Mỗi đoàn viên chỉ có một lượt điểm danh cho mỗi sự kiện.
- Điểm tự động chỉ được cộng sau khi điểm danh hợp lệ. Việc cập nhật điểm thủ công được lưu thành lịch sử riêng kèm người cán bộ thực hiện.
- Đây là phiên bản thử nghiệm. Trước khi triển khai thực tế cần bổ sung quy trình đóng/mở sự kiện, chính sách duyệt điểm, nhật ký kiểm toán, giới hạn tần suất API và kiểm thử trên thiết bị/camera thật.


## Bổ sung: Liên lạc, Todo và lịch Google Calendar

### Liên lạc
- Trang Liên lạc lấy dữ liệu từ bảng `users`, chỉ trả về tên, vai trò, chi đoàn và số điện thoại của Bí thư/cán bộ đã được duyệt trong phạm vi chi đoàn của tài khoản.
- Đoàn viên/cán bộ không nhận danh bạ của các chi đoàn khác. Số điện thoại có thể bấm để gọi trên điện thoại.

### Todo cá nhân
- Bảng `todos` được tự tạo khi Backend khởi động, kể cả khi bạn đang dùng file SQLite cũ.
- Mỗi tài khoản chỉ đọc, thêm, hoàn thành và xóa công việc của chính mình.

### Lịch và Google Calendar
- Trang Todo & lịch đọc lịch sự kiện từ bảng `events`; mỗi sự kiện có nút **+ Google Calendar** để mở biểu mẫu tạo sự kiện trên Google Calendar. Đây là cách thêm từng sự kiện, chưa phải đồng bộ hai chiều tự động.
- Để đồng bộ tự động hai chiều: tạo project trong Google Cloud Console, bật Google Calendar API, cấu hình OAuth consent screen, tạo OAuth Client ID loại Web application, khai báo Authorized JavaScript origins (địa chỉ frontend) và Authorized redirect URIs (địa chỉ callback Backend). Backend cần luồng OAuth Authorization Code, lưu refresh token an toàn theo từng tài khoản, rồi dùng Google Calendar API để insert/update/delete event và lưu `google_event_id` cùng trạng thái đồng bộ trong database. Không đặt client secret hoặc refresh token trong frontend và không commit chúng lên Git.
- Với project chạy local, dùng địa chỉ localhost tương ứng; khi triển khai thật phải khai báo domain HTTPS chính thức.

### Thống kê và yêu cầu chờ duyệt
- Dashboard lấy tổng đoàn viên, cán bộ, chi đoàn, hoạt động, điểm và yêu cầu chờ duyệt trực tiếp từ SQLite theo vai trò.
- Số badge “Yêu cầu chờ duyệt” dùng cùng điều kiện lọc với API danh sách duyệt: cán bộ thấy hồ sơ đoàn viên chờ duyệt trong chi đoàn mình; Bí thư thấy hồ sơ cán bộ chờ duyệt.
- Trang quản lý đoàn viên lấy danh sách và các nhóm trạng thái từ bảng `users`, không dùng danh sách demo tĩnh.
- Trang hồ sơ cá nhân cũng lấy họ tên, ngày sinh, số điện thoại, 4 số cuối CCCD, trạng thái, chi đoàn và mã số Đoàn từ tài khoản đăng nhập trong database.


## Tài khoản đoàn viên mẫu – Chi đoàn 1

Sau khi Backend khởi động, hệ thống tự tạo tài khoản đoàn viên mẫu nếu số điện thoại này chưa tồn tại:

- Số điện thoại: `0900000003`
- Mật khẩu: `12345678`
- Vai trò: Đoàn viên
- Chi đoàn: Chi đoàn 1
- Mã số Đoàn: `DV2026000003`

Đây là tài khoản minh họa cho môi trường phát triển; hãy đổi thông tin đăng nhập trước khi triển khai thật.

## Hộp thư nội bộ và báo cáo

- Hộp thư lưu trong SQLite; người nhận chỉ xem được thư gửi đến tài khoản của mình.
- Bí thư gửi được cho toàn bộ đoàn viên, toàn bộ cán bộ hoặc cán bộ của một chi đoàn.
- Cán bộ gửi được cho Bí thư hoặc đoàn viên trong chi đoàn mình. Đoàn viên gửi được cho cán bộ chi đoàn.
- Tệp đính kèm: tối đa 5 tệp/thư, mỗi tệp tối đa 4 MB.
- Xuất báo cáo: nút **Xuất báo cáo CSV** tải danh sách đoàn viên đã duyệt, kèm điểm rèn luyện và số sự kiện đã điểm danh. Cán bộ chỉ xuất dữ liệu chi đoàn mình; Bí thư xuất toàn hệ thống.


### Cập nhật bổ sung
- Form đăng ký yêu cầu giới tính (Nam/Nữ) và email; email được kiểm tra định dạng và duy nhất.
- Hộp thư có hai mục Thư đã nhận / Thư đã gửi; người gửi có thể xóa thư khỏi mục đã gửi mà không thu hồi thư ở người nhận.
- Báo cáo hỗ trợ CSV, PDF và Excel (.xlsx): danh sách đoàn viên theo chi đoàn, thống kê giữa các chi đoàn và danh sách toàn bộ cán bộ/đoàn viên.
- Cài đặt thư viện xuất báo cáo bằng `cd backend && npm install`.
