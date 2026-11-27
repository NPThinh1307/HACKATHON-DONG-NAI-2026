const express = require('express');
const db = require('../database/db');
const { authenticate } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

function recipientsFor(user, target, teamId) {
  const base = `SELECT id FROM users WHERE account_status='approved'`;
  if (user.role === 'secretary') {
    if (target === 'all_members') return db.prepare(`${base} AND role='member'`).all();
    if (target === 'all_officers') return db.prepare(`${base} AND role='officer'`).all();
    if (target === 'team_officers') return db.prepare(`${base} AND role='officer' AND team_id=?`).all(teamId);
  }
  if (user.role === 'officer') {
    if (target === 'secretary') return db.prepare(`${base} AND role='secretary'`).all();
    if (target === 'team_members') return db.prepare(`${base} AND role='member' AND team_id=?`).all(user.team_id);
  }
  if (user.role === 'member' && target === 'team_officers') return db.prepare(`${base} AND role='officer' AND team_id=?`).all(user.team_id);
  const e = new Error('Bạn không có quyền gửi thư đến nhóm người nhận này.'); e.status = 403; throw e;
}

router.get('/teams', (req,res) => {
  if(req.user.role!=='secretary') return res.status(403).json({message:'Không có quyền.'});
  res.json({teams:db.prepare('SELECT id,name FROM teams ORDER BY name').all()});
});
router.get('/', (req,res) => {
  const folder=req.query.folder==='sent'?'sent':'inbox';
  if(folder==='sent') {
    const rows=db.prepare(`SELECT m.id,m.subject,m.body,m.created_at,
      (SELECT COUNT(*) FROM message_attachments a WHERE a.message_id=m.id) attachment_count,
      (SELECT COUNT(*) FROM message_recipients mr WHERE mr.message_id=m.id) recipient_count,
      (SELECT GROUP_CONCAT(u.fullname, ', ') FROM message_recipients mr JOIN users u ON u.id=mr.recipient_id WHERE mr.message_id=m.id) recipient_names
      FROM messages m WHERE m.sender_id=? AND m.sender_deleted=0 ORDER BY m.created_at DESC`).all(req.user.id);
    return res.json({messages:rows});
  }
  const rows = db.prepare(`SELECT m.id,m.sender_id,m.subject,m.body,m.created_at,u.fullname AS sender_name,
    (SELECT COUNT(*) FROM message_attachments a WHERE a.message_id=m.id) AS attachment_count,
    mr.is_read FROM message_recipients mr JOIN messages m ON m.id=mr.message_id JOIN users u ON u.id=m.sender_id
    WHERE mr.recipient_id=? ORDER BY m.created_at DESC`).all(req.user.id);
  res.json({messages:rows});
});
router.get('/:id', (req,res) => {
  const folder=req.query.folder==='sent'?'sent':'inbox';
  let row;
  if(folder==='sent') {
    row=db.prepare(`SELECT m.*,u.fullname AS sender_name,
      (SELECT GROUP_CONCAT(u2.fullname, ', ') FROM message_recipients mr2 JOIN users u2 ON u2.id=mr2.recipient_id WHERE mr2.message_id=m.id) recipient_names
      FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.sender_id=? AND m.id=?`).get(req.user.id,req.params.id);
  } else {
    row=db.prepare(`SELECT m.*,u.fullname AS sender_name FROM message_recipients mr JOIN messages m ON m.id=mr.message_id JOIN users u ON u.id=m.sender_id WHERE mr.recipient_id=? AND m.id=?`).get(req.user.id,req.params.id);
    if(row) db.prepare('UPDATE message_recipients SET is_read=1,read_at=CURRENT_TIMESTAMP WHERE message_id=? AND recipient_id=?').run(row.id,req.user.id);
  }
  if(!row)return res.status(404).json({message:'Không tìm thấy thư.'});
  if(folder==='sent') row.recipient_names=db.prepare(`SELECT GROUP_CONCAT(u.fullname, ', ') names FROM message_recipients mr JOIN users u ON u.id=mr.recipient_id WHERE mr.message_id=?`).get(row.id).names||'';
  const attachments=db.prepare('SELECT id,filename,mimetype,size,data_base64 FROM message_attachments WHERE message_id=?').all(row.id);
  res.json({message:row,attachments});
});
router.post('/', (req,res) => {
 try {
  const subject=String(req.body.subject||'').trim(), body=String(req.body.body||'').trim(), target=String(req.body.target||'');
  if(!subject||!body)return res.status(400).json({message:'Vui lòng nhập tiêu đề và nội dung thư.'});
  const teamId=Number(req.body.teamId)||req.user.team_id;
  const recipients=recipientsFor(req.user,target,teamId).filter(x=>x.id!==req.user.id);
  if(!recipients.length)return res.status(400).json({message:'Không có người nhận phù hợp.'});
  const files=Array.isArray(req.body.attachments)?req.body.attachments:[];
  if(files.length>5)return res.status(400).json({message:'Mỗi thư tối đa 5 tệp.'});
  for(const f of files){if(!f.filename||!f.dataBase64||Buffer.byteLength(f.dataBase64,'base64')>4*1024*1024)return res.status(400).json({message:'Tệp không hợp lệ hoặc vượt quá 4 MB.'});}
  const save=db.transaction(()=>{
   const info=db.prepare('INSERT INTO messages(sender_id,subject,body,target_scope,target_team_id) VALUES(?,?,?,?,?)').run(req.user.id,subject,body,target,teamId);
   const id=Number(info.lastInsertRowid);
   const addRecipient=db.prepare('INSERT OR IGNORE INTO message_recipients(message_id,recipient_id) VALUES(?,?)');
   recipients.forEach(r=>addRecipient.run(id,r.id));
   const addFile=db.prepare('INSERT INTO message_attachments(message_id,filename,mimetype,size,data_base64) VALUES(?,?,?,?,?)');
   files.forEach(f=>addFile.run(id,String(f.filename).slice(0,255),String(f.mimetype||'application/octet-stream'),Number(f.size)||Buffer.byteLength(f.dataBase64,'base64'),f.dataBase64));
   return id;
  });
  const id=save();res.status(201).json({message:'Đã gửi thư thành công.',id,recipientCount:recipients.length});
 }catch(e){res.status(e.status||400).json({message:e.message||'Không thể gửi thư.'});}
});
router.delete('/sent/:id', (req,res) => {
  const owned=db.prepare('SELECT id FROM messages WHERE id=? AND sender_id=?').get(req.params.id,req.user.id);
  if(!owned)return res.status(404).json({message:'Không tìm thấy thư đã gửi.'});

  // Thu hồi trên toàn hệ thống: xóa bản ghi thư; các bản ghi người nhận
  // và tệp đính kèm sẽ tự động bị xóa nhờ ON DELETE CASCADE.
  const revoke=db.transaction(() => {
    db.prepare('DELETE FROM messages WHERE id=? AND sender_id=?').run(req.params.id,req.user.id);
  });
  revoke();
  res.json({message:'Đã thu hồi thư. Thư và tệp đính kèm đã bị xóa khỏi hộp thư của tất cả người nhận.'});
});
module.exports=router;
