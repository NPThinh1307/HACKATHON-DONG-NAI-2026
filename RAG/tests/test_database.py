
import sqlite3

from database import DATABASE_PATH

with sqlite3.connect(DATABASE_PATH) as conn:

    tables = conn.execute("""
        SELECT name
        FROM sqlite_master
        WHERE type = 'table'
    """).fetchall()

    print("CÁC BẢNG:")
    for table in tables:
        print("-", table[0])

    for table_name in ["documents", "chunks"]:
        print(f"\nCẤU TRÚC BẢNG {table_name.upper()}:")

        columns = conn.execute(
            f"PRAGMA table_info({table_name})"
        ).fetchall()

        for column in columns:
            print(
                f"Tên cột: {column[1]} | "
                f"Kiểu dữ liệu: {column[2]}"
            )
