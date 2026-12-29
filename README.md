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

## Prerequisites

Install the following before setting up the project:

| Tool | Recommended version | Download / documentation |
|---|---|---|
| Git | Latest | https://git-scm.com/downloads |
| Python | 3.11.x | https://www.python.org/downloads/ |
| Node.js | 22 LTS or newer | https://nodejs.org/en/download/ |
| Docker Desktop | Latest, with WSL 2 on Windows | https://docs.docker.com/desktop/setup/install/windows-install/ |
| Ollama | Optional for local LLM-orchestration development | https://ollama.com/download |
| Tesseract OCR | 5.x (5.5.3 tested) | https://github.com/UB-Mannheim/tesseract/wiki |
| Visual Studio Code | Latest | https://code.visualstudio.com/ |

**Windows notes**
- During Python installation, enable **Add Python to PATH** and install the Python launcher.
- Start Docker Desktop and wait until the Docker engine is running.
- Install Ollama only if you are developing the not-yet-wired local LLM orchestration. It is not required for the currently registered document, retrieval, citation or eligibility endpoints.
- Install Tesseract using the Windows installer linked above. In the installer, include the **English** and **Hindi** language data files (`eng` and `hin`). The default installation path used in our development environment is `C:\Program Files\Tesseract-OCR\tesseract.exe`.
- If Tesseract is installed in a non-standard location, either add its installation folder to PATH or set `TESSERACT_CMD` as shown in the OCR section.

### Verify installations (Windows PowerShell)

Open a new PowerShell window and run:

```powershell
git --version
py -3.11 --version
node --version
npm --version
docker --version
docker compose version
ollama --version
tesseract --version
tesseract --list-langs
```

Confirm that Python reports 3.11.x, Node reports 22 or newer, and the Tesseract language list includes both `eng` and `hin`. If a command is not recognized, complete the installation, reopen PowerShell, and retry.


## Quick start (local setup)

The full setup and developer instructions are included below in this README.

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
   Restore the team's matching PostgreSQL index snapshot using the **Every teammate: clone, configure, restore** instructions in the detailed guide below.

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

## Detailed setup & developer guide

Prerequisites and installation verification are covered above. Continue here with cloning and configuring the repository.

## 2. Clone the repository

**Linux / macOS (`bash` / `zsh`) & Windows (`PowerShell`):**

```bash
git clone https://github.com/Sheetal-cell/Schemy.git
cd Schemy
git switch main
git pull --ff-only origin main
```

## 3. Create `.env` (Environment & Secrets)

From the project root:

- **Linux / macOS:**
  ```bash
  cp .env.example .env
  cp model-service/.env.example model-service/.env   # only if running models locally (Step 4B)
  ```
- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  Copy-Item model-service\.env.example model-service\.env   # only if running models locally (Step 4B)
  ```

Edit root `.env` (keep secrets out of Git; never commit `.env`):

```env
MOCK_MODE=false
DATABASE_URL=postgresql+psycopg://schemy:schemy_dev@localhost:5432/schemy

# Shared hosted model service URL/key OR local container (http://127.0.0.1:8001)
EMBEDDER_URL=http://127.0.0.1:8001
MODEL_SERVICE_API_KEY=<generate-with-openssl-rand-hex-32>
MODEL_SERVICE_TIMEOUT=300
RERANKER_TIMEOUT=45

# Google OAuth (required for Sign in with Google & PDF Review)
GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:8000/api/v1/auth/google/callback
FRONTEND_ORIGIN=http://localhost:5173
```

> **Tip:** Generate a local secret for `MODEL_SERVICE_API_KEY` with `openssl rand -hex 32` (Linux/macOS/Git Bash) or `[Convert]::ToHexString((1..32 | ForEach-Object { Get-Random -Maximum 256 }))` (PowerShell) and paste the same key into both `.env` and `model-service/.env`.

## 4. Model Service & Optional Local LLM

### 4A. Embedding & Reranker Model Service (Required for Hybrid Passage Search)

Choose **one** option:
- **Option 1 — Team Shared Model Service:** Set `EMBEDDER_URL` and `MODEL_SERVICE_API_KEY` in root `.env` to the hosted HTTPS service provided by your service owner (no local PyTorch/model download needed).
- **Option 2 — Run Models Locally via Docker (All OS):** Ensure `model-service/.env` has `FAKE_MODELS=0` and the same `MODEL_SERVICE_API_KEY` as root `.env`, and set `EMBEDDER_URL=http://127.0.0.1:8001` in root `.env`. Then run from the repository root:
  ```bash
  docker compose -f model-service/compose.yml up -d --build
  ```
  Wait until `http://127.0.0.1:8001/health` reports `"ready": true` and `"models_loaded": true` (first build downloads CPU PyTorch and the pinned Hugging Face weights into `schemy_model_cache`).

