const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, '..', '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, 'doan-vien.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
// Migrations an toàn cho database đã tạo ở các phiên bản trước.
const userColumns = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
if (!userColumns.includes('gender')) db.exec("ALTER TABLE users ADD COLUMN gender TEXT CHECK (gender IS NULL OR gender IN ('Nam','Nữ'))");
if (!userColumns.includes('email')) db.exec('ALTER TABLE users ADD COLUMN email TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users(email) WHERE email IS NOT NULL AND email <> \'\'');
// Bảng Todo cá nhân, tự tạo cho cả database đã tồn tại.
db.exec(`CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, sender_id INTEGER NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, target_scope TEXT NOT NULL, target_team_id INTEGER, sender_deleted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(sender_id) REFERENCES users(id)); CREATE TABLE IF NOT EXISTS message_recipients (message_id INTEGER NOT NULL, recipient_id INTEGER NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, read_at TEXT, PRIMARY KEY(message_id,recipient_id), FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE, FOREIGN KEY(recipient_id) REFERENCES users(id) ON DELETE CASCADE); CREATE INDEX IF NOT EXISTS idx_message_recipient ON message_recipients(recipient_id,is_read); CREATE TABLE IF NOT EXISTS message_attachments (id INTEGER PRIMARY KEY AUTOINCREMENT, message_id INTEGER NOT NULL, filename TEXT NOT NULL, mimetype TEXT NOT NULL, size INTEGER NOT NULL, data_base64 TEXT NOT NULL, FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE);`);
const messageColumns = db.prepare('PRAGMA table_info(messages)').all().map(c => c.name);
if (!messageColumns.includes('sender_deleted')) db.exec('ALTER TABLE messages ADD COLUMN sender_deleted INTEGER NOT NULL DEFAULT 0');
db.exec(`CREATE TABLE IF NOT EXISTS todos (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL, due_date TEXT, completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0,1)), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE); CREATE INDEX IF NOT EXISTS idx_todos_user ON todos(user_id, completed, due_date);`);

const seed = db.transaction(() => {
  const insertTeam = db.prepare('INSERT OR IGNORE INTO teams(name) VALUES (?)');
  ['Chi đoàn 1', 'Chi đoàn 2', 'Chi đoàn 3'].forEach(name => insertTeam.run(name));
  const team1 = db.prepare('SELECT id FROM teams WHERE name = ?').get('Chi đoàn 1').id;
  const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (count === 0) {
    const insertUser = db.prepare(`INSERT INTO users
      (fullname, dob, phone, cccd_encrypted, cccd_hash, cccd_last4, team_id, role,
       member_status, password_hash, account_status, member_code)
      VALUES (?, ?, ?, 'seed-encrypted', ?, '0000', ?, ?, 'Đang ở địa phương', ?, 'approved', ?)`);
    insertUser.run('Bí thư hệ thống', '1985-01-01', '0900000001', 'seed-secretary-cccd', team1,
      'secretary', bcrypt.hashSync('12345678', 10), null);
    insertUser.run('Cán bộ Chi đoàn 1', '1995-01-01', '0900000002', 'seed-officer-cccd', team1,
      'officer', bcrypt.hashSync('12345678', 10), 'DV2026000002');
  }
});
seed();
// Bổ sung thông tin mẫu cho các tài khoản demo cũ nếu chưa có.
db.prepare("UPDATE users SET gender=COALESCE(gender, CASE WHEN role='secretary' THEN 'Nam' ELSE 'Nam' END), email=COALESCE(email, CASE WHEN phone='0900000001' THEN 'bithu.demo@example.com' WHEN phone='0900000002' THEN 'canbo1.demo@example.com' WHEN phone='0900000003' THEN 'doanvien1.demo@example.com' ELSE NULL END) WHERE phone IN ('0900000001','0900000002','0900000003')").run();
// Tài khoản đoàn viên mẫu thuộc Chi đoàn 1; chỉ tạo nếu chưa tồn tại.
const team1Id = db.prepare("SELECT id FROM teams WHERE name='Chi đoàn 1'").get().id;
if (!db.prepare("SELECT id FROM users WHERE phone='0900000003'").get()) {
  const bcrypt = require('bcryptjs');
  db.prepare(`INSERT INTO users(fullname,gender,email,dob,phone,cccd_encrypted,cccd_hash,cccd_last4,team_id,role,member_status,password_hash,account_status,member_code) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run('Đoàn viên mẫu Chi đoàn 1','Nam','doanvien1.demo@example.com','2003-05-20','0900000003','seed-member-encrypted','seed-member-cccd-hash','0003',team1Id,'member','Đang ở địa phương',bcrypt.hashSync('12345678',10),'approved','DV2026000003');
}

module.exports = db;
