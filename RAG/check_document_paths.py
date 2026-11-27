from document_config import DOCUMENT_DIR

print("Thư mục tài liệu:", DOCUMENT_DIR)
print("Số file PDF:", len(list(DOCUMENT_DIR.glob("*.pdf"))))

for pdf in DOCUMENT_DIR.glob("*.pdf"):
    print("-", pdf.name)