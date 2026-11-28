# Đoàn Viên Số - Web quản lý dữ liệu đoàn viên

Sản phẩm đến từ Nhóm 21.
Thành viên: 
- Nguyễn Phú Thịnh (contact: `thinh0713@gmail.com`) 
- Phạm Trung Kiên (contact: `trungkien9215nbk@gmail.com`)
- Đoàn Nguyễn Gia Bảo (contact: ) 
- Hà Việt Hoàng (contact: `hoanghero3010@gmail.com`)
Đề bài: `Problems.pdf` - Đề 1.

## 1. Workflow

### Workflow chung
```bash
                       WEBSITE QUẢN LÝ ĐOÀN VIÊN SỐ
                                      |
                              ĐĂNG NHẬP HỆ THỐNG
                                      |
                               XÁC THỰC TÀI KHOẢN
                                      |
                               PHÂN QUYỀN NGƯỜI DÙNG
                                      |
                 +--------------------+--------------------+
                 |                    |                    |
              ĐOÀN VIÊN             CÁN BỘ                BÍ THƯ
                 |                    |                    |
          +------+------+      +------+------+      +------+------+
          |      |      |      |      |      |      |      |      |
         Hồ sơ Sự kiện Lịch   Đoàn viên Sự kiện Điểm Chi đoàn Cán bộ Báo cáo
          |      |      |      |      |      |      |      |      |
          +------+------+      +------+------+      +------+------+
                 |                    |                    |
                 +--------------------+--------------------+
                                      |
                              CÁC DỊCH VỤ CHUNG
                                      |
                    +-----------------+-----------------+
                    |                 |                 |
                 Database          Hộp thư           Chatbox AI
                    |                                   |
                 SQL DB                                RAG
                    |                                   |
                    |                              Vector DB
                    |                                   |
                    +-----------------+-----------------+
                                      |
                              LƯU TRỮ DỮ LIỆU
```

### Workflow Đoàn viên
```bash
                 ĐĂNG NHẬP
                     |
              Giao diện Đoàn viên
                     |
       +-------------+-------------+
       |             |             |
    Cá nhân       Hoạt động     Tiện ích
       |             |             |
    Xem hồ sơ    Xem sự kiện    Todo List
    Chỉnh sửa    Đăng ký        Lịch cá nhân
    thông tin    tham gia       Chatbox AI
       |             |             |
       |          Quét QR          |
       |             |             |
       |         Điểm danh         |
       |             |             |
       |        Cập nhật điểm      |
       |        rèn luyện          |
       |                           |
       +-------------+-------------+
                     |
                 Hộp thư
                     |
              Gửi / Nhận thư
                     |
                 Đăng xuất
```

### Workflow Cán bộ
```bash
                 ĐĂNG NHẬP
                     |
               Giao diện Cán bộ
                     |
       +-------------+-------------+
       |             |             |
   Quản lý        Quản lý       Quản lý
   Đoàn viên      Sự kiện       Điểm rèn luyện
       |             |             |
   Xem danh sách  Tạo sự kiện   Theo dõi điểm
   Xem hồ sơ      Chỉnh sửa     Cập nhật điểm
   Chuyển chi đoàn Xóa sự kiện  (0 - 100)
       |             |             |
       |          Tạo QR            |
       |             |             |
       |          Điểm danh         |
       |             |             |
       +-------------+-------------+
                     |
                 Báo cáo
                     |
               Xuất dữ liệu
                     |
                 Hộp thư
                     |
                Chatbox AI
                     |
                 Đăng xuất
```

### Workflow Bí thư
```bash
                  ĐĂNG NHẬP
                      |
                Giao diện Bí thư
                      |
        +-------------+-------------+
        |             |             |
    Quản lý       Quản lý        Quản lý
    chi đoàn      cán bộ         đoàn viên
        |             |             |
    Tạo chi đoàn  Xem đăng ký    Xem danh sách
    Sửa thông tin Duyệt cán bộ   Theo dõi
    Xóa chi đoàn  Từ chối        thông tin
        |             |
        +-------------+
                      |
                 Quản lý chung
                      |
              Thống kê và báo cáo
                      |
                  Hộp thư
                      |
                 Chatbox AI
                      |
                  Đăng xuất
```

