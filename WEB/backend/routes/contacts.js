const express=require('express');
const db=require('../database/db');
const {authenticate}=require('../middleware/auth');
const router=express.Router(); router.use(authenticate);
router.get('/',(req,res)=>{
 const {role,team_id}=req.user;
 let rows=[];
 if(role==='member'||role==='officer'){
  rows=db.prepare(`SELECT id,fullname,phone,role,team_id FROM users WHERE account_status='approved' AND ((role='officer' AND team_id=?) OR (role='secretary' AND team_id=?)) AND id<>? ORDER BY CASE role WHEN 'secretary' THEN 0 ELSE 1 END,fullname`).all(team_id,team_id,req.user.id);
 } else {
  rows=db.prepare(`SELECT id,fullname,phone,role,team_id FROM users WHERE account_status='approved' AND role='officer' ORDER BY team_id,fullname`).all();
 }
 const teams=db.prepare('SELECT id,name FROM teams').all();
 res.json({contacts:rows.map(x=>({...x,team_name:teams.find(t=>t.id===x.team_id)?.name||''}))});
});
module.exports=router;
