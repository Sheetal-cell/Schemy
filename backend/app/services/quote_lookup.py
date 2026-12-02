import re


def normalise_text(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().lower()


def find_quote_chunk(quote: str, chunks: list[dict[str, str]]) -> str | None:
    wanted = normalise_text(quote)
    if not wanted:
        return None
    for chunk in chunks:
        if wanted in normalise_text(chunk["text"]):
            return chunk["chunk_id"]
    return None
