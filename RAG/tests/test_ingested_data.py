
import sqlite3

import numpy as np
from database import DATABASE_PATH

with sqlite3.connect(DATABASE_PATH) as conn:
    conn.row_factory = sqlite3.Row

    # Tổng số tài liệu
    documents = conn.execute("""
        SELECT COUNT(*) AS total
        FROM documents
    """).fetchone()

    # Tổng số chunks
    chunks = conn.execute("""
        SELECT COUNT(*) AS total
        FROM chunks
    """).fetchone()

    # Số chunks chưa có vector
    missing_embeddings = conn.execute("""
        SELECT COUNT(*) AS total
        FROM chunks
        WHERE embedding IS NULL
    """).fetchone()

    print("Tổng tài liệu:", documents["total"])
    print("Tổng chunks:", chunks["total"])
    print("Chunks chưa có vector:", missing_embeddings["total"])

    print("\nPHÂN QUYỀN:")

    for role, field in [
        ("doan_vien", "allow_doan_vien"),
        ("can_bo", "allow_can_bo"),
        ("bi_thu", "allow_bi_thu"),
    ]:
        result = conn.execute(
            f"SELECT COUNT(*) FROM chunks WHERE {field} = 1"
        ).fetchone()

        print(f"{role}: {result[0]} chunks")

    print("\nSỐ CHUNKS THEO TÀI LIỆU:")

    results = conn.execute("""
        SELECT d.filename, COUNT(c.id) AS total
        FROM documents d
        LEFT JOIN chunks c ON d.id = c.document_id
        GROUP BY d.id, d.filename
        ORDER BY d.filename
    """).fetchall()

    for row in results:
        print(f"{row['filename']}: {row['total']}")


with sqlite3.connect(DATABASE_PATH) as conn:
    rows = conn.execute("""
        SELECT id, embedding
        FROM chunks
        WHERE embedding IS NOT NULL
        LIMIT 3
    """).fetchall()

    print("\nKIỂM TRA VECTOR:")

    for chunk_id, blob in rows:
        vector = np.frombuffer(blob, dtype=np.float32)

        print("Chunk ID:", chunk_id)
        print("Số chiều:", len(vector))
        print("Kích thước BLOB:", len(blob), "bytes")
        print("Vector có toàn số hữu hạn:", np.isfinite(vector).all())
        print("---")
