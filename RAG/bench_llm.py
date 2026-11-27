import json
import random
import sys
import time
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")

URL = "http://127.0.0.1:11434/api/chat"
MODEL = sys.argv[1] if len(sys.argv) > 1 else "qwen3:8b"


def chat(user_content, num_ctx=4096):
    body = {
        "model": MODEL,
        "stream": False,
        "think": False,
        "keep_alive": "30m",
        "options": {"num_ctx": num_ctx, "temperature": 0.2},
        "messages": [
            {"role": "system", "content": "Bạn là trợ lý của Đoàn Thanh niên. Trả lời ngắn gọn bằng tiếng Việt."},
            {"role": "user", "content": user_content},
        ],
    }
    req = urllib.request.Request(
        URL,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=900) as r:
        data = json.loads(r.read().decode("utf-8"))
    return data, time.time() - t0


def report(name, data, wall):
    pe = data.get("prompt_eval_count", 0)
    ped = max(data.get("prompt_eval_duration", 0) / 1e9, 1e-9)
    ev = data.get("eval_count", 0)
    evd = max(data.get("eval_duration", 0) / 1e9, 1e-9)
    load = data.get("load_duration", 0) / 1e9
    msg = data.get("message", {})
    print(f"--- {name}")
    print(f"tổng thời gian: {wall:.1f}s | nạp model: {load:.1f}s")
    print(f"đọc ngữ cảnh (prefill): {pe} token, {ped:.1f}s, {pe / ped:.1f} tok/s")
    print(f"sinh chữ: {ev} token, {evd:.1f}s, {ev / evd:.1f} tok/s")
    print(f"có nội dung thinking: {bool(msg.get('thinking'))}")
    print("trả lời:", msg.get("content", "")[:250].replace("\n", " "))
    print()


def make_context(n_sentences):
    tag = random.randint(100000, 999999)  # tránh việc Ollama dùng lại bộ nhớ đệm prompt
    return "\n".join(
        f"Điều {i} (mã {tag}-{i}). Đoàn viên có quyền và nghĩa vụ tham gia sinh hoạt chi đoàn, "
        f"thực hiện nhiệm vụ do tổ chức Đoàn phân công và đóng đoàn phí theo quy định hiện hành."
        for i in range(1, n_sentences + 1)
    )


print("Model:", MODEL)
d, w = chat("Xin chào, hãy giới thiệu ngắn gọn về Đoàn Thanh niên.")
report("1. Câu ngắn, lần đầu (có tính thời gian nạp model)", d, w)

d, w = chat("Hãy giải thích ngắn gọn vai trò của chi đoàn.")
report("2. Câu ngắn, lần hai (model đã nóng)", d, w)

for n in (16, 40):
    q = f"Tài liệu:\n{make_context(n)}\n\nCâu hỏi: Đoàn viên có những nghĩa vụ gì? Trả lời trong 3 câu."
    d, w = chat(q)
    report(f"3. Giống RAG, {n} điều khoản trong ngữ cảnh", d, w)