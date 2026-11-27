
from database import get_connection

with get_connection() as conn:
    total_documents = conn.execute(
        "SELECT COUNT(*) FROM documents"
    ).fetchone()[0]

    total_chunks = conn.execute(
        "SELECT COUNT(*) FROM chunks"
    ).fetchone()[0]

    missing_embeddings = conn.execute(
        "SELECT COUNT(*) FROM chunks WHERE embedding IS NULL"
    ).fetchone()[0]

print("Tổng tài liệu:", total_documents)
print("Tổng chunks:", total_chunks)
print("Chunks chưa có embedding:", missing_embeddings)
