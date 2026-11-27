
from retrieval import search_chunks

# Lấy toàn bộ chunks có thể truy xuất cho từng vai trò.
query = "Thông tin về tổ chức Đoàn và nhiệm vụ của từng chức danh"

expected_forbidden = {
    "member": ["CÁN-BỘ.pdf", "BÍ-THƯ.pdf"],
    "officer": ["ĐOÀN-VIÊN.pdf", "BÍ-THƯ.pdf"],
    "secretary": ["ĐOÀN-VIÊN.pdf", "CÁN-BỘ.pdf"],
}

for role, forbidden_files in expected_forbidden.items():
    print("\n" + "=" * 55)
    print("KIỂM TRA VAI TRÒ:", role)

    results = search_chunks(query, role, top_k=100)

    found_ids = [item["id"] for item in results]

    leaked = [
        filename
        for filename in forbidden_files
        if any(filename in chunk_id for chunk_id in found_ids)
    ]

    print("Số chunks truy xuất:", len(results))
    print("Tài liệu bị cấm xuất hiện:", leaked)

    if leaked:
        print("KẾT QUẢ: THẤT BẠI")
    else:
        print("KẾT QUẢ: ĐẠT")
