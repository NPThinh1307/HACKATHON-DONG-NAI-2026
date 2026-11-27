
from pathlib import Path
from pdf_processor import extract_pdf

pdf_path = Path("HƯỚNG-DẪN-TRỢ-LÝ-AI.pdf")

pages = extract_pdf(pdf_path)

for page in pages:
    print(f"\n--- TRANG {page['page']} ---")
    print(page["text"])
