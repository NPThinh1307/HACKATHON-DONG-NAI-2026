const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database/db');

const DATABASE_PATH = path.join(__dirname, '..', '..', 'data', 'doan-vien.sqlite');

function authError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizePhone(value) {
  return String(value || '').replace(/[\s().-]/g, '');
}

/**
 * Đảm bảo file SQLite và bảng users đã sẵn sàng trước khi truy vấn đăng nhập.
 * database/db.js sẽ tự khởi tạo file và schema khi Backend được khởi động.
 */
function assertDatabaseReady() {
  if (!fs.existsSync(DATABASE_PATH)) {
    throw authError('Database chưa tồn tại. Hãy khởi động lại Backend để hệ thống khởi tạo database.', 503);
  }

  try {
    const table = db.prepare(`
      SELECT name FROM sqlite_master
      WHERE type = 'table' AND name = 'users'
    `).get();
    if (!table) {
      throw authError('Database chưa có bảng users. Vui lòng kiểm tra backend/database/schema.sql.', 503);
    }
  } catch (error) {
    if (error.statusCode) throw error;
    throw authError('Không thể truy cập database. Vui lòng kiểm tra file data/doan-vien.sqlite.', 503);
  }
}

function toPublicUser(user) {
  return {
    id: user.id,
    fullname: user.fullname,
    gender: user.gender || null,
    email: user.email || null,
    phone: user.phone,
    role: user.role,
    teamId: user.team_id,
    teamName: user.team_name || '',
    memberCode: user.member_code || null,
    dob: user.dob || null,
    memberStatus: user.member_status || '',
    cccdLast4: user.cccd_last4 || null
  };
}

/**
 * Đăng nhập bằng số điện thoại và mật khẩu.
 * Chỉ tài khoản có trong database, đúng mật khẩu và đã được duyệt mới đăng nhập được.
 */
async function loginUser({ phone, password }) {
  phone = normalizePhone(phone);
  password = String(password || '');

  if (!/^\+?\d{9,15}$/.test(phone)) {
    throw authError('Vui lòng nhập số điện thoại hợp lệ.');
  }
  if (!password) {
    throw authError('Vui lòng nhập mật khẩu.');
  }

  assertDatabaseReady();

  const user = db.prepare(`
    SELECT u.id, u.fullname, u.gender, u.email, u.phone, u.dob, u.member_status, u.cccd_last4, u.role, u.team_id, u.member_code,
           u.password_hash, u.account_status, t.name AS team_name
    FROM users u
    LEFT JOIN teams t ON t.id = u.team_id
    WHERE u.phone = ?
  `).get(phone);

  // Không tiết lộ số điện thoại có tồn tại trong hệ thống hay không.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw authError('Số điện thoại hoặc mật khẩu không chính xác.', 401);
  }

  if (user.account_status === 'pending') {
    throw authError('Tài khoản đang chờ phê duyệt. Bạn chưa thể đăng nhập.', 403);
  }
  if (user.account_status === 'rejected') {
    throw authError('Yêu cầu đăng ký đã bị từ chối. Vui lòng liên hệ cấp quản lý.', 403);
  }
  if (user.account_status !== 'approved') {
    throw authError('Tài khoản hiện không hoạt động.', 403);
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw authError('Máy chủ chưa cấu hình JWT_SECRET hợp lệ.', 503);
  }

  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '12h' });
  return { token, user: toPublicUser(user) };
}

module.exports = { loginUser, assertDatabaseReady };