## 2. Công nghệ

Front-end: HTML, CSS, JavaScript<br>
Back-end: Node.js, JavaScript<br>
Database: SQLite<br>
Giao tiếp Front-end và Back-end: REST API<br>
AI Agent Model: Gwen3 8B<br>
Embedding Model: Bge-m3<br>
Quản lý thư viện: npm

## 3. Cài đặt và chạy 

Yêu cầu Node.js 18 trở lên.

1. Giải nén `Web checkpoint.zip` và mở thư mục `work5` bằng VS Code.
2. Mở Terminal tại thư mục dự án.
3. Cài thư viện cho MacOS:

   ```bash
   cd backend
   npm install
   ```
   Nếu dùng Linux hoặc Windows:
   ```bash
   cd backend
   Remove-Item -Recurse -Force node_modules
   npm install better-sqlite3@latest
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

## 4. Tài khoản kiểm thử được tạo lần đầu

Database tự tạo ba chi đoàn và ba tài khoản đã duyệt khi chạy lần đầu:

| Vai trò | Số điện thoại | Mật khẩu | Quyền |
|---|---|---|---|
| Bí thư | `0900000001` | `12345678` |
| Cán bộ Chi đoàn 1 | `0900000002` | `12345678` |
| Đoàn viên Chi đoàn 1 | `0900000003` | `12345678` |

Đây là tài khoản sample để demo. Đổi mật khẩu và thay thông tin mẫu trước khi dùng thật.

## 5. Chức năng đăng nhập và database

### Kiểm tra Database

- Khi Backend khởi động, `backend/database/db.js` tạo thư mục `data` và file `data/doan-vien.sqlite` nếu chưa có, sau đó chạy `backend/database/schema.sql` để tạo bảng.
- Khi đăng nhập, hàm `assertDatabaseReady()` trong `backend/services/authService.js` kiểm tra file database và bảng `users` có tồn tại, có thể truy vấn được hay không.
- Hàm `loginUser()` truy vấn số điện thoại trong bảng `users`, so sánh mật khẩu nhập vào với `password_hash` bằng bcrypt, rồi kiểm tra `account_status`.
- Chỉ tài khoản có `account_status = 'approved'` mới được cấp token đăng nhập. Tài khoản `pending`, `rejected` hoặc `suspended` không thể đăng nhập.

### Đăng nhập trên giao diện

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

Kiểm tra và xóa dữ liệu thủ công:
    ```bash
    cd backend
    node database-manager.js
    ```

## 7. Trợ lý AI

### Documents

Tài liệu dành cho AI được sử dụng để embedding được lưu trong thư mục RAG/documents. 
Tài liệu chung: `HƯỚNG DẪN TRỢ LÝ AI.pdf`, `KIẾN THỨC CHUNG VỀ ĐOÀN THANH NIÊN.pdf`, `KIẾN THỨC CHUNG VỀ ĐOÀN THANH NIÊN ĐỒNG NAI.pdf`, `TỔNG QUAN CHUNG VỀ ĐOÀN VIÊN SỐ.pdf`
Tài liệu cho bí thư: `BÍ THƯ.pdf`
Tài liệu cho cán bộ: `CÁN BỘ.pdf`
Tài liệu cho đoàn viên: `ĐOÀN VIÊN.pdf`

### Embedding Model

Sử dụng Bge-m3. Host Local thông qua Ollama.

### AI agent Model

Sử dụng Gwen3 8 tỷ tham số. Host Local thông qua Ollama.

### Workflow

```bash
             Người dùng
                  |
             Nhập câu hỏi
                  |
             Frontend Chatbox
                  |
               Backend
                  |
         Xác định vai trò người dùng
                  |
             Gửi câu hỏi
                  |
             RAG Pipeline
                  |
          Embedding câu hỏi
                  |
          Tìm kiếm Vector DB
                  |
          Lấy các đoạn tài liệu
                  |
          Xây dựng Context
                  |
             Gửi đến LLM
                  |
          Sinh câu trả lời
                  |
          Trả kết quả về Backend
                  |
          Hiển thị trên Chatbox
```