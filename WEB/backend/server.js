require('dotenv').config();
const path = require('path');
const express = require('express');
const db = require('./database/db');
const authRoutes = require('./routes/auth');
const approvalRoutes = require('./routes/approvals');
const eventRoutes = require('./routes/events');
const pointRoutes = require('./routes/points');
const dashboardRoutes = require('./routes/dashboard');
const contactRoutes = require('./routes/contacts');
const todoRoutes = require('./routes/todos');
const mailRoutes = require('./routes/mail');
const reportRoutes = require('./routes/reports');
const aiRoutes = require('./routes/ai');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || !process.env.APP_ENCRYPTION_KEY || process.env.APP_ENCRYPTION_KEY.length < 32) {
  console.error('Thiếu JWT_SECRET hoặc APP_ENCRYPTION_KEY. Hãy tạo file backend/.env theo hướng dẫn README.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '30mb' }));
app.use('/api/auth', authRoutes);
app.use('/api/approvals', approvalRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/points', pointRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/todos', todoRoutes);
app.use('/api/mail', mailRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/ai', aiRoutes);
app.get('/api/health', (req,res)=>res.json({ok:true}));
app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.get('*', (req,res)=>res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html')));

const port = Number(process.env.PORT || 3000);
app.listen(port, ()=>console.log(`Đoàn Viên Số đang chạy tại http://localhost:${port}`));
