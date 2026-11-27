const jwt = require('jsonwebtoken');
const db = require('../database/db');

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ message: 'Vui lòng đăng nhập.' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = db.prepare(`SELECT id, fullname, phone, team_id, role, member_code, account_status
      FROM users WHERE id = ?`).get(payload.sub);
    if (!user || user.account_status !== 'approved') {
      return res.status(401).json({ message: 'Tài khoản không còn hiệu lực. Vui lòng đăng nhập lại.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Phiên đăng nhập hết hạn hoặc không hợp lệ.' });
  }
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác này.' });
    }
    next();
  };
}

module.exports = { authenticate, allowRoles };
