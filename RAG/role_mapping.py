
ROLE_MAPPING = {
    "member": "doan_vien",
    "officer": "can_bo",
    "secretary": "bi_thu",
}


def map_role(node_role: str) -> str:
    """
    Chuyển vai trò từ Node.js sang vai trò của hệ thống RAG.
    Từ chối mọi vai trò không hợp lệ.
    """
    if not isinstance(node_role, str):
        raise ValueError("Vai trò không hợp lệ.")

    role = ROLE_MAPPING.get(node_role)

    if role is None:
        raise ValueError("Không có quyền truy cập RAG.")

    return role
