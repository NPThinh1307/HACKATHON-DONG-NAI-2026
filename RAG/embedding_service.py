
import httpx
import numpy as np

from database import get_connection

OLLAMA_URL = "http://127.0.0.1:11434/api/embed"
EMBEDDING_MODEL = "bge-m3:latest"
BATCH_SIZE = 16
VECTOR_DIMENSION = 1024


def create_embeddings():
    with get_connection() as conn:
        rows = conn.execute("""
            SELECT id, content
            FROM chunks
            WHERE embedding IS NULL
            ORDER BY id
        """).fetchall()

    if not rows:
        print("Không có chunks nào cần tạo embedding.")
        return

    print("Số chunks cần tạo vector:", len(rows))

    total = len(rows)

    with httpx.Client(timeout=180) as client:
        for start in range(0, total, BATCH_SIZE):
            batch = rows[start:start + BATCH_SIZE]

            payload = {
                "model": EMBEDDING_MODEL,
                "input": [row["content"] for row in batch]
            }

            response = client.post(
                OLLAMA_URL,
                json=payload
            )
            response.raise_for_status()

            embeddings = response.json()["embeddings"]

            if len(embeddings) != len(batch):
                raise ValueError("Số vector trả về không khớp số chunks.")

            updates = []

            for row, embedding in zip(batch, embeddings):
                vector = np.asarray(
                    embedding,
                    dtype=np.float32
                )

                if vector.shape != (VECTOR_DIMENSION,):
                    raise ValueError(
                        f"Vector {row['id']} có chiều {vector.shape}"
                    )

                updates.append((
                    vector.tobytes(),
                    row["id"]
                ))

            with get_connection() as conn:
                conn.executemany("""
                    UPDATE chunks
                    SET embedding = ?
                    WHERE id = ?
                """, updates)

            completed = min(start + len(batch), total)
            print(f"Đã tạo: {completed}/{total} chunks")


if __name__ == "__main__":
    create_embeddings()
