
from rag_service import generate_answer

question = "Đăng ký tham gia hoạt động có được cộng điểm rèn luyện ngay không?"

result = generate_answer(
    question=question,
    node_role="member"
)

print("\n===== CÂU TRẢ LỜI RAG =====")
print(result["answer"])

print("\n===== NGUỒN TÀI LIỆU =====")

for source in result["sources"]:
    print(
        "Chunk:", source["chunk_id"],
        "| Trang:", source["page"],
        "| Score:", source["score"]
    )
