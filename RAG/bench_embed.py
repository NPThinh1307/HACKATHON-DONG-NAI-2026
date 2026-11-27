import json
import math
import sys
import time
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")

URL = "http://127.0.0.1:11434/api/embed"
MODEL = sys.argv[1] if len(sys.argv) > 1 else "bge-m3"


def embed(texts):
    body = {"model": MODEL, "input": texts, "keep_alive": "30m"}
    req = urllib.request.Request(
        URL,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=600) as r:
        data = json.loads(r.read().decode("utf-8"))
    return data["embeddings"], time.time() - t0


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


print("Model:", MODEL)
texts = [
    "Quy trình chuyển sinh hoạt Đoàn gồm những bước nào?",
    "Các bước làm thủ tục chuyển sinh hoạt Đoàn cho đoàn viên.",
    "Hôm nay trời nắng đẹp nên tôi đi dạo trong công viên.",
]
vecs, t = embed(texts)
print(f"số chiều vector: {len(vecs[0])} | lần đầu (có nạp model): {t:.1f}s")
print(f"giống nghĩa (câu 1-2): {cosine(vecs[0], vecs[1]):.3f}")
print(f"khác nghĩa (câu 1-3): {cosine(vecs[0], vecs[2]):.3f}")

chunk = (
    "Đoàn viên có quyền và nghĩa vụ tham gia sinh hoạt chi đoàn, thực hiện nhiệm vụ "
    "do tổ chức Đoàn phân công và đóng đoàn phí theo quy định hiện hành. "
) * 10
batch = [f"Điều {i}. {chunk}" for i in range(20)]
_, t = embed(batch)
print(f"20 đoạn khoảng 200 từ: {t:.1f}s ({t / 20:.2f}s mỗi đoạn)")