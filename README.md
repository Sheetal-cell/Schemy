# SchemeGuide

A bilingual (English/Hindi) scholarship eligibility assistant for students, parents and community helpers. SchemeGuide retrieves evidence from official scheme PDFs, evaluates eligibility using **verified deterministic rules**, and uses an LLM only to extract/explain information. Every factual claim should be traceable to a source page.

## Architecture

- Frontend: React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, react-i18next.
- Backend: Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, pytest.
- Database: PostgreSQL 16 + pgvector (Docker).
- Local LLM: Ollama behind an `LLMClient` interface.
- Retrieval: BM25 + vector search + Reciprocal Rank Fusion (RRF), followed by reranking.
- Evaluation: retrieval, extraction, verdict, refusal, injection, latency and cost metrics.

## Prerequisites

Install Git, Python 3.11, Node.js LTS (Node 22+), Docker Desktop with WSL 2 on Windows, and Ollama. Install links: https://www.python.org/downloads/ · https://nodejs.org/en/download/ · https://docs.docker.com/desktop/setup/install/windows-install/ · https://ollama.com/download

### Ollama model

```powershell
ollama pull qwen2.5:7b
ollama run qwen2.5:7b
```

If RAM is limited, use `qwen2.5:3b` and set `OLLAMA_MODEL=qwen2.5:3b` in `.env`. Ollama's local API is normally at `http://localhost:11434`; do not expose it publicly.

## Setup (Windows PowerShell)

```powershell
git clone https://github.com/Sheetal-cell/SchemeGuide.git
cd SchemeGuide
Copy-Item .env.example .env
docker compose -f infra/docker-compose.yml up -d
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

API docs: http://127.0.0.1:8000/docs · Frontend: http://localhost:5173 · PostgreSQL: localhost:5432.

## Important product constraints

1. Only verified rules may produce a definitive eligibility verdict. Unverified/outdated rules result in `UNCERTAIN`.
2. The deterministic Python rule engine decides eligibility; the LLM cannot override it.
3. Answers cite official document pages and include a confirm-on-official-site disclaimer.
4. Refuse when evidence is insufficient, retrieval confidence is below a calibrated threshold, or input is suspicious.
5. No accounts, application submission, or persistent storage of personal profile data. Do not log profile values.
6. Keep official PDFs and source URLs traceable; OCR is a last resort for scanned PDFs.

## Scaffold status

Initial scaffold only: health endpoint, config, model interface, minimal rule-engine example, Docker database, frontend shell, tests and CI. Ingestion, hybrid retrieval, verified scheme data, complete API endpoints, streaming chat and full evaluation remain to be implemented.