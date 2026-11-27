const express = require('express');
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
const db = require('../database/db');
const { authenticate, allowRoles } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

function parseDate(value) { const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d; }

// Lịch sử đăng ký/điểm danh của đoàn viên hiện tại.
router.get('/history', allowRoles('member'), (req, res) => {
  const rows = db.prepare(`SELECT e.id,e.title,e.starts_at,e.ends_at,e.points,r.status AS registration_status,a.checked_in_at,
      EXISTS(SELECT 1 FROM point_records p WHERE p.event_id=e.id AND p.user_id=? AND p.source_type='event') AS points_awarded
    FROM event_registrations r JOIN events e ON e.id=r.event_id
    LEFT JOIN event_attendance a ON a.event_id=e.id AND a.user_id=r.user_id
    WHERE r.user_id=? ORDER BY e.starts_at DESC`).all(req.user.id, req.user.id);
  res.json({ history: rows });
});

// Danh sách sự kiện: đoàn viên chỉ thấy sự kiện của chi đoàn mình.
router.get('/', (req, res) => {
  const rows = db.prepare(`SELECT e.*, u.fullname AS creator_name,
      (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id=e.id AND r.status IN ('registered','attended')) AS registration_count,
      (SELECT COUNT(*) FROM event_attendance a WHERE a.event_id=e.id) AS attendance_count,
      EXISTS(SELECT 1 FROM event_registrations r WHERE r.event_id=e.id AND r.user_id=? AND r.status IN ('registered','attended')) AS is_registered,
      EXISTS(SELECT 1 FROM event_attendance a WHERE a.event_id=e.id AND a.user_id=?) AS is_attended
    FROM events e JOIN users u ON u.id=e.created_by
    WHERE e.team_id=? AND e.status='published' ORDER BY e.starts_at ASC`).all(req.user.id, req.user.id, req.user.team_id);
  res.json({ events: rows });
});

