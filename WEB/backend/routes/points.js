const express = require('express');
const db = require('../database/db');
const { authenticate, allowRoles } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

function summary(userId) {
  const total = db.prepare('SELECT COALESCE(SUM(points),0) AS total FROM point_records WHERE user_id=?').get(userId).total;
  return Math.max(0, Math.min(100, total));
}

router.get('/me', (req, res) => {
  const rows = db.prepare(`SELECT p.id,p.points,p.category,p.description,p.created_at,e.title AS event_title
    FROM point_records p LEFT JOIN events e ON e.id=p.event_id WHERE p.user_id=? ORDER BY p.created_at DESC,p.id DESC`).all(req.user.id);
  const total = summary(req.user.id);
  res.json({ total, classification: total >= 90 ? 'Xuất sắc' : total >= 80 ? 'Tốt' : total >= 65 ? 'Khá' : total >= 50 ? 'Trung bình' : 'Cần cố gắng', records: rows });
});

router.get('/team', allowRoles('officer'), (req, res) => {
  const users = db.prepare(`SELECT u.id,u.fullname,u.member_code,
      COALESCE((SELECT SUM(p.points) FROM point_records p WHERE p.user_id=u.id),0) AS total
    FROM users u WHERE u.team_id=? AND u.role='member' AND u.account_status='approved' ORDER BY u.fullname`).all(req.user.team_id);
  res.json({ members: users.map(u => ({ ...u, total: Math.max(0, Math.min(100, u.total)) })) });
});

router.post('/:userId/manual', allowRoles('officer'), (req, res) => {
  const userId = Number(req.params.userId);
  const points = Number(req.body?.points);
  const category = String(req.body?.category || '').trim();
  const description = String(req.body?.description || '').trim();
  if (!Number.isSafeInteger(userId) || !Number.isInteger(points) || points < -100 || points > 100 || !category || !description) return res.status(400).json({ message: 'Vui lòng nhập đoàn viên, điểm (-100 đến 100), nội dung và hạng mục hợp lệ.' });
  const target = db.prepare(`SELECT id FROM users WHERE id=? AND team_id=? AND role='member' AND account_status='approved'`).get(userId, req.user.team_id);
  if (!target) return res.status(404).json({ message: 'Không tìm thấy đoàn viên thuộc chi đoàn của bạn.' });
  db.prepare(`INSERT INTO point_records(user_id,points,category,description,source_type,awarded_by) VALUES(?,?,?,?,'manual',?)`).run(userId, points, category, description, req.user.id);
  res.status(201).json({ success: true, total: summary(userId), message: 'Đã cập nhật điểm rèn luyện.' });
});

module.exports = router;
