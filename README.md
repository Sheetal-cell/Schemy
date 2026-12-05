# Schemy

> **Judge overview**

Schemy is a bilingual (English/Hindi) scholarship-assistance platform that combines official-document retrieval with a deterministic rule engine, so students and families can explore scholarship requirements and review evidence-backed eligibility outcomes. Language models assist with extraction and explanation; they do not make the final eligibility decision.

**Demo video:** [Watch the Schemy demo](https://drive.google.com/file/d/1homexqrJwiR-6dGCRvePu7megP6O_WQ2/view?usp=sharing)

### Product screenshots

| Landing Page | Scheme Explorer | Eligibility Results |
|---|---|---|
| ![Schemy Landing Page](landing-page.png) | ![Schemy Scheme Explorer](scheme-explorer.png) | ![Schemy Eligibility Results](eligibility-results.png) |

### Evaluation snapshot

The current CSSS evaluation uses 12 synthetic family profiles (one run per profile), not a representative applicant dataset. Results below are preliminary.

| Model / run | Exact extraction | Recall | Precision | Verdict accuracy | Runtime |
|---|---:|---:|---:|---:|---:|
| Qwen 3B (Runs 1–3; Machine B) | 4/6 | 67% | 80% | 11/12 (91.7%) | 67–106 s |
| Qwen 7B (Run 4; Machine A, cold start) | 5/6 | 83.3% | 83.3% | 12/12 (100%) | 380.9 s |
| Qwen 7B (Run 5; Machine A) | 5/6 | 83.3% | 83.3% | 12/12 (100%) | 63.2 s |

**Runtime note:** Runs 4 and 5 both ran on Machine A; Run 4 was a cold start. The 3B runs were performed on Machine B, while the 7B runs were performed on Machine A. Hardware and runtime conditions differ, so **3B and 7B speeds are not directly comparable**. These small-fixture results do not establish production accuracy or statistical significance. No p50/p95 latency distribution or measured real-world cost baseline is available yet.

### What works today

- Hybrid evidence retrieval combines BM25, multilingual pgvector search, reciprocal-rank fusion and cross-encoder reranking, with source/page provenance.
- Citation lookup and uploaded-PDF quote/page verification are implemented.
- A confidence/refusal gate is implemented to avoid presenting low-confidence retrieval as a grounded answer.
- A deterministic eligibility API and CSSS rule fixture are implemented; the rule engine, not the LLM, determines verdicts.
- Uploaded-PDF review includes authentication, bounded extraction and PDF security checks.

### Scaffolded or still incomplete

- The frontend chat experience is not end-to-end connected: the UI calls a chat-stream route that is not registered in FastAPI.
- Trace dashboard UI exists, but the trace-report API is not registered.
- The evaluation page is a placeholder. The test set is small and synthetic; a reviewed, representative gold set and a real baseline are still needed.
- The cost-ablation tool exists, but no genuine run dataset and pricing inputs have been supplied for an empirical cost comparison.
- No p50/p95 latency measurements are available. Runtime observations from different machines must not be compared as model-speed benchmarks.
- Only the CSSS deterministic rule file is currently present; other listed schemes do not yet have active rule sets. Official-source review remains necessary before real eligibility decisions.

---

**Schemy** is a bilingual (English/Hindi) scholarship-assistance project for students, parents and community helpers. Its architecture separates official-document retrieval from deterministic eligibility-rule evaluation and reserves LLMs for extraction or explanation. The currently exposed API capabilities, integration gaps and source-review constraints are documented below. Any real eligibility decision must be based on current, human-reviewed official rules and traceable source pages.


## Architecture and technology


| Layer | Technology | Current implementation |
|---|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, react-i18next | Landing, scheme/document browser, scheme detail, PDF review, chat UI, trace UI and evaluation placeholder |
| Backend API | Python 3.11, FastAPI, Pydantic v2 | Health, Google OAuth, session PDF review, document catalogue, citations, hybrid retrieval and deterministic eligibility endpoints |
| Database | PostgreSQL 16 + pgvector | Chunk index, vector search and revision-scoped embedding cache |
| Embeddings | `intfloat/multilingual-e5-small`, 384 dimensions | Shared authenticated model service; immutable revision in `configs/models.json` |
| Reranker | `BAAI/bge-reranker-v2-m3` | Shared CPU model service, called after RRF; immutable revision in `configs/models.json` |
| Lexical retrieval | BM25 + RRF | Combined with pgvector semantic candidates |
| PDF extraction | PyMuPDF | Page-aware and structure-aware chunking |
| OCR | Tesseract + pytesseract + Pillow | Optional English/Hindi OCR for pages without embedded text |
| LLM client | Ollama / Gemini adapters and capped-call utilities | Configured client/orchestration components exist; the chat API is not yet wired into FastAPI |
| Evaluation | pytest, offline gates and evaluation scripts | Contract/unit tests and synthetic gates; production-quality gold-set and measured cost results remain pending |

The implemented retrieval pipeline is **BM25 + multilingual pgvector + Reciprocal Rank Fusion (RRF) + BGE cross-encoder reranking**. It returns ranked evidence chunks with source/page provenance. Retrieval does not decide scholarship eligibility. The separate Python rule engine evaluates only the scheme rules loaded from `data/gold/`; it must never delegate eligibility decisions to an LLM.

### Current API surface and integration boundaries

The FastAPI application registers these route groups under `/api/v1`:

| Route | Purpose |
|---|---|
| `GET /health` | Basic process/configuration response; **not** a database or model readiness probe |
| `/auth/*` | Google OAuth login, callback, session and sign-out |
| `/pdf-sessions/*` | Authenticated, temporary uploaded-PDF draft and citation-verification workflow |
| `GET /documents`, `GET /documents/{source_id}`, `GET /documents/{source_id}/pdf` | Source-document catalogue and local PDF serving when the file is present |
| `GET /citations/{chunk_id}` | Resolve a stored evidence chunk into citation metadata |
| `POST /retrieval/search` | BM25 + pgvector + RRF + cross-encoder evidence retrieval |
| `GET /schemes`, `GET /schemes/{scheme_id}`, `POST /eligibility/evaluate` | Scheme catalogue and deterministic rule evaluation |

**Not yet connected end to end:** the frontend chat hook calls `POST /api/v1/chat/stream`, but no chat router is registered in `backend/app/main.py`. The trace dashboard expects `GET /api/v1/traces/report`, but no trace router is registered. The evaluation page explicitly displays a pending/no-endpoint state. The chat orchestrator, trace services and UI components in the repository should therefore be treated as implementation components, not as proof that these user journeys currently work through the running API.

The backend `/health` response currently reports `db: "not_checked"` and `models_loaded: false`; a successful health response alone does not prove database connectivity, a populated index, or loaded real models. Check the shared model service's own `/health` endpoint and run a real retrieval request when validating the integrated stack.

### Eligibility source-review warning

The current `data/gold/csss.json` file sets `verified: true`, while its matching entry in `data/sources.json` is still marked `review_required`. The source manifest explicitly says no document is automatically approved for definitive decisions and requires current-year/amendment review. Treat this mismatch as a release blocker: reconcile the rule's verification state with a human-reviewed, current official source and academic-year applicability before using the CSSS endpoint for real eligibility decisions. Only one scheme rule file (`csss.json`) is currently present under `data/gold/`; the other listed schemes do not yet have active deterministic rule files.

## 1. Prerequisites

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


## 11. Daily startup and shutdown

After initial installation, dependencies normally do not need to be reinstalled every day.

1. Start Docker / Docker Desktop.
2. *(Linux only, if host PostgreSQL is active)*: `sudo systemctl stop postgresql`
3. From the project root, start the database (and local model-service if not using a shared URL):
   - `docker compose --env-file .env -f infra/docker-compose.yml up -d db`
   - *(Optional local models)*: `docker compose -f model-service/compose.yml up -d --build`
4. Terminal 1 (Backend): `cd backend`, activate `.venv` (`source .venv/bin/activate` on Linux/macOS or `.\.venv\Scripts\Activate.ps1` on Windows), and run:
   `uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --env-file ../.env`
5. Terminal 2 (Frontend): `cd frontend && npm run dev`
6. Open **`http://localhost:5173`** in Chrome or Edge.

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

- **F7 — Document and citation APIs:** document listing/detail/PDF endpoints and chunk citation lookup with source metadata and reference status.
- **Retrieval resilience (4 December 2026):** reranker failures preserve the fused BM25 + pgvector + RRF results; the API reports whether reranking actually completed. CPU inference thread controls are configurable through environment variables.
- **Frontend request timeout (4 December 2026):** shared API-client default timeout increased from 30 to 180 seconds to accommodate slower local/shared inference requests. This is a client wait limit, not a performance improvement or guarantee that an operation will finish.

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
3. **Wire the chat API.** The frontend calls `/api/v1/chat/stream`, but FastAPI does not register this endpoint. The `ChatOrchestrator` currently defaults to fake retrieval, fake slot questions, a fake rule engine and fake citations unless real dependencies are injected. Do not treat the chat UI/orchestrator as a functioning grounded assistant yet.
4. **Wire trace reporting.** The frontend expects `/api/v1/traces/report`; no trace router is included in the FastAPI application.
5. **Complete evaluation UX and empirical evaluation.** The frontend evaluation page is a placeholder. A reviewed retrieval gold set, measured extraction/verdict/refusal metrics, latency distributions and genuine cost-ablation runs are not yet available. `docs/RESULTS.md` correctly records that no baseline has been measured.
6. **Improve readiness and deployment operations.** The backend health route does not check the database or model service. Add real readiness checks, migrations/startup validation, secrets management, shared session storage for multi-worker deployment, and deployment smoke tests before production.
7. **Complete team acceptance.** A second-machine clean clone must receive the real hosted model-service URL/key and matching PostgreSQL dump/manifest, restore the index, and pass the documented acceptance steps. Those external team artifacts are not stored in this repository.

**Project status:** retrieval and index infrastructure are implemented and tested; several API and PDF-review components are implemented; the complete bilingual scholarship chat product is **not yet end-to-end operational or production-ready**.

---

## Track A: one index builder, verified PostgreSQL snapshots

Track A is the canonical team workflow for the retrieval index. One designated builder machine extracts the PDFs, creates the 384-dimensional passage embeddings with the exact pinned model revision, writes the chunks and vectors into PostgreSQL/pgvector, and exports a portable PostgreSQL custom-format dump. Teammates restore that dump instead of rebuilding embeddings.

## Non-negotiable compatibility

The canonical model manifest is `configs/models.json`. The index builder refuses a model-service health response that differs from it, refuses `FAKE_MODELS=1`, and stores the embedding model ID and revision with every row. Export and import scripts validate model metadata, fake-vector status, row count and SHA-256. A dump built with another model revision must not be used with this checkout.

The embedding model is `intfloat/multilingual-e5-small`, revision `614241f622f53c4eeff9890bdc4f31cfecc418b3`, dimension 384. The reranker is `BAAI/bge-reranker-v2-m3`, revision `953dc6f6f85a1b2dbfca4c34a2796e7dde08d41e`.

## Team setup: one hosted model service, one shared index

The model service is a **central service**, not a container each teammate starts. It is deployed once by the designated service owner with the exact model revisions above. The team uses its HTTPS URL. Docker Compose on teammate laptops starts only PostgreSQL and the backend.

### Service owner: deploy once

1. On the designated host, clone this branch, copy `model-service/.env.example` to `model-service/.env`, set a strong `MODEL_SERVICE_API_KEY`, and keep `FAKE_MODELS=0`. The standalone `model-service/compose.yml` builds the real-model image and mounts a named persistent volume at `/models/cache`.
2. The service owner must use the exact revisions in `configs/models.json`. Do not change the model IDs, revisions, embedding dimension, prefixes or normalization without rebuilding and redistributing the index.
2. Start the service from the repository root with `docker compose -f model-service/compose.yml up -d --build`. The first build downloads the pinned CPU dependencies and model weights; allow time and disk for both. Verify container readiness with `docker compose -f model-service/compose.yml ps` and `docker compose -f model-service/compose.yml logs -f`.
3. Verify `GET /health` reports `ready: true`, `models_loaded: true`, `fake_models: false`, and the exact IDs/revisions in this file. Verify authenticated `POST /embed` and `POST /rerank` before sharing the endpoint.
4. Put the service URL and API key into the team's approved secret manager. Never commit the API key or paste it into chat. The service must be reachable by every teammate and must not be exposed without authentication.

### Designated index builder: create the snapshot once

1. Use the latest `main` branch and install the backend dependencies in Python 3.11.
2. Copy `.env.example` to `.env`. Set `EMBEDDER_URL` to the hosted HTTPS model-service URL and set `MODEL_SERVICE_API_KEY` to the service owner's secret.
3. Start only PostgreSQL:
   ```powershell
   docker compose --env-file .env -f infra/docker-compose.yml up -d db
   ```
4. Place the reviewed source PDFs in `data/raw/`, then extract and review the generated chunks:
   ```powershell
   python scripts/extract_scheme_pdfs.py --ocr
   ```
5. Build and export the index:
   ```powershell
   python scripts/build_index.py
   .\scripts\export_index.ps1
   ```
6. Distribute `data/index-export/schemy.dump` and `manifest.json` through an approved private team file channel. The dump contains source text; never commit it to Git.

### Every teammate: clone, configure, restore


```powershell
git clone https://github.com/Sheetal-cell/Schemy.git
cd Schemy
git switch main
git pull --ff-only origin main
Copy-Item .env.example .env
```

Set these two values in `.env`:
- `EMBEDDER_URL`: the shared HTTPS model-service URL
- `MODEL_SERVICE_API_KEY`: the shared service key

Then restore the provided dump:

```powershell
docker compose -f infra/docker-compose.yml up -d db
# Copy schemy.dump and manifest.json into data/index-export/
.\scripts\import_index.ps1 -DumpPath .\data\index-export\schemy.dump
docker compose --env-file .env -f infra/docker-compose.yml up -d backend
```

Teammates do **not** install PyTorch, download Hugging Face weights, run the embedding model, or rebuild the index. Their backend uses the same hosted service for query embeddings and reranking. The compose file deliberately requires `EMBEDDER_URL` to point at that shared service rather than silently falling back to a local model.

### Verify a teammate's clean-clone setup

Use this acceptance test on a second machine (or a fresh clone) after the service owner has deployed the real model service and the index builder has shared a real dump plus manifest. These two shared artifacts are prerequisites; the repository alone cannot supply a hosted endpoint, API key or populated index.

1. **Clone the exact team branch and configure secrets.** Follow the commands above. In `.env`, set `EMBEDDER_URL` to the reachable HTTPS service URL and `MODEL_SERVICE_API_KEY` to the key received through the team's secret channel. Do not commit `.env`.
2. **Check the shared service before starting the backend.** Open `https://<your-model-service-host>/health` (replace the host; do not type the angle-bracket text literally). Continue only if the response reports `ready: true`, `models_loaded: true`, and `fake_models: false`, with the exact embedding and reranker IDs/revisions listed in `configs/models.json`. Also verify authenticated `POST /embed` and `POST /rerank` using the service's API contract.
3. **Start PostgreSQL and restore the supplied snapshot.** Put both `schemy.dump` and its matching `manifest.json` in `data/index-export/`, then run:
   ```powershell
   docker compose -f infra/docker-compose.yml up -d db
   .\scripts\import_index.ps1 -DumpPath .\data\index-export\schemy.dump
   ```
   Import must finish successfully. The script validates the manifest, SHA-256, non-zero row count, model ID/revision and real (non-fake) embedding metadata. Do not start from an empty database and call that a successful restore.
4. **Start the backend and check its API.**
   ```powershell
   docker compose -f infra/docker-compose.yml up -d backend
   docker compose -f infra/docker-compose.yml ps
   Invoke-RestMethod http://localhost:8000/api/v1/health
   ```
   Confirm the backend container is running and the health endpoint responds. Open [http://localhost:8000/docs](http://localhost:8000/docs) to confirm the API documentation is reachable.
5. **Confirm teammates are not running models locally.** `infra/docker-compose.yml` should start only `db` and `backend`; the central model service is deployed separately by its owner. Teammate machines should not need PyTorch, Hugging Face model downloads, or a local embedding/reranking container.
6. **Run the offline checks.** From the repository root:
   ```powershell
   Push-Location backend
   pytest -q
   Pop-Location
   ```
   The model-service contract tests run in fake mode in CI; this is not a substitute for the real-service health and authenticated endpoint checks above.

**Pass criteria:** a clean clone can reach the real shared model service, restore the non-empty real-model snapshot with matching metadata, start the backend, and pass the offline tests without downloading or running embedding/reranking weights locally.

**Not yet a pass:** if the service URL/key or the dump/manifest has not been provisioned, the teammate setup is not end-to-end verified. The service owner must provide the hosted endpoint and secret; the designated builder must generate and distribute the snapshot. Do not mark the team handoff complete until a second machine completes all six checks.


### Cache, fake mode and reproducibility

- The service owner mounts persistent storage at `/models/cache`; model files are downloaded once and reused across service restarts. Teammate laptops do not need a model cache.
- `FAKE_MODELS=1` is for offline API-contract tests only. The index builder, export and import validation reject fake embeddings. Never use fake vectors for retrieval or evaluation results.
- `/health` reports both model IDs, immutable revisions, embedding dimension, and fake/real mode.
- Each evaluation record stores the Git SHA, model IDs/revisions, model-service reachability/config match, and whether fake models were used.
- Only publish evaluation metrics from the agreed builder/service environment. A teammate's local or fake-mode run is not the canonical benchmark.

## Hosted CPU inference and Hugging Face

A Hugging Face Space is **not an always-on free endpoint** for this requirement. Current Hugging Face documentation says creating a compute-backed Docker or Gradio Space requires PRO for personal accounts (or Team/Enterprise for organizations); free static Spaces cannot run this FastAPI container. CPU Basic is listed as 2 vCPU, 16 GB RAM and 50 GB non-persistent disk, and free hardware sleeps after inactivity. A persistent cache and always-on service therefore require an eligible paid host/plan or another provider. Do not advertise a free Hugging Face Space as the team's stable always-on host. See the [Spaces overview](https://huggingface.co/docs/hub/spaces-overview) and [free hardware sleep behavior](https://huggingface.co/docs/hub/spaces-gpus).

## Offline CI

GitHub Actions runs backend tests and model-service API-contract tests with `FAKE_MODELS=1`. These tests deliberately do not download transformer weights and do not validate semantic retrieval quality. Only the builder's real-model index build creates distributable vectors.


In a preliminary evaluation using 12 synthetic family cases (one run each), Qwen 3B achieved 67% extraction recall, 80% precision and 11/12 (91.7%) verdict accuracy; Qwen 7B achieved 83% extraction recall, 83% precision and 12/12 (100%) verdict accuracy. These results are preliminary and do not represent citation accuracy or validation across eight scholarship rulebooks.

## Screenshots


