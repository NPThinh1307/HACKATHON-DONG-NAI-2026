
from assistant_prompt import build_system_prompt

for role in ["doan_vien", "can_bo", "bi_thu"]:
    prompt = build_system_prompt(role)

    print("=" * 50)
    print("VAI TRÒ:", role)
    print("Độ dài prompt:", len(prompt), "ký tự")
    print("Có nội dung phân quyền:", "NGUYÊN TẮC PHÂN QUYỀN" in prompt)
    print("Có quy tắc bảo vệ dữ liệu:", "BẢO VỆ DỮ LIỆU" in prompt)
