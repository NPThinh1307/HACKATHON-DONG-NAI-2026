
from document_config import DOCUMENTS
from pdf_processor import extract_pdf
from chunker import split_into_chunks
from database import init_database, save_document, save_chunks


def ingest_all_documents():
    init_database()

    total_chunks = 0

    for filename, info in DOCUMENTS.items():

        # Chỉ xử lý tài liệu kiến thức
        if info["document_type"] != "knowledge":
            print(f"Bỏ qua: {filename}")
            continue

        pdf_path = __import__("pathlib").Path(__file__).parent / filename

        print(f"\nĐang xử lý: {filename}")

        pages = extract_pdf(pdf_path)

        document_id = save_document(
            filename,
            info["document_type"]
        )

        document_chunks = []

        for page in pages:
            chunks = split_into_chunks(page["text"])

            for index, chunk in enumerate(chunks):
                document_chunks.append({
                    "id": f"{filename}-p{page['page']}-c{index}",
                    "text": chunk["text"],
                    "page": page["page"],
                    "token_count": chunk["token_count"],
                    "allow_doan_vien": (
                        "doan_vien" in info["allowed_roles"]
                    ),
                    "allow_can_bo": (
                        "can_bo" in info["allowed_roles"]
                    ),
                    "allow_bi_thu": (
                        "bi_thu" in info["allowed_roles"]
                    ),
                })

        save_chunks(document_id, document_chunks)

        total_chunks += len(document_chunks)

    print("\n==============================")
    print("HOÀN TẤT INGESTION")
    print("Tổng chunks:", total_chunks)
    print("==============================")


if __name__ == "__main__":
    ingest_all_documents()
