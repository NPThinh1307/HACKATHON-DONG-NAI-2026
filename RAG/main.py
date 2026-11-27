
import os
import secrets

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from rag_service import generate_answer


app = FastAPI(
    title="Doan Vien So - RAG API",
    description="AI assistant API for Doan Vien So",
    version="1.0.0"
)


class ChatRequest(BaseModel):
    question: str = Field(
        min_length=1,
        max_length=2000,
        description="Câu hỏi của người dùng"
    )

    role: str = Field(
        description="Vai trò người dùng từ Node.js"
    )


def verify_api_key(x_api_key: str = Header(default="")):
    expected_key = os.getenv("RAG_API_KEY")

    if not expected_key:
        raise HTTPException(
            status_code=503,
            detail="RAG API key chưa được cấu hình"
        )

    if not secrets.compare_digest(x_api_key, expected_key):
        raise HTTPException(
            status_code=401,
            detail="API key không hợp lệ"
        )


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "rag-api"
    }


@app.post("/api/rag/chat")
def chat(
    request: ChatRequest,
    _: None = __import__("fastapi").Depends(verify_api_key)
):
    result = generate_answer(
        question=request.question,
        node_role=request.role
    )

    return result
