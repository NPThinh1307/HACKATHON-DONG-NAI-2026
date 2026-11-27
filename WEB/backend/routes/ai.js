const express = require('express');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// Vai trò website hợp lệ. FastAPI (role_mapping.map_role) tự đổi sang vai trò RAG.
const VALID_ROLES = ['member', 'officer', 'secretary'];

const RAG_URL = (process.env.RAG_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
const RAG_TIMEOUT_MS = Number(process.env.RAG_TIMEOUT_MS || 180000); // Qwen3:8b chạy CPU nên khá chậm

router.post('/chat', async (req, res) => {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question || question.length > 2000) {
    return res.status(400).json({ message: 'Câu hỏi phải có từ 1 đến 2000 ký tự.' });
  }

  const apiKey = process.env.RAG_API_KEY;
  if (!apiKey) {
    console.error('[AI] Thiếu biến môi trường RAG_API_KEY');
    return res.status(503).json({ message: 'Trợ lý AI chưa được cấu hình trên máy chủ.' });
  }

  // Role lấy từ database (qua authenticate), KHÔNG tin role do frontend gửi lên
  const role = req.user.role;
  if (!VALID_ROLES.includes(role)) return res.status(403).json({ message: 'Vai trò của bạn chưa được hỗ trợ trợ lý AI.' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RAG_TIMEOUT_MS);
  try {
    const upstream = await fetch(`${RAG_URL}/api/rag/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify({ question, role }),
      signal: controller.signal
    });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      console.error('[AI] RAG trả lỗi', upstream.status, JSON.stringify(data));
      return res.status(502).json({ message: 'Dịch vụ trợ lý AI đang gặp lỗi. Vui lòng thử lại sau.' });
    }
    return res.json({
      answer: typeof data?.answer === 'string' ? data.answer : '',
      sources: Array.isArray(data?.sources) ? data.sources : []
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ message: 'Trợ lý AI phản hồi quá lâu. Vui lòng thử lại với câu hỏi ngắn hơn.' });
    }
    console.error('[AI] Không kết nối được RAG:', err.message);
    return res.status(503).json({ message: 'Không kết nối được dịch vụ trợ lý AI. Hãy kiểm tra FastAPI (cổng 8000) và Ollama đã chạy chưa.' });
  } finally {
    clearTimeout(timer);
  }
});

module.exports = router;