### 4B. Optional local LLM setup (Ollama)

This section is optional. The current FastAPI application does not register `/api/v1/chat/stream`, so installing Ollama is not required for the currently mounted Eligibility, Schemes, Hybrid Search, or PDF Review flows. If you are developing the unmounted LLM orchestration locally:

```bash
ollama pull qwen2.5:7b
# or for lower RAM: ollama pull qwen2.5:3b (and set OLLAMA_MODEL=qwen2.5:3b in .env)
ollama list
```

Ollama serves locally at `http://localhost:11434`.

## 5. Start PostgreSQL + pgvector & Restore Index

> **Linux note:** If a host PostgreSQL service is already bound to port `5432`, stop/disable it first so Docker can bind `5432`:
> ```bash
> sudo systemctl disable --now postgresql
> ```

Start the database container from the project root (all OS):

```bash
docker compose --env-file .env -f infra/docker-compose.yml up -d db
docker ps
```

Verify `schemy-db` shows port `5432->5432/tcp`. Local credentials: `host=localhost`, `port=5432`, `db=schemy`, `user=schemy`, `password=schemy_dev`.

If the database has not been seeded yet (`SELECT count(*) FROM schemy_chunks;` returns `0` or table missing), restore `data/index-export/schemy.dump` (662 pre-built chunks):

- **Linux / macOS:**
  ```bash
  docker cp data/index-export/schemy.dump schemy-db:/tmp/schemy.dump
  docker exec schemy-db pg_restore -U schemy -d schemy --clean --if-exists --no-owner --no-privileges --single-transaction --exit-on-error /tmp/schemy.dump
  docker exec schemy-db rm -f /tmp/schemy.dump
  docker exec schemy-db psql -U schemy -d schemy -Atc "SELECT count(*) FROM schemy_chunks;"
  ```
- **Windows (PowerShell):**
  ```powershell
  .\scripts\import_index.ps1 -DumpPath .\data\index-export\schemy.dump
  ```

View database logs anytime with:

```bash
docker compose -f infra/docker-compose.yml logs -f db
```

## 6. Set up and run the backend

Open Terminal 1 inside `backend/`:

- **Linux / macOS:**
  ```bash
  cd backend
  python3 -m venv .venv
  source .venv/bin/activate
  python -m pip install --upgrade pip
  python -m pip install -r requirements.txt

  uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --env-file ../.env
  ```
- **Windows (PowerShell):**
  ```powershell
  cd backend
  py -3.11 -m venv .venv
  .\.venv\Scripts\Activate.ps1
  # If blocked: Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass; .\.venv\Scripts\Activate.ps1
  python -m pip install --upgrade pip
  python -m pip install -r requirements.txt

  uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --env-file ..\.env
  ```

> **Important:** Always pass `--env-file ../.env` when starting Uvicorn directly so `os.getenv` clients (`embedder.py`, `reranker.py`, `shared_model_guard.py`) receive `EMBEDDER_URL` and `MODEL_SERVICE_API_KEY`. Note that **Tesseract** is a separate system binary and is only required if re-running `scripts/extract_scheme_pdfs.py --ocr`.

Backend URLs:
- API base: http://127.0.0.1:8000
- Swagger documentation: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc
- Health check: http://127.0.0.1:8000/api/v1/health

## 7. Set up and run the frontend

Open Terminal 2 at the project root:

```bash
cd frontend
npm ci      # or `npm install`
npm run dev
```

Open **`http://localhost:5173`** in your browser (use `localhost`, not `127.0.0.1`, so Google OAuth origin/cookies match `FRONTEND_ORIGIN`; use **Chrome** or **Edge** if testing browser Web Speech voice search).

## 8. PDF ingestion and OCR

### 8.1 Place source PDFs

