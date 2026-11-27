
import numpy as np

from retrieval import embed_query, cosine_similarity

query1 = "Đoàn viên thanh niên có những nhiệm vụ gì?"
query2 = "Nhiệm vụ của đoàn viên là gì?"

vector1 = embed_query(query1)
vector2 = embed_query(query2)

similarity = cosine_similarity(vector1, vector2)

print("Chiều vector:", len(vector1))
print("Độ tương đồng:", round(similarity, 4))
print("Vector hợp lệ:", np.isfinite(vector1).all())
