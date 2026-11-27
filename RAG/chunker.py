
import tiktoken

# Bộ mã hóa dùng để ước lượng token
ENCODING = tiktoken.get_encoding("cl100k_base")

CHUNK_SIZE = 500
CHUNK_OVERLAP = 70


def split_into_chunks(text: str) -> list[dict]:
    """Chia văn bản thành các chunk có overlap."""

    paragraphs = [
        p.strip()
        for p in text.split("\n\n")
        if p.strip()
    ]

    chunks = []
    current_tokens = []

    separator = ENCODING.encode("\n\n")

    def save_chunk(tokens):
        if tokens:
            chunks.append({
                "text": ENCODING.decode(tokens),
                "token_count": len(tokens),
            })

    for paragraph in paragraphs:
        paragraph_tokens = ENCODING.encode(paragraph)

        # Nếu một đoạn dài hơn giới hạn chunk,
        # chia riêng đoạn đó thành các phần nhỏ
        if len(paragraph_tokens) > CHUNK_SIZE:
            save_chunk(current_tokens)
            current_tokens = []

            step = CHUNK_SIZE - CHUNK_OVERLAP

            for start in range(0, len(paragraph_tokens), step):
                part = paragraph_tokens[start:start + CHUNK_SIZE]
                save_chunk(part)

            continue

        candidate = (
            current_tokens
            + (separator if current_tokens else [])
            + paragraph_tokens
        )

        if len(candidate) <= CHUNK_SIZE:
            current_tokens = candidate
        else:
            save_chunk(current_tokens)

            # Giữ phần cuối làm overlap
            available_overlap = max(
                0,
                CHUNK_SIZE - len(separator) - len(paragraph_tokens)
            )

            overlap_size = min(
                CHUNK_OVERLAP,
                available_overlap
            )

            overlap = current_tokens[-overlap_size:] if overlap_size else []

            current_tokens = (
                overlap
                + (separator if overlap else [])
                + paragraph_tokens
            )

    save_chunk(current_tokens)

    return chunks
