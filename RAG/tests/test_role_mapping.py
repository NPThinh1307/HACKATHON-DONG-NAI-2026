
from role_mapping import map_role

test_roles = [
    "member",
    "officer",
    "secretary",
    "admin",
    "unknown",
]

for role in test_roles:
    try:
        rag_role = map_role(role)
        print(f"{role} -> {rag_role}")
    except ValueError as error:
        print(f"{role} -> BỊ TỪ CHỐI: {error}")
