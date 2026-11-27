
import httpx
import numpy as np

OLLAMA_URL = "http://127.0.0.1:11434/api/embed"
EMBEDDING_MODEL = "bge-m3:latest"
VECTOR_DIMENSION = 1024


def embed_query(query: str) -> np.ndarray:
    """Chuyển câu hỏi thành vector BGE-M3."""

    if not isinstance(query, str) or not query.strip():
        raise ValueError("Câu hỏi không được để trống.")

    response = httpx.post(
        OLLAMA_URL,
        json={
            "model": EMBEDDING_MODEL,
            "input": query.strip()
        },
        timeout=120
    )

    response.raise_for_status()

    embedding = response.json()["embeddings"][0]

    vector = np.asarray(embedding, dtype=np.float32)

    if vector.shape != (VECTOR_DIMENSION,):
        raise ValueError("Kích thước vector không hợp lệ.")

    if not np.isfinite(vector).all():
        raise ValueError("Vector chứa giá trị không hợp lệ.")

    return vector


def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    """Tính độ tương đồng cosine giữa hai vector."""

    denominator = np.linalg.norm(a) * np.linalg.norm(b)

    if denominator == 0:
        return 0.0

    return float(np.dot(a, b) / denominator)


from database import get_connection
from role_mapping import map_role

ROLE_COLUMNS = {
    "doan_vien": "allow_doan_vien",
    "can_bo": "allow_can_bo",
    "bi_thu": "allow_bi_thu",
}


def search_chunks(query: str, node_role: str, top_k: int = 5) -> list[dict]:
    """Tìm kiếm chunks liên quan, có lọc quyền truy cập."""

    if not isinstance(top_k, int) or isinstance(top_k, bool) or top_k < 1:
        raise ValueError("top_k phải là số nguyên dương.")

    # Chuyển vai trò Node.js sang vai trò RAG.
    rag_role = map_role(node_role)

    # Chỉ sử dụng tên cột nằm trong danh sách cho phép.
    role_column = ROLE_COLUMNS[rag_role]

    # Tạo vector cho câu hỏi.
    query_vector = embed_query(query)

    # Lọc quyền ngay tại SQLite trước khi lấy vector.
    with get_connection() as conn:
        rows = conn.execute(f"""
            SELECT id, content, page, token_count, embedding
            FROM chunks
            WHERE {role_column} = 1
              AND embedding IS NOT NULL
        """).fetchall()

    results = []

    # Chỉ tính độ tương đồng trên chunks đã được cấp quyền.
    for row in rows:
        chunk_vector = np.frombuffer(
            row["embedding"],
            dtype=np.float32
        )

        if chunk_vector.shape != (VECTOR_DIMENSION,):
            continue

        score = cosine_similarity(query_vector, chunk_vector)

        results.append({
            "id": row["id"],
            "content": row["content"],
            "page": row["page"],
            "token_count": row["token_count"],
            "score": score,
        })

    results.sort(
        key=lambda item: item["score"],
        reverse=True
    )

    return results[:top_k]
