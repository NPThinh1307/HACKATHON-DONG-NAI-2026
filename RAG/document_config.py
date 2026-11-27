
from pathlib import Path

# Thư mục chứa các tài liệu PDF
DOCUMENT_DIR = Path(__file__).parent / "documents"

# Các vai trò được hệ thống hỗ trợ
ROLES = ["doan_vien", "can_bo", "bi_thu"]

# Danh sách tài liệu và quyền truy cập
DOCUMENTS = {
    "ĐOÀN-VIÊN.pdf": {
        "document_type": "knowledge",
        "allowed_roles": ["doan_vien"],
    },
    "CÁN-BỘ.pdf": {
        "document_type": "knowledge",
        "allowed_roles": ["can_bo"],
    },
    "BÍ-THƯ.pdf": {
        "document_type": "knowledge",
        "allowed_roles": ["bi_thu"],
    },
    "KIẾN-THỨC-CHUNG-VỀ-ĐOÀN-THANH-NIÊN-ĐỒNG-NAI.pdf": {
        "document_type": "knowledge",
        "allowed_roles": ROLES,
    },
    "KIẾN-THỨC-CHUNG-VỀ-ĐOÀN-THANH-NIÊN.pdf": {
        "document_type": "knowledge",
        "allowed_roles": ROLES,
    },
    "TỔNG-QUAN-CHUNG-VỀ-ĐOÀN-VIÊN-SỐ.pdf": {
        "document_type": "knowledge",
        "allowed_roles": ROLES,
    },
    "HƯỚNG-DẪN-TRỢ-LÝ-AI.pdf": {
        "document_type": "assistant_rules",
        "allowed_roles": [],
    },
}
