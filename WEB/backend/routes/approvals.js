const express = require('express');
const db = require('../database/db');
const { authenticate, allowRoles } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);
router.use(allowRoles('officer', 'secretary'));

router.get('/', (req, res) => {
  const rows = req.user.role === 'officer'
    ? db.prepare(`SELECT u.id,u.fullname,u.dob,u.phone,u.cccd_last4,u.member_status,u.role,u.created_at,t.name AS team_name
        FROM users u JOIN teams t ON t.id=u.team_id
        WHERE u.account_status='pending' AND u.role='member' AND u.team_id=? ORDER BY u.created_at ASC`).all(req.user.team_id)
    : db.prepare(`SELECT u.id,u.fullname,u.dob,u.phone,u.cccd_last4,u.member_status,u.role,u.created_at,t.name AS team_name
        FROM users u JOIN teams t ON t.id=u.team_id
        WHERE u.account_status='pending' AND u.role='officer' ORDER BY u.created_at ASC`).all();
  res.json({ requests: rows });
});

router.post('/:id/approve', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ message: 'Mã hồ sơ không hợp lệ.' });
  const tx = db.transaction(() => {
    const target = db.prepare('SELECT * FROM users WHERE id=?').get(id);
    if (!target || target.account_status !== 'pending') throw new Error('Hồ sơ không tồn tại hoặc đã được xử lý.');
    if (req.user.role === 'officer' && (target.role !== 'member' || target.team_id !== req.user.team_id)) throw new Error('Cán bộ chỉ được duyệt đăng ký đoàn viên thuộc chi đoàn mình.');
    if (req.user.role === 'secretary' && target.role !== 'officer') throw new Error('Bí thư chỉ duyệt hồ sơ đăng ký cán bộ.');
    const year = new Date().getFullYear();
    const code = `DV${year}${String(target.id).padStart(6, '0')}`;
    db.prepare(`UPDATE users SET account_status='approved', member_code=?, approved_by=?, approved_at=CURRENT_TIMESTAMP
      WHERE id=? AND account_status='pending'`).run(code, req.user.id, id);
    return code;
  });
  try { const memberCode = tx(); return res.json({ success: true, message: 'Đã phê duyệt hồ sơ.', memberCode }); }
  catch (error) { return res.status(400).json({ message: error.message }); }
});

router.post('/:id/reject', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ message: 'Mã hồ sơ không hợp lệ.' });
  const target = db.prepare('SELECT * FROM users WHERE id=? AND account_status=\'pending\'').get(id);
  if (!target) return res.status(404).json({ message: 'Hồ sơ không tồn tại hoặc đã được xử lý.' });
  if (req.user.role === 'officer' && (target.role !== 'member' || target.team_id !== req.user.team_id)) return res.status(403).json({ message: 'Cán bộ chỉ được từ chối đăng ký đoàn viên thuộc chi đoàn mình.' });
  if (req.user.role === 'secretary' && target.role !== 'officer') return res.status(403).json({ message: 'Bí thư chỉ xử lý hồ sơ đăng ký cán bộ.' });
  db.prepare(`UPDATE users SET account_status='rejected', rejected_by=?, rejected_at=CURRENT_TIMESTAMP WHERE id=?`).run(req.user.id,id);
  res.json({ success: true, message: 'Đã từ chối hồ sơ.' });
});

module.exports = router;
