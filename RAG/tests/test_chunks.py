
from chunker import split_into_chunks
from document_config import DOCUMENT_DIR, DOCUMENTS
from pdf_processor import extract_pdf

all_chunks = []

for name, info in DOCUMENTS.items():
    if info["document_type"] != "knowledge":
        continue

    pages = extract_pdf(DOCUMENT_DIR / name)

    for page in pages:
        chunks = split_into_chunks(page["text"])

        for index, chunk in enumerate(chunks):
            chunk.update({
                "id": f"{name}-p{page['page']}-c{index}",
                "source": name,
                "page": page["page"],
                "document_type": info["document_type"],
                "allow_doan_vien": "doan_vien" in info["allowed_roles"],
                "allow_can_bo": "can_bo" in info["allowed_roles"],
                "allow_bi_thu": "bi_thu" in info["allowed_roles"],
            })

            all_chunks.append(chunk)


print("TỔNG SỐ CHUNKS:", len(all_chunks))

print("\nTHỐNG KÊ TOKEN:")
token_counts = [c["token_count"] for c in all_chunks]

print("Nhỏ nhất:", min(token_counts))
print("Lớn nhất:", max(token_counts))
print("Trung bình:", round(sum(token_counts) / len(token_counts), 2))

print("\nKIỂM TRA PHÂN QUYỀN:")

role_fields = {
    "doan_vien": "allow_doan_vien",
    "can_bo": "allow_can_bo",
    "bi_thu": "allow_bi_thu",
}

for role, field in role_fields.items():
    accessible = [
        c for c in all_chunks if c[field]
    ]

    forbidden = [
        c for c in all_chunks if not c[field]
    ]

    print(
        f"{role}: "
        f"{len(accessible)} chunks được truy cập | "
        f"{len(forbidden)} chunks bị chặn"
    )

print("\nKIỂM TRA 3 CHUNK MẪU:")

for chunk in all_chunks[:3]:
    print("\n" + "=" * 60)
    print("ID:", chunk["id"])
    print("Nguồn:", chunk["source"])
    print("Trang:", chunk["page"])
    print("Tokens:", chunk["token_count"])
    print(
        "Quyền truy cập:",
        {
            "doan_vien": chunk["allow_doan_vien"],
            "can_bo": chunk["allow_can_bo"],
            "bi_thu": chunk["allow_bi_thu"],
        }
    )
    print("Nội dung:", chunk["text"][:500])
