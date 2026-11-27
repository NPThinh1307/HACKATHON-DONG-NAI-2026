
import httpx

payload = {
    "model": "bge-m3:latest",
    "input": [
        "Đoàn viên thanh niên có nhiệm vụ chấp hành Điều lệ Đoàn.",
        "Thanh niên tích cực tham gia các hoạt động tình nguyện."
    ]
}

response = httpx.post(
    "http://127.0.0.1:11434/api/embed",
    json=payload,
    timeout=120
)

print("HTTP status:", response.status_code)

response.raise_for_status()

data = response.json()
embeddings = data["embeddings"]

print("Số vector:", len(embeddings))
print("Chiều vector thứ nhất:", len(embeddings[0]))
print("Chiều vector thứ hai:", len(embeddings[1]))
print("Kiểu dữ liệu phần tử:", type(embeddings[0][0]))
