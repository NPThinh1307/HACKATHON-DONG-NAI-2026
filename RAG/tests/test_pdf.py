
from pdf_processor import extract_pdf
from document_config import DOCUMENTS, DOCUMENT_DIR

for name, info in DOCUMENTS.items():
    if info["document_type"] != "knowledge":
        continue

    pages = extract_pdf(DOCUMENT_DIR / name)

    print("\n" + "=" * 80)
    print(f"TÀI LIỆU: {name}")

    # Hiển thị tối đa 2 trang đầu
    for page in pages[:2]:
        print(f"\n--- TRANG {page['page']} ---")
        print(page["text"][:1200])
