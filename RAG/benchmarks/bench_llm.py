"""Benchmark LLM qua Ollama (chi dung thu vien chuan Python).

Cach dung:  python bench_llm.py [model] [num_ctx]
Vi du:      python bench_llm.py qwen3:8b 4096

Do 3 lan goi:
  0) khoi dong: thoi gian nap model vao RAM (load_duration)
  1) ngu canh gia lap RAG 16 dieu khoan
  2) ngu canh gia lap RAG 40 dieu khoan
Moi lan dung "nonce" o dau prompt de Ollama khong tai su dung cache prefix,
nen thoi gian prefill la so do that.
"""
import json
import sys
import time
import urllib.error
import urllib.request
import uuid

OLLAMA = "http://127.0.0.1:11434"
MODEL = sys.argv[1] if len(sys.argv) > 1 else "qwen3:8b"
NUM_CTX = int(sys.argv[2]) if len(sys.argv) > 2 else 4096
NUM_PREDICT = 200

BASE = [
    "Đoàn viên có nghĩa vụ chấp hành Điều lệ Đoàn, nghị quyết và các quy định của tổ chức Đoàn các cấp.",
    "Đoàn viên phải nộp đoàn phí hằng tháng đầy đủ theo mức do Ban Chấp hành Đoàn cùng cấp quy định.",
    "Đoàn viên vắng sinh hoạt chi đoàn ba lần liên tiếp mà không có lý do chính đáng sẽ bị xem xét xóa tên.",
    "Đoàn viên được thảo luận, biểu quyết và đề xuất ý kiến về mọi công việc của chi đoàn mình.",
    "Chi đoàn tổ chức sinh hoạt định kỳ mỗi tháng một lần và lập biên bản ghi nhận nội dung chính.",
    "Việc khen thưởng đoàn viên được xét vào dịp tổng kết công tác Đoàn và phong trào thanh niên hằng năm.",
    "Đại hội chi đoàn được tổ chức theo nhiệm kỳ để bầu Ban Chấp hành và báo cáo kết quả hoạt động.",
    "Đoàn viên chuyển nơi cư trú hoặc nơi học tập phải làm thủ tục chuyển sinh hoạt Đoàn trong thời hạn quy định.",
]

SYSTEM_TMPL = (
    "[phiên {nonce}] Bạn là trợ lý của website Đoàn Viên Số. "
    "Chỉ trả lời dựa trên NGỮ CẢNH được cung cấp. Nếu ngữ cảnh không có thông tin, "
    "hãy nói rõ là chưa tìm thấy. Luôn trích dẫn số Điều. Trả lời bằng tiếng Việt, ngắn gọn."
)


def post(path, payload, timeout=1800):
    req = urllib.request.Request(
        OLLAMA + path,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        print("LOI HTTP", e.code, e.read().decode("utf-8", "replace"))
        sys.exit(1)
    except urllib.error.URLError as e:
        print("Khong ket noi duoc Ollama:", e.reason)
        sys.exit(1)


def sec(ns):
    return (ns or 0) / 1e9


def build_context(n):
    parts = []
    for i in range(n):
        text = (
            f"Điều {i + 1}. {BASE[i % len(BASE)]} "
            f"Quy định này áp dụng cho đoàn viên thuộc chi đoàn số {i + 1} "
            f"và được rà soát định kỳ vào quý {i % 4 + 1} hằng năm."
        )
        parts.append(text)
    return "\n\n".join(parts)


def run(label, system, user, num_predict):
    payload = {
        "model": MODEL,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "stream": False,
        "think": False,
        "keep_alive": "30m",
        "options": {
            "num_ctx": NUM_CTX,
            "temperature": 0.2,
            "num_predict": num_predict,
        },
    }
    t0 = time.perf_counter()
    r = post("/api/chat", payload)
    wall = time.perf_counter() - t0

    msg = r.get("message", {}) or {}
    content = (msg.get("content") or "").strip()
    thinking = (msg.get("thinking") or "").strip()

    pe_n = r.get("prompt_eval_count", 0)
    pe_s = sec(r.get("prompt_eval_duration"))
    ev_n = r.get("eval_count", 0)
    ev_s = sec(r.get("eval_duration"))
    load_s = sec(r.get("load_duration"))

    print("=" * 70)
    print(f"[{label}]")
    print(f"  nap model (load)      : {load_s:7.2f} s")
    print(f"  prompt tokens         : {pe_n}")
    print(f"  prefill               : {pe_s:7.2f} s  ({(pe_n / pe_s) if pe_s > 0 else 0:6.1f} token/s)")
    print(f"  token sinh ra         : {ev_n}")
    print(f"  decode                : {ev_s:7.2f} s  ({(ev_n / ev_s) if ev_s > 0 else 0:6.1f} token/s)")
    print(f"  tong (do tu client)   : {wall:7.2f} s")
    print(f"  done_reason           : {r.get('done_reason')}")
    if pe_n >= NUM_CTX - num_predict:
        print("  !! CANH BAO: prompt gan/cham num_ctx, co the bi cat bot ngu canh.")
    if thinking:
        print("  !! CANH BAO: model van tra ve truong 'thinking' (think=false khong co tac dung?).")
    if not content:
        print("  !! CANH BAO: noi dung tra loi RONG.")
    print("  --- tra loi ---")
    print("  " + content[:500].replace("\n", "\n  "))
    return r


def main():
    print(f"Model: {MODEL} | num_ctx: {NUM_CTX} | num_predict: {NUM_PREDICT}")

    run(
        "0) KHOI DONG (prompt ngan)",
        SYSTEM_TMPL.format(nonce=uuid.uuid4().hex[:8]),
        "Xin chào, bạn là ai?",
        20,
    )

    for n in (16, 40):
        ctx = build_context(n)
        user = (
            f"NGỮ CẢNH:\n{ctx}\n\n"
            "CÂU HỎI: Điều 3 được rà soát định kỳ vào quý mấy và áp dụng cho chi đoàn số mấy? "
            "Trả lời ngắn gọn kèm trích dẫn."
        )
        run(
            f"{n % 100}) NGU CANH {n} DIEU KHOAN",
            SYSTEM_TMPL.format(nonce=uuid.uuid4().hex[:8]),
            user,
            NUM_PREDICT,
        )

    print("=" * 70)
    print("XONG. Dap an dung cho cau hoi: quy 3, chi doan so 3 (Dieu 3).")
    print("Chay ngay 'ollama ps' de xem model dang chay tren CPU hay GPU.")


if __name__ == "__main__":
    main()