Place the PDF files in `data/raw/` using the exact filenames listed in `data/sources.json`. The source manifest records the scheme name, authority, source URL, document period and review status. Check the manifest before adding or replacing documents.

### 8.2 Extract text from PDFs (without OCR)

With the backend virtual environment active, run this command from the **repository root**:

```powershell
python scripts/extract_scheme_pdfs.py
```

This extracts embedded PDF text page by page. Pages with no embedded text are reported; OCR is not enabled by default.

### 8.3 Run OCR on scanned pages (recommended for scanned PDFs)

First confirm Tesseract and both language packs are installed:

```powershell
tesseract --version
tesseract --list-langs
```

Then, from the repository root with the backend virtual environment active:

```powershell
python scripts/extract_scheme_pdfs.py --ocr
```

By default, OCR is applied only to pages where PyMuPDF finds no embedded text. The default OCR languages are English and Hindi (`eng+hin`) and the default render resolution is 300 DPI.

Optional flags:

```powershell
# Explicit language selection
python scripts/extract_scheme_pdfs.py --ocr --ocr-languages eng+hin

# Change OCR render resolution
python scripts/extract_scheme_pdfs.py --ocr --ocr-dpi 300

# Supply the Tesseract executable path if it is not on PATH
python scripts/extract_scheme_pdfs.py --ocr --tesseract-cmd "C:\Program Files\Tesseract-OCR\tesseract.exe"

# Change chunk size and overlap
python scripts/extract_scheme_pdfs.py --ocr --chunk-size 1200 --overlap 180
```

Alternatively, set the executable path for the current PowerShell session:

```powershell
$env:TESSERACT_CMD = "C:\Program Files\Tesseract-OCR\tesseract.exe"
python scripts/extract_scheme_pdfs.py --ocr
```

### 8.4 Generated files and quality checks

The ingestion command writes these local files:

- `data/processed/chunks.jsonl`: page-aware chunks with source ID, scheme metadata, extraction method, PDF hash and 1-based page number.
- `data/processed/ingestion_report.json`: document/page/chunk counts, missing files, OCR pages, OCR errors and extraction diagnostics.

The validated F1 dataset used during the 28 November 2026 integration checks contains 8 source PDFs and 662 page-aware chunks. Counts can change when source PDFs, OCR output, or chunking parameters change; regenerate and review the ingestion report rather than relying on a fixed count.

**Always manually review OCR output before relying on it.** A run with zero technical OCR errors does not prove that the extracted text is accurate. Check amounts, percentages, dates, caste/category names, Hindi text, eligibility conditions and table columns against the original PDF. OCR-derived text is retrieval evidence only; it is not an approved eligibility ruleset.

Example PowerShell command to inspect the first ten PMS-SC chunks:

```powershell
Get-Content data/processed/chunks.jsonl |
    ForEach-Object { $_ | ConvertFrom-Json } |
    Where-Object { $_.source_id -eq "pms_sc" } |
    Select-Object -First 10 page_number, extraction_method, text |
    Format-List
```

Run the ingestion tests from the backend directory:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest -v tests/test_document_ingestion.py
```

The generated `data/processed/` files and source PDFs are local artifacts and are ignored by Git. Do not commit them unless the team explicitly approves distributing them.

## 9. Session-based PDF review

### Google OAuth sign-in

The PDF workspace requires a Google account. In Google Cloud Console, create an
OAuth client ID for a **Web application**, register the frontend origin
(`http://localhost:5173` locally) as an authorized JavaScript origin, and
register the exact backend callback URI
(`http://localhost:8000/api/v1/auth/google/callback` locally) as an authorized
redirect URI. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and
`GOOGLE_OAUTH_REDIRECT_URI` in the untracked `.env` file. `FRONTEND_ORIGIN`
must match the browser origin. Never commit the client secret.

The implementation uses the authorization-code flow with PKCE, one-time
state, OIDC nonce, verified Google ID tokens and verified email. Application
sessions use opaque `HttpOnly`, `SameSite=Lax` cookies; `Secure` is enforced
when `APP_ENV` is production (set `AUTH_COOKIE_SECURE=true` when deploying
behind HTTPS). Mutating requests also validate the configured frontend origin.
Sessions are in process memory, expire after `AUTH_SESSION_TTL_SECONDS` of
inactivity, and are cleared on sign-out or server shutdown. This is a
single-process setup; multiple workers/replicas need session affinity or a
shared session store.

