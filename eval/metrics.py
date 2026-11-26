"""Dependency-free retrieval evaluation metrics."""


def recall_at_k(relevant_ids: set[str], retrieved_ids: list[str], k: int) -> float:
    if k < 1:
        raise ValueError("k must be at least 1")
    if not relevant_ids:
        return 0.0
    return len(relevant_ids.intersection(retrieved_ids[:k])) / len(relevant_ids)


def reciprocal_rank(relevant_ids: set[str], retrieved_ids: list[str]) -> float:
    for rank, item_id in enumerate(retrieved_ids, start=1):
        if item_id in relevant_ids:
            return 1.0 / rank
    return 0.0


def mean_reciprocal_rank(
    relevant_by_query: list[set[str]],
    retrieved_by_query: list[list[str]],
) -> float:
    if len(relevant_by_query) != len(retrieved_by_query):
        raise ValueError("Query and result collections must have equal lengths")
    if not relevant_by_query:
        return 0.0
    scores = [
        reciprocal_rank(relevant, retrieved)
        for relevant, retrieved in zip(relevant_by_query, retrieved_by_query, strict=True)
    ]
    return sum(scores) / len(scores)
