
import httpx

OLLAMA_URL = "http://127.0.0.1:11434/api/generate"

payload = {
    "model": "qwen3:8b",
    "prompt": """
Bạn là trợ lý AI của hệ thống Đoàn viên số.

Thông tin:
Đoàn viên đăng ký tham gia hoạt động.
Điểm rèn luyện chỉ được cộng tự động khi đoàn viên hoàn thành điểm danh QR hợp lệ.

Câu hỏi:
Đăng ký hoạt động có được cộng điểm rèn luyện ngay không?
""",
    "stream": False,
    "think": False,
    "options": {
        "temperature": 0.2,
        "num_predict": 180
    }
}

print("Đang gửi yêu cầu đến Qwen3...")

response = httpx.post(
    OLLAMA_URL,
    json=payload,
    timeout=180
)

response.raise_for_status()

data = response.json()

print("\n===== CÂU TRẢ LỜI TỪ QWEN3 =====")
print(data["response"].strip())

print("\n===== THỐNG KÊ =====")
print("Model:", data.get("model"))
print("Số token tạo ra:", data.get("eval_count"))
print("Thời gian tạo:", round(data.get("eval_duration", 0) / 1e9, 2), "giây")