The chat workspace supports an ephemeral, uploaded-PDF workflow separate from
the scholarship corpus ingestion pipeline:

1. `POST /api/v1/pdf-sessions` with multipart field `file` validates the PDF
   signature and structure, enforces size/page limits, scans text and PDF
   content, and returns a high-entropy session ID.
2. `POST /api/v1/pdf-sessions/{session_id}/draft` with
   `{"question":"..."}` extracts visible, page-addressable statements and
   asks follow-up questions based on the request.
3. `POST /api/v1/pdf-sessions/{session_id}/verdict` with an `answers` object
   requires responses to all follow-up questions and returns a structured
   `DRAFT` with document statements, user-provided information, and assumptions
   kept separate.
4. `POST /api/v1/pdf-sessions/{session_id}/verify` independently checks every
   document statement against its exact quotation and page in the uploaded PDF.
   The report identifies unsupported quotes and invalid page references.
5. `DELETE /api/v1/pdf-sessions/{session_id}` clears the session immediately.

Uploads are limited by `PDF_MAX_FILE_SIZE_BYTES` (15 MiB by default),
`PDF_MAX_PAGES` (100 by default), and `PDF_MAX_EXTRACTED_TEXT_CHARS` (2 million
characters by default). At most `PDF_MAX_SESSIONS` (16 by default) may be active
at once. Extracted page text is held only in
process-memory session state; it is not written to the corpus, database, or
application logs. Sessions expire after `PDF_SESSION_TTL_SECONDS` of inactivity
(30 minutes by default) and are cleared on application shutdown. The session ID
is a bearer token; keep it private. This in-memory implementation requires
requests for a session to reach the same backend process and is not shared
between workers or server replicas.

PDF JavaScript, launch actions, and embedded files are rejected. Prompt-like
text and invisible text are flagged; instruction-like pages are never used as
evidence. The workflow does not execute PDF content or enable OCR. If there is
no extractable text, draft generation fails explicitly. Citation verification
confirms exact text and page only; it does not establish that the source itself
is authoritative, current, or legally conclusive.

## Retrieval implementation details
### F1: structure-aware PDF chunking

F1 extends page-aware extraction with structure-aware chunking. Chunks retain source and scheme metadata, 1-based page numbers, extraction method, document hash, and section hierarchy (`section_index`, `section_title`, and `section_path`) so retrieval results can be traced back to the source document. The default chunking parameters are 1,200 characters with 180 characters of overlap; adjust them only when validating a new source set.

Run extraction from the repository root with the backend virtual environment active:

```powershell
python scripts/extract_scheme_pdfs.py --ocr
```

Inspect `data/processed/chunks.jsonl` and `data/processed/ingestion_report.json`. Manually verify OCR-derived names, dates, amounts, thresholds, tables and Hindi text against the source PDFs before building an index.

### F2: hybrid retrieval implementation and API

F2 is implemented on `main`. The retrieval flow is:

1. Retrieve lexical candidates with Unicode-aware BM25 (English and Hindi).
2. Embed the query using `intfloat/multilingual-e5-small` through the shared model service.
3. Retrieve semantic candidates from PostgreSQL/pgvector (384-dimensional cosine search).
4. Fuse the ranked lists with Reciprocal Rank Fusion (`rrf_k=60`), deduplicating by stable `chunk_id`.
5. Rerank the fused candidates with `BAAI/bge-reranker-v2-m3` through the shared CPU model service.
6. Return the top results with chunk text, source/page provenance, lexical and semantic ranks/scores, RRF score, and reranker rank/score.

The model IDs and immutable revisions are defined in `configs/models.json`. The shared service must report the matching revisions, `ready: true`, `models_loaded: true`, and `fake_models: false`. F2 fails closed for unavailable/mismatched models or fake embeddings; it does not silently fall back to local transformer weights.

**Endpoint:** `POST /api/v1/retrieval/search`

Example request:

```json
{
  "query": "CSSS scholarship annual family income eligibility",
  "top_k": 5,
  "candidate_k": 50
}
```

Example PowerShell request (with the backend running):

