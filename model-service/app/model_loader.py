import hashlib
import math
import os
from typing import Any

from app.config import CONFIG


class ModelLoader:
    def __init__(self) -> None:
        self.embedding_model: Any = None
        self.reranker_model: Any = None
        self.torch: Any = None

        self.embedding = CONFIG["embedding"]
        self.reranker = CONFIG["reranker"]
        self.inference = CONFIG["inference"]
        self.fake_models = self.inference["fake_models"]
        self.load_state = "fake" if self.fake_models else "not_started"
        self.load_error: str | None = None

    def load(self) -> None:
        if self.fake_models:
            self.load_state = "fake"
            return

        self.load_state = "loading"
        self.load_error = None
        try:
            import torch
            from sentence_transformers import CrossEncoder, SentenceTransformer

            self.torch = torch
            cpu_threads = max(
                1, int(os.getenv("MODEL_CPU_THREADS", str(os.cpu_count() or 4)))
            )
            interop_threads = max(1, int(os.getenv("MODEL_INTEROP_THREADS", "2")))
            torch.set_num_threads(cpu_threads)
            try:
                torch.set_num_interop_threads(interop_threads)
            except RuntimeError:
                pass

            cache_dir = self.inference["model_cache_dir"]

            self.embedding_model = SentenceTransformer(
                self.embedding["model_id"],
                revision=self.embedding["revision"],
                cache_folder=cache_dir,
                device="cpu",
                trust_remote_code=False,
            )
            self.embedding_model.max_seq_length = self.embedding["max_sequence_length"]

            self.reranker_model = CrossEncoder(
                self.reranker["model_id"],
                revision=self.reranker["revision"],
                cache_folder=cache_dir,
                max_length=self.reranker["max_sequence_length"],
                device="cpu",
                trust_remote_code=False,
            )
            self.load_state = "ready"
        except Exception as exc:
            self.load_state = "failed"
            self.load_error = f"{type(exc).__name__}: {exc}"
            raise

    def health(self) -> dict[str, Any]:
        loaded = self.embedding_model is not None and self.reranker_model is not None
        return {
            "models_loaded": loaded,
            "ready": self.fake_models or loaded,
            "load_state": self.load_state,
            "load_error": self.load_error,
            "embedding_model": self.embedding["model_id"],
            "embedding_revision": self.embedding["revision"],
            "reranker_model": self.reranker["model_id"],
            "reranker_revision": self.reranker["revision"],
            "embedding_dimension": self.embedding["dimension"],
            "fake_models": self.fake_models,
        }

    def embed(self, texts: list[str], task: str) -> list[list[float]]:
        prefix = (
            self.embedding["query_prefix"]
            if task == "query"
            else self.embedding["passage_prefix"]
        )
        prepared = [prefix + text.strip() for text in texts]

        if self.fake_models:
            return [self._fake_embedding(text) for text in prepared]

        if self.embedding_model is None or self.torch is None:
            raise RuntimeError("Embedding model is not loaded")

        with self.torch.inference_mode():
            vectors = self.embedding_model.encode(
                prepared,
                batch_size=16,
                convert_to_tensor=True,
                normalize_embeddings=self.embedding["normalize_embeddings"],
                show_progress_bar=False,
            )
        return vectors.cpu().tolist()

    def rerank(
        self,
        query: str,
        documents: list[dict[str, str]],
    ) -> list[dict[str, Any]]:
        pairs = [[query.strip(), document["text"]] for document in documents]

        if self.fake_models:
            scores = [
                self._fake_score(query, document["text"])
                for document in documents
            ]
        else:
            if self.reranker_model is None:
                raise RuntimeError("Reranker model is not loaded")

            scores = self.reranker_model.predict(
                pairs,
                batch_size=16,
                show_progress_bar=False,
            ).tolist()

        ranked = sorted(
            zip(documents, scores),
            key=lambda item: (-float(item[1]), item[0]["id"]),
        )
        return [
            {"id": document["id"], "score": float(score), "rank": rank}
            for rank, (document, score) in enumerate(ranked, start=1)
        ]

    @staticmethod
    def _fake_embedding(text: str) -> list[float]:
        vector = []
        for index in range(384):
            digest = hashlib.sha256(
                f"{index}:{text}".encode()
            ).digest()
            value = int.from_bytes(digest[:4], "big") / 2**31 - 1
            vector.append(value)

        norm = math.sqrt(sum(value * value for value in vector))
        return [value / norm for value in vector]

    @staticmethod
    def _fake_score(query: str, text: str) -> float:
        query_tokens = set(query.lower().split())
        text_tokens = set(text.lower().split())
        if not query_tokens:
            return 0.0
        return len(query_tokens & text_tokens) / len(query_tokens)


model_loader = ModelLoader()
