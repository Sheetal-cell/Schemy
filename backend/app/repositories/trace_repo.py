from typing import Protocol

from sqlalchemy import JSON, Column, Float, Integer, MetaData, String, Table, Text, create_engine
from sqlalchemy.engine import Engine

from app.schemas.trace import TraceRecord


class TraceRepository(Protocol):
    def add(self, record: TraceRecord) -> None: ...

    def list(self) -> list[TraceRecord]: ...
    def get(self, trace_id: str) -> TraceRecord | None: ...


class InMemoryTraceRepository:
    def __init__(self) -> None:
        self.records: dict[str, TraceRecord] = {}

    def add(self, record: TraceRecord) -> None:
        self.records[record.trace_id] = record

    def list(self) -> list[TraceRecord]:
        return list(self.records.values())

    def get(self, trace_id: str) -> TraceRecord | None:
        return self.records.get(trace_id)


class SQLTraceRepository:
    def __init__(self, database_url: str | None = None, engine: Engine | None = None) -> None:
        self.engine = engine or (create_engine(database_url) if database_url is not None else None)
        if self.engine is None:
            raise ValueError("A database URL or SQLAlchemy engine is required")

        metadata = MetaData()
        self.table = Table(
            "traces",
            metadata,
            Column("trace_id", String, primary_key=True),
            Column("redacted_query", Text, nullable=False),
            Column("slots_filled", JSON, nullable=False),
            Column("spans", JSON, nullable=False),
            Column("prompt_tokens", Integer, nullable=False, default=0),
            Column("completion_tokens", Integer, nullable=False, default=0),
            Column("est_cost_usd", Float, nullable=False, default=0.0),
        )
        metadata.create_all(self.engine)

    def add(self, record: TraceRecord) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                self.table.insert().prefix_with("OR REPLACE"),
                {
                    "trace_id": record.trace_id,
                    "redacted_query": record.redacted_query,
                    "slots_filled": record.slots_filled,
                    "spans": [span.model_dump(mode="json") for span in record.spans],
                    "prompt_tokens": record.prompt_tokens,
                    "completion_tokens": record.completion_tokens,
                    "est_cost_usd": record.est_cost_usd,
                },
            )

    def list(self) -> list[TraceRecord]:
        with self.engine.connect() as connection:
            rows = connection.execute(self.table.select()).mappings().all()
        return [self._row_to_record(row) for row in rows]

    def get(self, trace_id: str) -> TraceRecord | None:
        with self.engine.connect() as connection:
            row = connection.execute(
                self.table.select().where(self.table.c.trace_id == trace_id)
            ).mappings().first()
        return self._row_to_record(row) if row is not None else None

    def _row_to_record(self, row) -> TraceRecord:
        return TraceRecord.model_validate(
            {
                "trace_id": row["trace_id"],
                "redacted_query": row["redacted_query"],
                "slots_filled": row["slots_filled"],
                "spans": row["spans"],
                "prompt_tokens": row["prompt_tokens"],
                "completion_tokens": row["completion_tokens"],
                "est_cost_usd": row["est_cost_usd"],
            }
        )
