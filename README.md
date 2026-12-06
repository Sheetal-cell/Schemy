# Schemy

**Understand scholarship rules. Verify evidence. Evaluate eligibility transparently.**

Schemy is a bilingual (English/Hindi) scholarship-assistance platform that combines hybrid retrieval over official documents with deterministic eligibility rules. It is designed to help students and families navigate complex scholarship requirements without relying on an LLM to guess who qualifies.

**[▶ Watch the Schemy demo](https://drive.google.com/file/d/1homexqrJwiR-6dGCRvePu7megP6O_WQ2/view?usp=sharing)**

| Landing Page | Scheme Explorer | Eligibility Results |
|---|---|---|
| ![Schemy Landing Page](landing-page.png) | ![Schemy Scheme Explorer](scheme-explorer.png) | ![Schemy Eligibility Results](eligibility-results.png) |

## The problem & our approach

- **Scholarship rules are hard to navigate:** important eligibility conditions are buried in lengthy government PDFs, sometimes mixing English and Hindi.
- **A confident-sounding guess can cause real harm:** a pure chatbot may invent, omit or misinterpret income limits, academic conditions or exclusions.
- **Evidence must be traceable:** answers need to point back to the source document and page, not just produce a fluent explanation.
- **Eligibility should be reproducible:** Schemy uses retrieval to find evidence and a deterministic rule engine to evaluate supported rules; the language model does not make the final eligibility decision.

## Architecture & technology

| Layer | Technology | Role |
|---|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS | Bilingual application UI and document/scheme workflows |
| API | Python, FastAPI, Pydantic | Document, citation, retrieval, PDF-review and eligibility endpoints |
| Database | PostgreSQL + pgvector | Persistent chunk index and semantic retrieval |
| Lexical retrieval | Unicode-aware BM25 | Keyword matching across English and Hindi text |
| Embeddings | multilingual-e5-small | Multilingual query and passage representations |
| Ranking | Reciprocal Rank Fusion + BGE reranker | Combines lexical/semantic candidates and reranks evidence |
| PDF pipeline | PyMuPDF, Tesseract OCR | Page-aware extraction, structure-aware chunking and optional Hindi/English OCR |
| Eligibility | Python deterministic rule engine | Applies explicitly encoded scheme conditions independently of the LLM |

**Retrieval flow:** BM25 + multilingual pgvector search → Reciprocal Rank Fusion → cross-encoder reranking → ranked evidence with source/page provenance. The separate rule engine evaluates only rules that have been encoded for a scheme.

## What works today

- Hybrid BM25 + pgvector retrieval with RRF and cross-encoder reranking.
- Source/page metadata and citation lookup for retrieved chunks.
- Confidence/refusal gate for low-confidence evidence.
- Authenticated uploaded-PDF review with bounded extraction, security checks and exact quote/page verification.
- Scheme catalogue and deterministic eligibility API, with a CSSS rule fixture.
- Automated backend, model-service contract and frontend checks in CI.

## Roadmap & current limitations

- **Complete the end-to-end assistant:** the chat UI is present, but its chat-stream endpoint is not yet registered in FastAPI. Trace dashboard UI is also awaiting its report API.
- **Expand scheme coverage:** CSSS is currently the only deterministic scheme rule file. Other listed schemes are document/source metadata, not active eligibility rule sets.
- **Complete official-source review:** the CSSS rule file is marked verified while its source-manifest entry remains `review_required`. This mismatch must be resolved against the current official guideline, amendments and academic-year applicability before definitive real-world use.
- **Strengthen evaluation:** current extraction/verdict figures use a small synthetic fixture. A reviewed representative gold set and a measured real baseline are still needed.
- **Measure operational performance:** p50/p95 latency and an empirical cost comparison are not yet available; the cost tool needs real run records and pricing inputs.
- **Harden deployment:** add real database/model readiness checks, durable shared session storage and clean-clone deployment acceptance.

The repository contains implemented infrastructure and several working API workflows, but the complete bilingual scholarship-chat experience is **not yet end-to-end operational or production-ready**. Treat any eligibility output as provisional until the applicable official rules have been reviewed and verified.

## Evaluation & benchmarks

The CSSS fixture contains 12 synthetic family profiles. The table consolidates the recorded extraction and deterministic-verdict runs.

| Model / run | Machine | Exact extraction | Recall | Precision | Verdict accuracy | Runtime |
|---|---|---:|---:|---:|---:|---:|
| Qwen 2.5 3B (Runs 1–3) | B | 4/6 | 67% | 80% | 11/12 (91.7%) | 67–106 s |
| Qwen 2.5 7B (Run 4, cold start) | A | 5/6 | 83.3% | 83.3% | 12/12 (100%) | 380.9 s |
| Qwen 2.5 7B (Run 5) | A | 5/6 | 83.3% | 83.3% | 12/12 (100%) | 63.2 s |

**How to read these results:** Runs 4 and 5 were both executed on Machine A; Run 4 was a cold start. The 3B runs were executed on Machine B and the 7B runs on Machine A, so **their runtimes are not comparable**. These are preliminary results from a 12-profile synthetic fixture, one run per profile—not citation-accuracy scores, a representative applicant benchmark or proof of production accuracy. No p50/p95 latency or measured real-world cost result is available yet.

## Quick start (local setup)

For the complete platform setup—including OCR, Google OAuth, shared/local model-service configuration, index restore, evaluation, troubleshooting and team handoff—see **[docs/SETUP.md](docs/SETUP.md)**.

**Prerequisites:** Git, Python 3.11, Node.js 22+, Docker Desktop. A reachable real model service and its API key are required for hybrid semantic retrieval and reranking.

1. **Clone and configure**
   ```bash
   git clone https://github.com/Sheetal-cell/Schemy.git
   cd Schemy
   cp .env.example .env
   ```
   Set `EMBEDDER_URL` and `MODEL_SERVICE_API_KEY` in `.env` to the team's real shared model service. Keep secrets out of Git.

2. **Start PostgreSQL**
   ```bash
   docker compose --env-file .env -f infra/docker-compose.yml up -d db
   ```
   Restore the team's matching PostgreSQL index snapshot by following [the setup guide](docs/SETUP.md#every-teammate-clone-configure-restore).

3. **Install and start the backend**
   ```bash
   cd backend
   python -m venv .venv
   # Activate .venv, then:
   pip install -r requirements.txt
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --env-file ../.env
   ```

4. **Install and start the frontend** (in a second terminal, from the repository root)
   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

5. **Open the application**
   
   Visit [http://localhost:5173](http://localhost:5173). API documentation is available at [http://localhost:8000/docs](http://localhost:8000/docs).

---

For detailed installation variants and daily startup/shutdown commands, see [docs/SETUP.md](docs/SETUP.md).
