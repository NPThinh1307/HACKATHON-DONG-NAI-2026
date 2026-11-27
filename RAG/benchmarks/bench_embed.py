"""Benchmark model embedding qua Ollama /api/embed (chi dung thu vien chuan).

Cach dung:  python bench_embed.py [model]
Vi du:      python bench_embed.py bge-m3

Do:
  - so chieu vector, thoi gian nap model
  - cosine cua cac cap giong nghia vs khac nghia
  - mini retrieval: 4 cau hoi dien dat khac di, xem top-1 co dung doan khong
  - thoi gian nhung 20 doan (~100 tu/doan)
"""
import json
import math
import sys
import time
import urllib.error
import urllib.request

OLLAMA = "http://127.0.0.1:11434"
MODEL = sys.argv[1] if len(sys.argv) > 1 else "bge-m3"

SIMILAR = [
    ("Đoàn viên phải đóng đoàn phí hằng tháng.", "Mỗi tháng đoàn viên có nghĩa vụ nộp đoàn phí."),
    ("Chi đoàn tổ chức đại hội theo nhiệm kỳ.", "Theo mỗi nhiệm kỳ, chi đoàn mở đại hội để bầu ban chấp hành."),
    ("Đoàn viên chuyển nơi ở phải làm thủ tục chuyển sinh hoạt.", "Khi đổi chỗ ở, đoàn viên cần chuyển sinh hoạt Đoàn sang nơi mới."),
]
DISSIMILAR = [
    ("Đoàn viên phải đóng đoàn phí hằng tháng.", "Hôm nay trời mưa rất to ở Biên Hòa."),
    ("Chi đoàn tổ chức đại hội theo nhiệm kỳ.", "Công thức nấu phở bò cần nhiều xương và hành nướng."),
    ("Đoàn viên chuyển nơi ở phải làm thủ tục chuyển sinh hoạt.", "Giá vàng trong nước tăng nhẹ vào cuối tuần."),
]

PASSAGES = [
    "Đoàn viên phải nộp đoàn phí hằng tháng theo mức do Ban Chấp hành quy định.",
    "Đoàn viên được tham gia thảo luận và biểu quyết các vấn đề của chi đoàn.",
    "Đoàn viên vắng sinh hoạt chi đoàn ba lần liên tiếp không có lý do chính đáng thì bị xem xét xóa tên khỏi danh sách đoàn viên.",
    "Điều kiện kết nạp: thanh niên từ đủ 16 đến 30 tuổi, tự nguyện làm đơn và được chi đoàn giới thiệu.",
    "Đại hội chi đoàn được tổ chức mỗi nhiệm kỳ để bầu Ban Chấp hành mới.",
    "Khen thưởng được xét vào dịp tổng kết công tác Đoàn hằng năm.",
]
QUERIES = [
    ("Mỗi tháng tôi phải đóng bao nhiêu tiền cho Đoàn?", 0),
    ("Nghỉ sinh hoạt mấy lần thì bị xóa tên?", 2),
    ("Bao nhiêu tuổi thì được vào Đoàn?", 3),
    ("Bao lâu thì bầu lại ban chấp hành?", 4),
]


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


def embed(texts):
    t0 = time.perf_counter()
    r = post("/api/embed", {"model": MODEL, "input": texts, "keep_alive": "30m"})
    return r["embeddings"], time.perf_counter() - t0, r


def cos(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def pair_scores(pairs):
    flat = [t for p in pairs for t in p]
    vecs, _, _ = embed(flat)
    scores = []
    for i, (a, b) in enumerate(pairs):
        scores.append(cos(vecs[2 * i], vecs[2 * i + 1]))
    return scores


def main():
    print(f"Model embedding: {MODEL}")

    vecs, wall, r = embed(["khởi động"])
    print("=" * 70)
    print("[0) KHOI DONG]")
    print(f"  so chieu vector : {len(vecs[0])}")
    print(f"  nap model       : {(r.get('load_duration') or 0) / 1e9:.2f} s")
    print(f"  tong            : {wall:.2f} s")

    print("=" * 70)
    print("[1) GIONG NGHIA vs KHAC NGHIA - cosine]")
    sim = pair_scores(SIMILAR)
    dis = pair_scores(DISSIMILAR)
    print("  giong nghia :", " ".join(f"{s:.3f}" for s in sim), f"| TB {sum(sim) / len(sim):.3f}")
    print("  khac nghia  :", " ".join(f"{s:.3f}" for s in dis), f"| TB {sum(dis) / len(dis):.3f}")
    print(f"  khoang cach TB (cang lon cang tot): {sum(sim) / len(sim) - sum(dis) / len(dis):.3f}")

    print("=" * 70)
    print("[2) MINI RETRIEVAL - 4 cau hoi dien dat khac]")
    pvecs, _, _ = embed(PASSAGES)
    qvecs, _, _ = embed([q for q, _ in QUERIES])
    correct = 0
    for (q, expected), qv in zip(QUERIES, qvecs):
        ranked = sorted(range(len(PASSAGES)), key=lambda i: cos(qv, pvecs[i]), reverse=True)
        ok = ranked[0] == expected
        correct += ok
        top_score = cos(qv, pvecs[ranked[0]])
        print(f"  {'DUNG' if ok else 'SAI '} | top1=doan {ranked[0]} ({top_score:.3f}), "
              f"mong doi=doan {expected} | {q}")
    print(f"  top-1 chinh xac: {correct}/{len(QUERIES)}")

    print("=" * 70)
    print("[3) TOC DO NHUNG 20 DOAN (~100 tu/doan)]")
    chunks = []
    for i in range(20):
        body = " ".join(PASSAGES[(i + j) % len(PASSAGES)] for j in range(6))
        chunks.append(f"{body} (đoạn {i})")
    _, wall, r = embed(chunks)
    n_tok = r.get("prompt_eval_count", 0)
    print(f"  tong thoi gian  : {wall:.2f} s  ({wall / len(chunks):.2f} s/doan)")
    print(f"  tong token      : {n_tok}")

    print("=" * 70)
    print("XONG.")


if __name__ == "__main__":
    main()