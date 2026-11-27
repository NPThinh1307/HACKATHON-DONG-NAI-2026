
import sqlite3
from pathlib import Path

# Đường dẫn database
DATABASE_DIR = Path(__file__).parent / "rag_data"
DATABASE_PATH = DATABASE_DIR / "vectors.sqlite3"


def get_connection():
    """Tạo kết nối đến SQLite."""
    DATABASE_DIR.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row

    return conn


def init_database():
    """Khởi tạo cấu trúc database."""

    with get_connection() as conn:

        # Bảng lưu thông tin tài liệu
        conn.execute("""
            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL UNIQUE,
                document_type TEXT NOT NULL
            )
        """)

        # Bảng lưu các đoạn văn bản và vector
        conn.execute("""
            CREATE TABLE IF NOT EXISTS chunks (
                id TEXT PRIMARY KEY,
                document_id INTEGER NOT NULL,
                content TEXT NOT NULL,
                page INTEGER NOT NULL,
                token_count INTEGER NOT NULL,
                embedding BLOB,
                allow_doan_vien INTEGER NOT NULL DEFAULT 0,
                allow_can_bo INTEGER NOT NULL DEFAULT 0,
                allow_bi_thu INTEGER NOT NULL DEFAULT 0,

                FOREIGN KEY (document_id)
                    REFERENCES documents(id)
                    ON DELETE CASCADE
            )
        """)

        # Chỉ mục giúp lọc chunks theo tài liệu
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_chunks_document_id
            ON chunks(document_id)
        """)

    print(f"Database đã khởi tạo: {DATABASE_PATH}")


def save_document(filename: str, document_type: str) -> int:
    """Lưu tài liệu và trả về ID của tài liệu."""

    with get_connection() as conn:
        conn.execute("""
            INSERT INTO documents (filename, document_type)
            VALUES (?, ?)
            ON CONFLICT(filename)
            DO UPDATE SET document_type = excluded.document_type
        """, (filename, document_type))

        row = conn.execute("""
            SELECT id
            FROM documents
            WHERE filename = ?
        """, (filename,)).fetchone()

        return row["id"]


def save_chunks(document_id: int, chunks: list[dict]):
    """Lưu danh sách chunks vào database."""

    with get_connection() as conn:
        conn.executemany("""
            INSERT OR REPLACE INTO chunks (
                id,
                document_id,
                content,
                page,
                token_count,
                embedding,
                allow_doan_vien,
                allow_can_bo,
                allow_bi_thu
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, [
            (
                chunk["id"],
                document_id,
                chunk["text"],
                chunk["page"],
                chunk["token_count"],
                None,
                int(chunk["allow_doan_vien"]),
                int(chunk["allow_can_bo"]),
                int(chunk["allow_bi_thu"]),
            )
            for chunk in chunks
        ])

    print(f"Đã lưu {len(chunks)} chunks.")