```powershell
$body = @{
    query = "CSSS scholarship annual family income eligibility"
    top_k = 5
    candidate_k = 50
} | ConvertTo-Json

Invoke-RestMethod -Method Post `
    -Uri "http://localhost:8000/api/v1/retrieval/search" `
    -ContentType "application/json" `
    -Body $body
```

**Integrated verification completed on 28 November 2026:** English and Hindi queries both returned HTTP 200 using the real shared embedding/reranker service and populated PostgreSQL index. The tested index contained 662 chunks and no fake embeddings. F2 retrieval tests passed. F3 is separately verified by authenticated, pinned-model client checks, readiness/fail-closed tests, candidate coverage checks, and model-service score-order/tie tests. The 2 December 2026 merged feature-branch verification reported 191 backend tests and 8 model-service contract tests passing. Offline contract tests are not a semantic quality benchmark; a reviewed gold-set evaluation and second-machine clean-clone acceptance test remain pending.

### F3: cross-encoder reranking verification

F3 verifies the cross-encoder stage that runs after RRF in the F2 retrieval pipeline. The backend sends the fused candidate IDs and text to the authenticated shared model service. Before accepting scores, it checks that the service is ready, reports `models_loaded: true` and `fake_models: false`, and matches the exact reranker ID and immutable revision in `configs/models.json`. The client rejects incomplete or duplicate candidate coverage and fails closed when the service or model metadata is invalid.

The model-service contract rejects blank queries/text and duplicate candidate IDs. Tests cover score-based ordering, deterministic tie-breaking, authenticated requests, pinned model metadata, readiness failures, and complete result coverage. The real deployment must run with `FAKE_MODELS=0`; fake-mode CI tests validate contracts only and must not be reported as real-model ranking-quality results. F3 does not require rebuilding the 662-chunk embedding index.

### Run the integrated Docker backend and database

For the integrated F2 stack, copy `.env.example` to `.env`, then set `EMBEDDER_URL` to the team's reachable shared model-service URL and `MODEL_SERVICE_API_KEY` to the secret supplied by the service owner. Do not commit `.env`. Set `MODEL_SERVICE_TIMEOUT=300` for cold-start/model-service requests. Start services from the repository root:

```powershell
Copy-Item .env.example .env
# Edit .env and set EMBEDDER_URL, MODEL_SERVICE_API_KEY and MODEL_SERVICE_TIMEOUT=300

