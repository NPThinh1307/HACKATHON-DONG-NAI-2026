const express = require('express');
const db = require('../database/db');
const { authenticate } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);
router.get('/', (req,res) => {
  const u=req.user, now=new Date().toISOString();
  const approved="account_status='approved'";
  let data={role:u.role,teamName:db.prepare('SELECT name FROM teams WHERE id=?').get(u.team_id)?.name||''};
  if(u.role==='member'){
    data.eventsJoined=db.prepare("SELECT COUNT(*) n FROM event_attendance WHERE user_id=?").get(u.id).n;
    data.upcoming=db.prepare("SELECT COUNT(*) n FROM events WHERE team_id=? AND status='published' AND starts_at>=?").get(u.team_id,now).n;
    data.points=Math.max(0,Math.min(100,db.prepare('SELECT COALESCE(SUM(points),0) n FROM point_records WHERE user_id=?').get(u.id).n));
    data.registrations=db.prepare("SELECT COUNT(*) n FROM event_registrations WHERE user_id=? AND status='registered'").get(u.id).n;
  } else if(u.role==='officer'){
    data.members=db.prepare(`SELECT COUNT(*) n FROM users WHERE team_id=? AND role='member' AND ${approved}`).get(u.team_id).n;
    data.local=db.prepare(`SELECT COUNT(*) n FROM users WHERE team_id=? AND role='member' AND ${approved} AND member_status='Đang ở địa phương'`).get(u.team_id).n;
    data.pending=db.prepare("SELECT COUNT(*) n FROM users WHERE team_id=? AND role='member' AND account_status='pending'").get(u.team_id).n;
    data.events=db.prepare("SELECT COUNT(*) n FROM events WHERE team_id=? AND strftime('%Y-%m',starts_at)=strftime('%Y-%m','now')").get(u.team_id).n;
  } else {
    data.teams=db.prepare('SELECT COUNT(*) n FROM teams').get().n;
    data.members=db.prepare(`SELECT COUNT(*) n FROM users WHERE role='member' AND ${approved}`).get().n;
    data.officers=db.prepare(`SELECT COUNT(*) n FROM users WHERE role='officer' AND ${approved}`).get().n;
    data.pending=db.prepare("SELECT COUNT(*) n FROM users WHERE role='officer' AND account_status='pending'").get().n;
  }
  res.json(data);
});
router.get('/members', (req,res)=>{
 if(!['officer','secretary'].includes(req.user.role)) return res.status(403).json({message:'Không có quyền xem danh sách.'});
 const where=req.user.role==='officer'?'u.team_id=? AND u.role=\'member\'':'u.role=\'member\'';
 const params=req.user.role==='officer'?[req.user.team_id]:[];
 const rows=db.prepare(`SELECT u.id,u.fullname,u.member_code,u.phone,u.member_status,t.name team_name FROM users u JOIN teams t ON t.id=u.team_id WHERE ${where} AND u.account_status='approved' ORDER BY u.fullname`).all(...params);
 res.json({members:rows,counts:{total:rows.length,local:rows.filter(x=>x.member_status==='Đang ở địa phương').length,away:rows.filter(x=>x.member_status==='Đi làm xa').length,transfer:rows.filter(x=>x.member_status==='Chuyển sinh hoạt').length}});
});

router.post('/organization/teams',(req,res)=>{
  if(req.user.role!=='secretary') return res.status(403).json({message:'Chỉ Bí thư Đoàn cơ sở được tạo chi đoàn.'});
  const name=String(req.body?.name||'').trim().replace(/\\s+/g,' ');
  if(!name) return res.status(400).json({message:'Vui lòng nhập tên chi đoàn.'});
  if(name.length>100) return res.status(400).json({message:'Tên chi đoàn không được vượt quá 100 ký tự.'});
  const exists=db.prepare('SELECT id FROM teams WHERE lower(name)=lower(?)').get(name);
  if(exists) return res.status(409).json({message:'Tên chi đoàn đã tồn tại.'});
  try {
    const result=db.prepare('INSERT INTO teams(name) VALUES(?)').run(name);
    const team=db.prepare('SELECT id,name,created_at FROM teams WHERE id=?').get(result.lastInsertRowid);
    return res.status(201).json({message:'Tạo chi đoàn thành công.',team});
  } catch(error) {
    console.error('Create team error:',error);
    return res.status(500).json({message:'Không thể tạo chi đoàn. Vui lòng thử lại.'});
  }
});

router.get('/organization',(req,res)=>{
 if(req.user.role!=='secretary') return res.status(403).json({message:'Chỉ Bí thư Đoàn cơ sở được xem thống kê toàn cơ sở.'});
 const teams=db.prepare(`SELECT t.id,t.name,
  (SELECT COUNT(*) FROM users u WHERE u.team_id=t.id AND u.role='member' AND u.account_status='approved') members,
  (SELECT COUNT(*) FROM users u WHERE u.team_id=t.id AND u.role='officer' AND u.account_status='approved') officers,
  (SELECT GROUP_CONCAT(u.fullname, ', ') FROM users u WHERE u.team_id=t.id AND u.role='officer' AND u.account_status='approved') officer_names,
  (SELECT COUNT(*) FROM events e WHERE e.team_id=t.id AND e.status='published') events
  FROM teams t ORDER BY t.name`).all();
 const totals=db.prepare(`SELECT (SELECT COUNT(*) FROM events WHERE strftime('%Y-%m',starts_at)=strftime('%Y-%m','now')) month_events,
  (SELECT COUNT(*) FROM event_registrations WHERE status IN ('registered','attended')) registrations,
  (SELECT COUNT(*) FROM event_attendance) attendance`).get();
 const members=db.prepare("SELECT COUNT(*) n FROM users WHERE role='member' AND account_status='approved'").get().n;
 const officers=db.prepare("SELECT COUNT(*) n FROM users WHERE role='officer' AND account_status='approved'").get().n;
 res.json({teams,members,officers,monthEvents:totals.month_events,attendanceRate:totals.registrations?Math.round(totals.attendance/totals.registrations*100):0,registrations:totals.registrations,attendance:totals.attendance});
});
module.exports=router;
