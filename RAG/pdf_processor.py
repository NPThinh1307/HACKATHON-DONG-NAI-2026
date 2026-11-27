
import re
import unicodedata
from pathlib import Path

import pymupdf


def clean_text(text: str) -> str:
    """Làm sạch và nối các dòng bị ngắt giữa câu."""

    text = unicodedata.normalize("NFC", text)

    # Loại bỏ ký tự vô hình
    text = (
        text.replace("\u200b", "")
        .replace("\ufeff", "")
        .replace("\u00ad", "")
    )

    text = text.replace("\r\n", "\n").replace("\r", "\n")

    lines = [line.strip() for line in text.split("\n")]

    paragraphs = []
    current = ""

    # Nhận diện dòng bắt đầu bằng dấu đầu dòng hoặc số thứ tự
    list_pattern = re.compile(
        r"^(?:[●•▪◦\-–—]\s*|\d+(?:\.\d+)*[.)]?\s+)"
    )

    for line in lines:
        if not line:
            if current:
                paragraphs.append(current)
                current = ""
            continue

        is_list_item = bool(list_pattern.match(line))

        if is_list_item:
            if current:
                paragraphs.append(current)

            # Tiêu đề đánh số không có dấu kết thúc câu:
            # giữ thành một đoạn riêng
            if re.match(r"^\d+(?:\.\d+)*\.\s+.+$", line) and not re.search(
                r"[.!?;:]$", line
            ):
                paragraphs.append(line)
                current = ""
            else:
                current = line

            continue

        if not current:
            current = line
            continue

        # Nếu dòng trước đã kết thúc câu thì bắt đầu đoạn mới
        if re.search(r'[.!?;]["”’)]?$', current):
            paragraphs.append(current)
            current = line
        else:
            # Nối dòng bị ngắt giữa câu
            current += " " + line

    if current:
        paragraphs.append(current)

    return "\n\n".join(paragraphs).strip()


def extract_pdf(pdf_path: Path) -> list[dict]:
    """Trích xuất nội dung PDF theo từng trang."""

    pages = []

    with pymupdf.open(pdf_path) as document:
        for page_number, page in enumerate(document, start=1):
            raw_text = page.get_text("text")
            cleaned = clean_text(raw_text)

            if cleaned:
                pages.append({
                    "page": page_number,
                    "text": cleaned,
                })

    return pages