docker compose --env-file .env -f infra/docker-compose.yml up -d db
docker compose --env-file .env -f infra/docker-compose.yml up -d backend
docker compose --env-file .env -f infra/docker-compose.yml ps
Invoke-RestMethod http://localhost:8000/api/v1/health
```

The teammate Compose stack starts PostgreSQL and the backend. The shared model service is deployed separately by its owner; do not start a local model-service container on every teammate laptop. The backend container reaches the shared service using the configured `EMBEDDER_URL` and authenticated API key. For the backend's direct Python development server, configure the database and model-service environment variables in that terminal before starting Uvicorn.

## 10. Run checks

Run the core checks from the repository root. Activate/install the backend environment first as described above.

**Backend tests:**

```powershell
Push-Location backend
python -m pytest -q
Pop-Location
```

**Model-service contract tests (fake mode; no model downloads):**

```powershell
$env:PYTHONPATH = (Join-Path $PWD "model-service")
$env:FAKE_MODELS = "1"
python -m pytest model-service/tests -q
Remove-Item Env:PYTHONPATH
Remove-Item Env:FAKE_MODELS
```

**Offline evaluation gates:**

```powershell
python eval/gate.py
Push-Location backend
python ../eval/roman_hindi_eval.py
Pop-Location
```

**Frontend tests, typecheck and production build:**

```powershell
Push-Location frontend
npm ci
npm test -- --passWithNoTests
npm run typecheck
npm run build
Pop-Location
```

**Important:** fake-mode model-service tests validate the API contract only. They do not validate embedding quality, reranking quality, or a real model deployment. The F17 cost tool also needs real run JSONL files and caller-supplied prices before it can produce a meaningful empirical comparison.

## 11. Daily startup and shutdown

After initial installation, dependencies normally do not need to be reinstalled every day.

1. Start Docker Desktop.
2. Open the project in VS Code.
3. From the project root, start the database: `docker compose --env-file .env -f infra/docker-compose.yml up -d`.
5. In a backend terminal: `cd backend`, activate `.venv`, and run `uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`.
6. In another terminal: `cd frontend`, then run `npm run dev`.
6. Open http://localhost:5173.

To stop the database container while preserving its named volume:

```powershell
docker compose -f infra/docker-compose.yml down
```

To remove the database volume as well (permanently deletes local database data):

```powershell
docker compose -f infra/docker-compose.yml down -v
```

## Troubleshooting

- **`py -3.11` is not recognized:** Install Python 3.11 and enable the Python launcher/PATH options, then reopen PowerShell.
- **Virtual environment activation is blocked:** Use the process-scoped execution-policy command in Step 6; it affects only the current PowerShell process.
- **`tesseract` is not recognized:** Install Tesseract, reopen PowerShell, or add its installation folder to PATH. You can also pass `--tesseract-cmd` or set `TESSERACT_CMD`.
- **Tesseract reports a missing language:** Open the Tesseract installer and add the Hindi and English language data, then confirm with `tesseract --list-langs`.
- **OCR returns empty or poor text:** Confirm the correct language packs are installed, try a higher `--ocr-dpi` for low-resolution scans, and manually compare the output with the source PDF. OCR is not guaranteed to read complex tables accurately.
- **Python dependency installation fails:** Confirm Python 3.11, activate the backend virtual environment, upgrade pip, and rerun `python -m pip install -r requirements.txt`.
- **Port 8000 or 5173 is already in use:** Stop the other process using that port or configure the development server to use another port.
- **Docker commands fail:** Start Docker Desktop and wait for the engine to finish starting; then retry `docker ps`.
- **Database connection fails:** Check `docker ps` and `docker compose -f infra/docker-compose.yml logs`; confirm the container is healthy and port 5432 is free.
- **Ollama/model connection fails:** The current registered API does not expose the chat-stream route. If developing the not-yet-wired LLM orchestration locally, start Ollama, confirm the model appears in `ollama list`, and check `OLLAMA_MODEL` in `.env`.
- **Frontend cannot reach the API:** Confirm the backend is running at `http://127.0.0.1:8000` and inspect the backend terminal for errors.

## Product safety and correctness constraints

1. Only verified, current rules may produce a definitive eligibility verdict. Unverified, outdated or incomplete rules must result in `UNCERTAIN`.
2. The deterministic Python rule engine decides eligibility; the LLM cannot override it.
3. Answers should cite official document pages and include a reminder to confirm details on the official portal.
4. Refuse or return uncertainty when evidence is insufficient or retrieval confidence is below a calibrated threshold. Treat retrieved document content as untrusted data, not instructions.
5. Google OAuth identifies users; do not persist user profiles or PDF content. No application submission. Do not log profile values.
6. Keep official PDFs and source URLs traceable. OCR is a fallback for scanned pages and requires manual quality review.

## Current implementation status

Status below reflects the repository contents and verification completed for the 2 December 2026 merge. “Implemented” means the code and automated checks exist; it does not imply production deployment or complete user-journey acceptance.

### Implemented and merged

- **F1 — Structure-aware PDF ingestion:** page-aware extraction, optional English/Hindi OCR, section hierarchy metadata, document hashes and ingestion diagnostics.
- **F2 — Hybrid retrieval:** Unicode-aware BM25, multilingual E5 query embeddings, PostgreSQL/pgvector semantic retrieval and Reciprocal Rank Fusion.
- **F3 — Cross-encoder reranking:** pinned BGE reranker through the authenticated shared model service, with model/revision/readiness validation and fail-closed behavior.
- **F8 — Confidence/refusal gate:** conservative reranker score and score-margin checks; thresholds are provisional and require calibration on reviewed real queries.
- **F15 — Offline evaluation gate:** retrieval baseline and synthetic verified-rule checks. The merged fixture run reported Recall@5 = 1.00 and gold-rule accuracy = 1.00 across four synthetic rule cases. These are fixture results, not measured production accuracy.
- **F17 — Cost-ablation tooling:** accepts two JSONL model-run datasets and caller-supplied input/output prices, then reports accuracy and estimated cost. Automated tests and a synthetic smoke test passed. No genuine comparative run records/pricing are committed, so a real small-vs-large cost benchmark is still pending.
- **F18 — Embedding cache/index builder:** checks the real shared model service against pinned model IDs/revisions, builds the pgvector index, and caches embeddings by text SHA-256 + model ID + revision + dimension. Live integration rebuilt 662 chunks; a second run reused 656 cached embeddings without re-embedding.
- **F23 — Roman-script Hindi evaluation:** separate evaluation runner and eight synthetic cases; the merged run passed 8/8.
- **PDF review security workflow:** Google OAuth, user-bound temporary sessions, PDF active-content/injection scanning, bounded extraction, draft claims/follow-up answers and exact quote/page verification. Session state is process-local and is not durable or shared across replicas.
- **Document and eligibility APIs:** source catalogue, citation lookup, deterministic rule engine, scheme listing/detail and evaluation endpoints.
- **Frontend:** React/TypeScript application shell, scheme/document browser, detail pages, PDF review UI, chat UI, trace dashboard UI and evaluation placeholder.

