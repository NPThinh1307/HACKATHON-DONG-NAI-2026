
import httpx
from assistant_prompt import build_system_prompt
from retrieval import search_chunks
from role_mapping import map_role

OLLAMA_GENERATE_URL = "http://127.0.0.1:11434/api/generate"
LLM_MODEL = "qwen3:8b"


def generate_answer(question: str, node_role: str) -> dict:
    # 1. Kiểm tra câu hỏi
    if not isinstance(question, str) or not question.strip():
        raise ValueError("Câu hỏi không được để trống.")

    question = question.strip()

    # 2. Tạo system prompt theo vai trò
    rag_role = map_role(node_role)
    system_prompt = build_system_prompt(rag_role)

    # 3. Tìm kiếm tài liệu theo quyền
    chunks = search_chunks(
        query=question,
        node_role=node_role,
        top_k=5
    )

    if not chunks:
        return {
            "answer": "Hiện tại mình chưa tìm thấy tài liệu phù hợp để trả lời câu hỏi này.",
            "sources": []
        }

    # 4. Ghép ngữ cảnh từ tài liệu
    context_parts = []

    for index, chunk in enumerate(chunks, start=1):
        context_parts.append(
            f"""
[Nguồn {index}]
Tài liệu: {chunk['id']}
Trang: {chunk['page']}
Nội dung:
{chunk['content']}
"""
        )

    context = "\n".join(context_parts)

    # 5. Tạo prompt gửi đến Qwen3
    prompt = f"""
{system_prompt}

DƯỚI ĐÂY LÀ TÀI LIỆU ĐƯỢC PHÉP SỬ DỤNG:

{context}

CÂU HỎI CỦA NGƯỜI DÙNG:
{question}

Hãy trả lời trực tiếp, ngắn gọn và dễ hiểu.
Ưu tiên câu trả lời khoảng 60-100 token.
Nếu câu hỏi yêu cầu hướng dẫn, hãy trình bày các bước cần thiết nhưng không lặp lại thông tin.
Chỉ sử dụng thông tin trong tài liệu được cung cấp.
Nếu tài liệu không đủ thông tin, hãy nói rõ điều đó.
Không tự suy diễn hoặc bịa đặt.
"""

    # 6. Gửi yêu cầu đến Ollama
    payload = {
        "model": LLM_MODEL,
        "prompt": prompt,
        "stream": False,
        "think": False,
        "options": {
            "temperature": 0.2,
            "num_predict": 120
        }
    }

    response = httpx.post(
        OLLAMA_GENERATE_URL,
        json=payload,
        timeout=180
    )
    response.raise_for_status()

    data = response.json()
    print("\n--- THỐNG KÊ HIỆU NĂNG OLLAMA ---")

    for key in [
        "total_duration",
        "load_duration",
        "prompt_eval_duration",
        "eval_duration"
    ]:
        value = data.get(key)
        if value is not None:
            print(f"{key}: {value / 1_000_000_000:.2f} giây")

    print("Số token đầu vào:", data.get("prompt_eval_count"))
    print("Số token đầu ra:", data.get("eval_count"))
    print("Lý do kết thúc:", data.get("done_reason"))

    # 7. Trả kết quả
    sources = [
        {
            "chunk_id": chunk["id"],
            "page": chunk["page"],
            "score": round(chunk["score"], 4)
        }
        for chunk in chunks
    ]

    return {
        "answer": data["response"].strip(),
        "sources": sources
    }
