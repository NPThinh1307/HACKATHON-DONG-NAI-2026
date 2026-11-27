const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../database/db');

function registrationError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizePhone(value) {
  return String(value || '').replace(/[\s().-]/g, '');
}

/**
 * In thông tin hồ sơ vừa đăng ký ra Terminal đang chạy Backend.
 * Không in mật khẩu hoặc toàn bộ CCCD để tránh lộ dữ liệu nhạy cảm.
 */
function printRegistrationInfo(userInfo) {
  const roleLabel = userInfo.role === 'officer' ? 'Cán bộ chi đoàn' : 'Đoàn viên';
  const cccdMasked = userInfo.cccdLast4
    ? `••••••••${userInfo.cccdLast4}`
    : 'Không có';

  console.log('\n========== THÔNG TIN ĐĂNG KÝ NGƯỜI DÙNG ==========');
  console.log(`Mã người dùng: ${userInfo.userId}`);
  console.log(`Họ và tên: ${userInfo.fullname}`);
  console.log(`Ngày sinh: ${userInfo.dob}`);
  console.log(`Giới tính: ${userInfo.gender}`);
  console.log(`Email: ${userInfo.email}`);
  console.log(`Số điện thoại: ${userInfo.phone}`);
  console.log(`CCCD: ${cccdMasked}`);
  console.log(`Chi đoàn: ${userInfo.teamName}`);
  console.log(`Vai trò đăng ký: ${roleLabel}`);
  console.log(`Trạng thái sinh hoạt: ${userInfo.memberStatus}`);
  console.log(`Trạng thái tài khoản: ${userInfo.accountStatus}`);
  console.log('==================================================\n');
}

function protectCccd(value) {
  const key = crypto.createHash('sha256')
    .update(process.env.APP_ENCRYPTION_KEY)
    .digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const hash = crypto.createHmac('sha256', process.env.APP_ENCRYPTION_KEY)
    .update(value)
    .digest('hex');

  return {
    encrypted: [iv, tag, encrypted].map(part => part.toString('hex')).join(':'),
    hash,
    last4: value.slice(-4)
  };
}

/**
 * Nhận và xử lý toàn bộ dữ liệu từ form đăng ký.
 * Các trường: fullname, dob, phone, cccd, teamName, role, status, password.
 */
async function registerUser({
  fullname,
  gender,
  email,
  dob,
  phone,
  cccd,
  teamName,
  role,
  status,
  password
}) {
  fullname = String(fullname || '').trim();
  gender = String(gender || '');
  email = String(email || '').trim().toLowerCase();
  dob = String(dob || '');
  phone = normalizePhone(phone);
  cccd = String(cccd || '').replace(/\s/g, '');
  teamName = String(teamName || '').trim();
  role = String(role || '');
  const memberStatus = String(status || 'Đang ở địa phương');
  password = String(password || '');

  if (fullname.length < 2 || fullname.length > 120) {
    throw registrationError('Họ tên phải từ 2 đến 120 ký tự.');
  }
  if (!['Nam','Nữ'].includes(gender)) {
    throw registrationError('Vui lòng chọn giới tính Nam hoặc Nữ.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw registrationError('Địa chỉ email không hợp lệ.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(Date.parse(dob)) || new Date(dob) > new Date()) {
    throw registrationError('Ngày sinh không hợp lệ.');
  }
  if (!/^\+?\d{9,15}$/.test(phone)) {
    throw registrationError('Số điện thoại không hợp lệ.');
  }
  if (!/^\d{9,12}$/.test(cccd)) {
    throw registrationError('CCCD phải gồm 9–12 chữ số.');
  }
  if (!['member', 'officer'].includes(role)) {
    throw registrationError('Vai trò đăng ký không hợp lệ.');
  }
  if (!['Đang ở địa phương', 'Đi làm xa', 'Chuyển sinh hoạt'].includes(memberStatus)) {
    throw registrationError('Trạng thái sinh hoạt không hợp lệ.');
  }
  if (password.length < 8) {
    throw registrationError('Mật khẩu phải có ít nhất 8 ký tự.');
  }

  const team = db.prepare('SELECT id FROM teams WHERE name = ?').get(teamName);
  if (!team) {
    throw registrationError('Chi đoàn không tồn tại. Vui lòng chọn lại.');
  }

  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    throw registrationError('Email đã được sử dụng.', 409);
  }

  if (db.prepare('SELECT id FROM users WHERE phone = ?').get(phone)) {
    throw registrationError('Số điện thoại đã được sử dụng.', 409);
  }

  const secured = protectCccd(cccd);
  if (db.prepare('SELECT id FROM users WHERE cccd_hash = ?').get(secured.hash)) {
    throw registrationError('CCCD đã được sử dụng để đăng ký.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const result = db.prepare(`
    INSERT INTO users (
      fullname, gender, email, dob, phone, cccd_encrypted, cccd_hash, cccd_last4,
      team_id, role, member_status, password_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    fullname, gender, email, dob, phone, secured.encrypted, secured.hash, secured.last4,
    team.id, role, memberStatus, passwordHash
  );

  const userId = Number(result.lastInsertRowid);
  const accountStatus = 'pending';

  // Chỉ in sau khi database đã lưu hồ sơ thành công.
  printRegistrationInfo({
    userId,
    fullname,
    dob,
    gender,
    email,
    phone,
    cccdLast4: secured.last4,
    teamName,
    role,
    memberStatus,
    accountStatus
  });

  return {
    userId,
    role,
    accountStatus,
    message: role === 'member'
      ? 'Đã gửi đăng ký. Hồ sơ đang chờ cán bộ chi đoàn phê duyệt.'
      : 'Đã gửi đăng ký. Hồ sơ đang chờ Bí thư Đoàn cơ sở phê duyệt.'
  };
}

module.exports = { registerUser, printRegistrationInfo };