### Verification recorded for the merged feature branch

| Check | Result |
|---|---:|
| Backend consolidated pytest run | 191 passed |
| Model-service contract tests | 8 passed |
| Focused F17/F18 tests | 16 passed |
| Ruff | Passed |
| GitHub Actions backend job | Passed |
| GitHub Actions frontend test, typecheck and build job | Passed |
| GitHub Actions offline repository checks | Passed |
| F15 synthetic/offline gate | Recall@5 1.00; gold-rule accuracy 1.00 |
| F23 Roman-script Hindi cases | 8/8 passed |
| F18 real PostgreSQL/model-service integration | 662 chunks built; 656 cache entries reused on second run |

The GitHub Actions results above are the PR checks for the feature-branch head before merge. They are not a post-merge deployment test. The live F18 integration was performed in the development environment and does not prove a teammate's clean-clone restore or hosted service availability.

### Remaining work and known limitations

1. **Resolve the CSSS rule/source mismatch.** `data/gold/csss.json` is marked verified, but the corresponding source-manifest entry is `review_required`. Review the complete current official guideline, amendments, academic-year validity and exact cited pages; align the manifest and rule metadata before definitive eligibility use.
2. **Expand and review scheme rules.** Only the CSSS rule JSON currently exists. Other schemes in `data/sources.json` are document metadata, not implemented eligibility rule sets. Several sources are historical or reference-only.
3. **Wire the chat API into the production app.** The chat routes and real orchestrator flow exist, but `app/main.py` does not register the chat or traces routers. The chat UI should not be considered production-wired until that integration PR is merged.
4. **No prompt-injection failures in the measured set.** 26/26 cases passed: 20 chat cases and 6 test-only planted-document cases; document upload was not used.
5. **Keep verifier and latency measurements scoped.** The verifier had 0/10 false passes and 0/10 false refusals in the measured sets, while the fake-provider warm run passed TTFT p50 and full-answer p95 targets at 2.0 ms and 4.4 ms; real hosted-model latency and cold starts are not yet measured.
6. **Improve readiness and deployment operations.** The backend health route does not check the database or model service. Add real readiness checks, migrations/startup validation, secrets management, shared session storage for multi-worker deployment, and deployment smoke tests before production.
7. **Complete team acceptance.** A second-machine clean clone must receive the real hosted model-service URL/key and matching PostgreSQL dump/manifest, restore the index, and pass the documented acceptance steps. Those external team artifacts are not stored in this repository.

**Project status:** retrieval and index infrastructure are implemented and tested; several API and PDF-review components are implemented; the complete bilingual scholarship chat product is **not yet end-to-end operational or production-ready**.


### CSSS extraction and verdict evaluation (12 synthetic family profiles)

The following runs compare local Ollama extraction using the CSSS rule-evaluation fixture. The 3B results are three prompt variants from the same evaluation set; Runs 4 and 5 are separate `qwen2.5:7b` runs. These are **small synthetic-fixture results**, not a representative benchmark of real applicants or a guarantee of eligibility accuracy.

