const express=require('express');
const path=require('path');
const fs=require('fs');
const db=require('../database/db');
const {authenticate,allowRoles}=require('../middleware/auth');
const ExcelJS=require('exceljs');
const crypto=require('crypto');
const PDFDocument=require('pdfkit');
const router=express.Router();
router.use(authenticate,allowRoles('officer','secretary'));

router.get('/teams',(req,res)=>{
  const teams=req.user.role==='officer'
    ? db.prepare('SELECT id,name FROM teams WHERE id=? ORDER BY name').all(req.user.team_id)
    : db.prepare('SELECT id,name FROM teams ORDER BY name').all();
  res.json({teams});
});
function teamIdFor(req){
  if(req.user.role==='officer') return req.user.team_id;
  const id=Number(req.query.teamId);
  return id||null;
}
function decryptCccd(value){
  try{
    if(!value || !process.env.APP_ENCRYPTION_KEY) return '';
    const [ivHex,tagHex,dataHex]=String(value).split(':');
    if(!ivHex||!tagHex||!dataHex) return '';
    const key=crypto.createHash('sha256').update(process.env.APP_ENCRYPTION_KEY).digest();
    const decipher=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(ivHex,'hex'));
    decipher.setAuthTag(Buffer.from(tagHex,'hex'));
    return Buffer.concat([decipher.update(Buffer.from(dataHex,'hex')),decipher.final()]).toString('utf8');
  }catch(_){return '';}
}
function personRows(whereSql,params=[]){
  return db.prepare(`SELECT u.fullname,u.gender,u.member_code,u.email,u.phone,u.cccd_encrypted,u.member_status AS status,t.name AS team_name,u.role
    FROM users u JOIN teams t ON t.id=u.team_id
    WHERE u.account_status='approved' AND ${whereSql} ORDER BY u.fullname`).all(...params).map(r=>({...r,cccd:decryptCccd(r.cccd_encrypted)}));
}
function teamMembers(teamId){return personRows("u.role='member' AND u.team_id=?",[teamId]);}
function teamOfficers(teamId){return personRows("u.role='officer' AND u.team_id=?",[teamId]);}
function allPeople(){
  return db.prepare(`SELECT u.fullname,u.gender,u.member_code,u.email,u.phone,u.cccd_encrypted,u.member_status AS status,t.name AS team_name,u.role
    FROM users u JOIN teams t ON t.id=u.team_id
    WHERE u.account_status='approved' AND u.role IN ('officer','member')
    ORDER BY CASE u.role WHEN 'officer' THEN 0 ELSE 1 END,t.name,u.fullname`).all().map(r=>({...r,cccd:decryptCccd(r.cccd_encrypted)}));
}
function teamStats(){
  return db.prepare(`SELECT t.name AS team_name,
    (SELECT COUNT(*) FROM users u WHERE u.team_id=t.id AND u.role='member' AND u.account_status='approved') AS members,
    (SELECT COUNT(*) FROM users u WHERE u.team_id=t.id AND u.role='officer' AND u.account_status='approved') AS officers,
    (SELECT COUNT(*) FROM events e WHERE e.team_id=t.id AND e.status IN ('published','completed')) AS activities,
    (SELECT COUNT(*) FROM events e WHERE e.status IN ('published','completed')) AS total_activities
    FROM teams t ORDER BY t.name`).all().map(r=>({...r,activity_rate:r.total_activities?Math.round(r.activities/r.total_activities*1000)/10:0}));
}
function csv(rows,headers){
  const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  return '\uFEFF'+[headers,...rows.map(r=>headers.map(h=>r[h]))].map(r=>r.map(esc).join(',')).join('\r\n');
}
function safeName(s){return String(s||'bao-cao').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^a-zA-Z0-9_-]+/g,'-').toLowerCase();}
router.get('/export',async(req,res)=>{
 try{
  const type=['team','officers','stats','all'].includes(req.query.type)?req.query.type:'team';
  const format=['csv','pdf','xlsx'].includes(req.query.format)?req.query.format:'csv';
  const teamId=teamIdFor(req);
  if(type==='team'&&!teamId)return res.status(400).json({message:'Vui lòng chọn chi đoàn cần xuất.'});
  if(type==='team'&&!db.prepare('SELECT id FROM teams WHERE id=?').get(teamId))return res.status(404).json({message:'Chi đoàn không tồn tại.'});
  let title,headers,rows;
  if(type==='team'){
    title='Danh sách đoàn viên chi đoàn';
    headers=['Họ và tên','Giới tính','Mã đoàn','Email','Số điện thoại','CCCD','Trạng thái'];
    rows=teamMembers(teamId).map(r=>({'Họ và tên':r.fullname,'Giới tính':r.gender||'','Mã đoàn':r.member_code||'','Email':r.email||'','Số điện thoại':r.phone||'','CCCD':r.cccd||'','Trạng thái':r.status||''}));
  }else if(type==='officers'){
    if(!teamId)return res.status(400).json({message:'Vui lòng chọn chi đoàn cần xuất.'});
    if(!db.prepare('SELECT id FROM teams WHERE id=?').get(teamId))return res.status(404).json({message:'Chi đoàn không tồn tại.'});
    title='Danh sách cán bộ chi đoàn';
    headers=['Họ và tên','Giới tính','Mã đoàn','Email','Số điện thoại','CCCD','Trạng thái'];
    rows=teamOfficers(teamId).map(r=>({'Họ và tên':r.fullname,'Giới tính':r.gender||'','Mã đoàn':r.member_code||'','Email':r.email||'','Số điện thoại':r.phone||'','CCCD':r.cccd||'','Trạng thái':r.status||''}));
  }else if(type==='stats'){
    if(req.user.role==='officer')return res.status(403).json({message:'Chỉ Bí thư được xuất thống kê giữa các chi đoàn.'});
    title='Thống kê giữa các chi đoàn';
    headers=['Chi đoàn','Số lượng đoàn viên','Số cán bộ','Số hoạt động','Tỷ lệ hoạt động trên tổng số hoạt động (%)'];
    rows=teamStats().map(r=>({'Chi đoàn':r.team_name,'Số lượng đoàn viên':r.members,'Số cán bộ':r.officers,'Số hoạt động':r.activities,'Tỷ lệ hoạt động trên tổng số hoạt động (%)':r.activity_rate}));
  }else{
    title='Danh sách toàn bộ đoàn viên và cán bộ';
    headers=['Họ và tên','Giới tính','Mã đoàn','Email','Số điện thoại','CCCD','Trạng thái','Chi đoàn hiện tại','Vai trò'];
    let data=allPeople();
    if(req.user.role==='officer')data=data.filter(r=>r.team_name===(db.prepare('SELECT name FROM teams WHERE id=?').get(req.user.team_id)||{}).name);
    rows=data.map(r=>({'Họ và tên':r.fullname,'Giới tính':r.gender||'','Mã đoàn':r.member_code||'','Email':r.email||'','Số điện thoại':r.phone||'','CCCD':r.cccd||'','Trạng thái':r.status||'','Chi đoàn hiện tại':r.team_name,'Vai trò':r.role==='officer'?'Cán bộ':'Đoàn viên'}));
  }
  const filename=`${safeName(title)}-${new Date().toISOString().slice(0,10)}`;
  if(format==='csv'){
    res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Content-Disposition',`attachment; filename="${filename}.csv"`);
    return res.send(csv(rows,headers));
  }
  if(format==='xlsx'){
    const wb=new ExcelJS.Workbook();const ws=wb.addWorksheet('Báo cáo');ws.addRow(headers);rows.forEach(r=>ws.addRow(headers.map(h=>r[h])));
    ws.getRow(1).font={bold:true};ws.getRow(1).alignment={vertical:'middle',horizontal:'center',wrapText:true};
    ws.views=[{state:'frozen',ySplit:1}];ws.columns=headers.map(h=>({header:h,key:h,width:Math.max(16,Math.min(36,h.length+8))}));
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename="${filename}.xlsx"`);
    await wb.xlsx.write(res);return res.end();
  }
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="${filename}.pdf"`);
  const doc=new PDFDocument({size:'A4',layout:'landscape',margin:28});doc.pipe(res);
  const fontPath=path.join(__dirname,'..','node_modules','dejavu-fonts-ttf','ttf','DejaVuSans.ttf');
  let regularFont='Helvetica',boldFont='Helvetica-Bold';
  if(fs.existsSync(fontPath)){regularFont=fontPath;boldFont=fontPath;}
  doc.font(regularFont);
  doc.fontSize(15).text(title,{align:'center'});doc.moveDown(.5);doc.fontSize(8).text('Ngày xuất: '+new Date().toLocaleDateString('vi-VN'));doc.moveDown();
  const usable=doc.page.width-56,colW=usable/headers.length;let y=doc.y;const rowH=30;
  function drawRow(vals,bold=false){let x=28;vals.forEach(v=>{doc.fontSize(7).font(bold?boldFont:regularFont).rect(x,y,colW,rowH).stroke();doc.text(String(v??''),x+4,y+5,{width:colW-8,height:rowH-8,ellipsis:true});x+=colW});y+=rowH;if(y>doc.page.height-50){doc.addPage();y=35}}
  drawRow(headers,true);rows.forEach(r=>drawRow(headers.map(h=>r[h])));doc.end();
 }catch(e){console.error('report export error',e);if(!res.headersSent)res.status(500).json({message:'Không thể tạo báo cáo: '+e.message});}
});
module.exports=router;
