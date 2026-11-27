
from retrieval import search_chunks

query = "Đoàn viên thanh niên có những nhiệm vụ gì?"

for role in ["member", "officer", "secretary"]:
    print("\n" + "=" * 60)
    print("VAI TRÒ:", role)

    results = search_chunks(query, role, top_k=5)

    for index, item in enumerate(results, start=1):
        print(f"\nTop {index}")
        print("Chunk ID:", item["id"])
        print("Trang:", item["page"])
        print("Điểm:", round(item["score"], 4))
        print("Nội dung:", item["content"][:200])