| Run | Model | Prompt | Exact extraction | Recall | Precision | Verdict accuracy | Runtime | Runner |
|---|---|---|---:|---:|---:|---:|---:|---|
| 1 | `qwen2.5:3b` | v1 (long output) | 4/6 | 67% | 80% | 11/12 (91.7%) | 93–106 s | B |
| 2 | `qwen2.5:3b` | v2 (short output) | 4/6 | 67% | 80% | 11/12 (91.7%) | 67 s | B |
| 3 | `qwen2.5:3b` | v3 (additional hint) | 4/6 | 67% | 80% | 11/12 (91.7%) | 74 s | B |
| 4 | `qwen2.5:7b` | v3 | 5/6 | 83.3% | 83.3% | 12/12 (100%) | 380.9 s | A |
| 5 | `qwen2.5:7b` | v3 | 5/6 | 83.3% | 83.3% | 12/12 (100%) | 63.2 s | A |

**7B extraction details:** all six expected CSSS fields were found; five matched the gold values exactly. No fields were dropped. Extracted conditions included the 80th-percentile requirement, UG/PG study level, regular (not correspondence/distance) study mode, recognized institution, no other scholarship, and annual family income not exceeding ₹4,50,000. The reported evidence references were `csss_college_university_guidelines:p1:c5` and `csss_college_university_guidelines:p2:c1`.

**Interpretation:** in these runs, the 7B model improved exact extraction and verdict accuracy over the tested 3B prompt variants, while runtime depended on the host machine (380.9 seconds in Run 4 and 63.2 seconds in Run 5 versus 67–106 seconds for 3B). The 3B prompt changes did not improve the reported metrics. This is an observed result for this fixture only; it does not establish statistical significance or production performance. Deterministic rule evaluation remains separate from LLM extraction, and official-source review is still required before real eligibility decisions.

**7B pipeline summary:** In the CSSS RAG + deterministic rule-engine benchmark with `qwen2.5:7b` against the Gold fixture (`data/gold/csss.json`), all 6 extracted rules matched exact guideline chunk citations (`0` dropped quotes) and achieved **100% deterministic verdict accuracy (`12/12` profiles)**; in the live app, uploaded PDFs also pass through security scanning, bounded text extraction, and exact quote/page verification.


## Daily startup and shutdown

After the first-time setup, start the services in this order:

1. Start Docker Desktop.
2. From the repository root, start PostgreSQL:
   ```bash
   docker compose --env-file .env -f infra/docker-compose.yml up -d db
   ```
   If you use a locally hosted model service instead of the team's shared service, start it separately with `docker compose -f model-service/compose.yml up -d --build`.
3. **Terminal 1 — Backend:** activate the backend virtual environment, then run:
   ```bash
   cd backend
   # Windows PowerShell: .\\.venv\\Scripts\\Activate.ps1
   # Linux/macOS: source .venv/bin/activate
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --env-file ../.env
   ```
4. **Terminal 2 — Frontend:** open a second terminal at the repository root and run:
   ```bash
   cd frontend
   npm run dev
   ```
5. Open **http://localhost:5173** in Chrome or Edge.

To stop the database container while preserving its named volume:
```bash
docker compose -f infra/docker-compose.yml down
```

To remove the database volume as well (this permanently deletes local database data):
```bash
docker compose -f infra/docker-compose.yml down -v
```

## Troubleshooting

- **Python or virtual environment issues:** confirm Python 3.11 is on PATH, then recreate and activate the backend virtual environment.
- **OCR issues:** verify Tesseract is installed with both `eng` and `hin` language packs; compare extracted text against the original PDF.
- **Database connection issues:** check that Docker Desktop is running, port `5432` is available, and the `schemy-db` container is healthy.
- **Model-service errors:** confirm `EMBEDDER_URL`, `MODEL_SERVICE_API_KEY`, and the service's `/health` response.
- **Frontend/API connection issues:** confirm the backend is available at `http://127.0.0.1:8000` and the frontend at `http://localhost:5173`.

## Operational notes

- The shared index must be built and restored with the exact embedding model ID, revision and dimension in `configs/models.json`. Do not mix snapshots created with different model revisions.
- `FAKE_MODELS=1` is for offline contract tests only; never use fake embeddings for retrieval or published evaluation results.
- Keep model-service credentials, OAuth secrets, source PDFs and database dumps out of Git. Share team-only artifacts through an approved private channel.

## Eligibility safety

- Only current, reviewed official rules should produce a definitive eligibility verdict; incomplete or unverified rules must return uncertainty.
- The deterministic rule engine—not the language model—must make eligibility decisions.
- OCR text and retrieved document content require source verification. Always check cited pages and confirm final requirements on the official scholarship portal.