router.post('/', allowRoles('officer'), (req, res) => {
  const { title, description = '', location, startsAt, endsAt, registrationDeadline = null, points = 0 } = req.body || {};
  const start = parseDate(startsAt), end = parseDate(endsAt), deadline = registrationDeadline ? parseDate(registrationDeadline) : null;
  const score = Number(points);
  if (!String(title || '').trim() || !String(location || '').trim() || !start || !end || end <= start) return res.status(400).json({ message: 'Vui lòng nhập tên, địa điểm và thời gian hợp lệ; thời gian kết thúc phải sau thời gian bắt đầu.' });
  if (!Number.isInteger(score) || score < 0 || score > 100) return res.status(400).json({ message: 'Điểm sự kiện phải là số nguyên từ 0 đến 100.' });
  if (registrationDeadline && (!deadline || deadline > start)) return res.status(400).json({ message: 'Hạn đăng ký phải hợp lệ và không sau thời gian bắt đầu.' });
  const result = db.prepare(`INSERT INTO events(title,description,location,starts_at,ends_at,registration_deadline,points,team_id,created_by)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(String(title).trim(), String(description).trim(), String(location).trim(), start.toISOString(), end.toISOString(), deadline ? deadline.toISOString() : null, score, req.user.team_id, req.user.id);
  res.status(201).json({ success: true, eventId: result.lastInsertRowid, message: 'Đã tạo sự kiện.' });
});

router.post('/:id/register', allowRoles('member'), (req, res) => {
  const eventId = Number(req.params.id);
  const event = db.prepare(`SELECT * FROM events WHERE id=? AND team_id=? AND status='published'`).get(eventId, req.user.team_id);
  if (!event) return res.status(404).json({ message: 'Không tìm thấy sự kiện trong chi đoàn của bạn.' });
  if (event.registration_deadline && Date.now() > new Date(event.registration_deadline).getTime()) return res.status(400).json({ message: 'Đã hết hạn đăng ký sự kiện.' });
  if (Date.now() > new Date(event.starts_at).getTime()) return res.status(400).json({ message: 'Sự kiện đã bắt đầu, không thể đăng ký.' });
  try {
    db.prepare(`INSERT INTO event_registrations(event_id,user_id,status) VALUES(?,?,'registered')
      ON CONFLICT(event_id,user_id) DO UPDATE SET status='registered', registered_at=CURRENT_TIMESTAMP`).run(eventId, req.user.id);
    res.json({ success: true, message: 'Đăng ký tham gia thành công.' });
  } catch (error) { console.error(error); res.status(500).json({ message: 'Không thể đăng ký sự kiện.' }); }
});

router.delete('/:id/register', allowRoles('member'), (req, res) => {
  const eventId = Number(req.params.id);
  const result = db.prepare(`UPDATE event_registrations SET status='cancelled' WHERE event_id=? AND user_id=? AND status='registered'`).run(eventId, req.user.id);
  if (!result.changes) return res.status(404).json({ message: 'Không tìm thấy lượt đăng ký có thể hủy.' });
  res.json({ success: true, message: 'Đã hủy đăng ký.' });
});

// QR là token ký số, chỉ dùng cho một sự kiện và hết hạn sau khi sự kiện kết thúc 24 giờ.
router.get('/:id/qr', allowRoles('officer'), async (req, res) => {
  const eventId = Number(req.params.id);
  const event = db.prepare(`SELECT * FROM events WHERE id=? AND team_id=? AND status='published'`).get(eventId, req.user.team_id);
  if (!event) return res.status(404).json({ message: 'Không tìm thấy sự kiện do bạn quản lý.' });
  const expiresIn = Math.max(60, Math.floor((new Date(event.ends_at).getTime() + 24 * 60 * 60 * 1000 - Date.now()) / 1000));
  try {
    const qrToken = jwt.sign({ purpose: 'event_checkin', eventId: event.id, teamId: event.team_id }, process.env.JWT_SECRET, { expiresIn });
    const qrDataUrl = await QRCode.toDataURL(qrToken, { errorCorrectionLevel: 'H', margin: 2, width: 320 });
    res.json({ event: { id: event.id, title: event.title, startsAt: event.starts_at, endsAt: event.ends_at }, qrToken, qrDataUrl });
  } catch (error) { console.error('QR generation error:', error); res.status(500).json({ message: 'Không thể tạo mã QR lúc này.' }); }
});

router.post('/check-in', allowRoles('member'), (req, res) => {
  const { qrToken } = req.body || {};
  if (!qrToken) return res.status(400).json({ message: 'Thiếu dữ liệu QR.' });
  let payload;
  try { payload = jwt.verify(qrToken, process.env.JWT_SECRET); }
  catch { return res.status(400).json({ message: 'Mã QR không hợp lệ hoặc đã hết hạn.' }); }
  if (payload.purpose !== 'event_checkin' || !Number.isInteger(payload.eventId)) return res.status(400).json({ message: 'QR không phải mã điểm danh sự kiện.' });
  const event = db.prepare(`SELECT * FROM events WHERE id=? AND team_id=? AND status='published'`).get(payload.eventId, req.user.team_id);
  if (!event) return res.status(404).json({ message: 'Sự kiện không thuộc chi đoàn của bạn hoặc không còn hoạt động.' });
  const registered = db.prepare(`SELECT id FROM event_registrations WHERE event_id=? AND user_id=? AND status IN ('registered','attended')`).get(event.id, req.user.id);
  if (!registered) return res.status(403).json({ message: 'Bạn cần đăng ký sự kiện trước khi quét điểm danh.' });
  const now = Date.now();
  if (now < new Date(event.starts_at).getTime() - 60 * 60 * 1000 || now > new Date(event.ends_at).getTime() + 24 * 60 * 60 * 1000) return res.status(400).json({ message: 'Chưa đến thời gian hoặc đã quá hạn điểm danh.' });
  try {
    const tx = db.transaction(() => {
      db.prepare('INSERT INTO event_attendance(event_id,user_id) VALUES(?,?)').run(event.id, req.user.id);
      db.prepare(`UPDATE event_registrations SET status='attended' WHERE event_id=? AND user_id=?`).run(event.id, req.user.id);
      if (event.points > 0) db.prepare(`INSERT INTO point_records(user_id,event_id,points,category,description,source_type,awarded_by)
        VALUES(?,?,?,'Tham gia sự kiện',?,'event',?)`).run(req.user.id, event.id, event.points, `Điểm danh: ${event.title}`, event.created_by);
    });
    tx();
    return res.json({ success: true, message: 'Điểm danh thành công.', pointsAwarded: event.points, eventTitle: event.title });
  } catch (error) {
    if (String(error.code || '').includes('SQLITE_CONSTRAINT')) return res.status(409).json({ message: 'Bạn đã điểm danh sự kiện này trước đó.' });
    console.error(error); return res.status(500).json({ message: 'Không thể ghi nhận điểm danh.' });
  }
});

router.get('/:id/attendees', allowRoles('officer'), (req, res) => {
  const eventId = Number(req.params.id);
  const event = db.prepare('SELECT id FROM events WHERE id=? AND team_id=?').get(eventId, req.user.team_id);
  if (!event) return res.status(404).json({ message: 'Không tìm thấy sự kiện.' });
  const attendees = db.prepare(`SELECT u.id,u.fullname,u.member_code,u.phone,a.checked_in_at
    FROM event_attendance a JOIN users u ON u.id=a.user_id WHERE a.event_id=? ORDER BY a.checked_in_at`).all(eventId);
  res.json({ attendees });
});

module.exports = router;
