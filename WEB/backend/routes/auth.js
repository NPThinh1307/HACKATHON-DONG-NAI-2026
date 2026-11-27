const express = require('express');
const { loginUser } = require('../services/authService');
const { registerUser } = require('../services/registrationService');
const db = require('../database/db');
const { authenticate } = require('../middleware/auth');
const router = express.Router();


router.post('/register', async (req, res) => {
  try {
    // Chuyển toàn bộ trường từ form đăng ký vào hàm xử lý backend.
    const result = await registerUser({
      fullname: req.body.fullname,
      gender: req.body.gender,
      email: req.body.email,
      dob: req.body.dob,
      phone: req.body.phone,
      cccd: req.body.cccd,
      teamName: req.body.teamName,
      role: req.body.role,
      status: req.body.status,
      password: req.body.password
    });

    return res.status(201).json({
      success: true,
      userId: result.userId,
      message: result.message
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error('register error:', error);
    return res.status(500).json({ message: 'Không thể gửi đăng ký lúc này.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const result = await loginUser({
      phone: req.body.phone,
      password: req.body.password
    });
    return res.json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error('login error:', error);
    return res.status(500).json({ message: 'Không thể đăng nhập lúc này.' });
  }
});

router.get('/me', authenticate, (req, res) => {
  const user = db.prepare(`SELECT u.id,u.fullname,u.gender,u.email,u.phone,u.dob,u.member_status,u.cccd_last4,u.role,u.team_id,u.member_code,t.name AS team_name
    FROM users u JOIN teams t ON t.id=u.team_id WHERE u.id=?`).get(req.user.id);
  if (!user) return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
  res.json({ user: { id: user.id, fullname: user.fullname, gender: user.gender, email: user.email, phone: user.phone, role: user.role, teamId: user.team_id, teamName: user.team_name || '', memberCode: user.member_code || null, dob: user.dob, memberStatus: user.member_status, cccdLast4: user.cccd_last4 } });
});

module.exports = router;
