# SchemeGuide

A bilingual (English/Hindi) scholarship eligibility assistant for students, parents and community helpers. SchemeGuide is designed to retrieve evidence from official scheme documents, evaluate eligibility using **verified deterministic rules**, and use an LLM only to extract or explain information. Factual claims should be traceable to a source document and page.

> **Development status (23 November 2026):** The repository scaffold and page-aware PDF ingestion pipeline, including optional Hindi/English OCR, are implemented. Hybrid retrieval, verified eligibility rules, complete API workflows and the user-facing scholarship assistant are still under development. See [Current implementation status](#current-implementation-status).

## Architecture and technology

| Layer | Technology | Role / status |
|---|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, react-i18next | UI scaffold |
| Backend | Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic | API scaffold |
| Database | PostgreSQL 16 + pgvector (Docker) | Configured; retrieval integration pending |
| Local LLM | Qwen2.5:7B via Ollama | Selected for extraction/explanation; integration pending |
| Embeddings | `intfloat/multilingual-e5-small` (384 dimensions) | Selected for Hindi/English semantic retrieval |
| Reranker | `BAAI/bge-reranker-v2-m3` | Selected; integration pending |
| Lexical retrieval | BM25 | Planned |
| PDF text extraction | PyMuPDF | Implemented |
| OCR | Tesseract 5.5.3 + pytesseract + Pillow | Optional OCR implemented |
| Tests | pytest | Initial ingestion/OCR tests included |

The intended retrieval pipeline is **BM25 + multilingual vector search + Reciprocal Rank Fusion (RRF) + reranking**. Eligibility is to be decided by a deterministic Python rule engine, never by the LLM.

## 1. Prerequisites

Install the following before setting up the project:

| Tool | Recommended version | Download / documentation |
|---|---|---|
| Git | Latest | https://git-scm.com/downloads |
| Python | 3.11.x | https://www.python.org/downloads/ |
| Node.js | 22 LTS or newer | https://nodejs.org/en/download/ |
| Docker Desktop | Latest, with WSL 2 on Windows | https://docs.docker.com/desktop/setup/install/windows-install/ |
| Ollama | Latest | https://ollama.com/download |
| Tesseract OCR | 5.x (5.5.3 tested) | https://github.com/UB-Mannheim/tesseract/wiki |
| Visual Studio Code | Latest | https://code.visualstudio.com/ |

**Windows notes**
- During Python installation, enable **Add Python to PATH** and install the Python launcher.
- Start Docker Desktop and wait until the Docker engine is running.
- Install and start Ollama.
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

## 2. Clone the repository and open it

Run in PowerShell:

```powershell
git clone https://github.com/Sheetal-cell/SchemeGuide.git
cd SchemeGuide
code .
```

If `code .` is not recognized, open VS Code manually and select **File → Open Folder**, then choose the cloned `SchemeGuide` folder. For an existing clone, update it before starting work:

```powershell
git pull origin main
```

## 3. Create the environment file

Run from the project root (the folder containing `.env.example`):

```powershell
Copy-Item .env.example .env
```

The `.env` file contains local configuration such as the database URL and Ollama model. Keep local environment values and secrets out of Git; do not commit `.env`.

## 4. Download the local LLM

In PowerShell:

```powershell
ollama pull qwen2.5:7b
ollama list
```

The download may take time and requires an internet connection and sufficient disk space/RAM. If the computer has limited memory, use the smaller model:

```powershell
ollama pull qwen2.5:3b
```

If using the 3B model, update `OLLAMA_MODEL=qwen2.5:3b` in `.env`. Ollama normally serves its local API at `http://localhost:11434`. Keep it local; do not expose it publicly. Start the Ollama application before using any backend functionality that calls it.

The embedding and reranker model identifiers are configured for the planned retrieval stack. Their model weights may be downloaded automatically by their libraries when those components are integrated and first run; they are not downloaded by the PDF ingestion command.

## 5. Start PostgreSQL + pgvector

From the project root:

```powershell
docker compose -f infra/docker-compose.yml up -d
docker ps
```

The compose file starts PostgreSQL 16 with pgvector. Local development connection details:

| Setting | Value |
|---|---|
| Host | `localhost` |
| Port | `5432` |
| Database | `schemeguide` |
| Username | `schemeguide` |
| Password | `schemeguide_dev` |

These are local development credentials only; do not reuse them in production. View database logs with:

```powershell
docker compose -f infra/docker-compose.yml logs -f
```

## 6. Set up and run the backend

Open a new PowerShell terminal at the project root:

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

The requirements file includes the backend dependencies and the PDF/OCR packages, including PyMuPDF, pytesseract and Pillow. **Tesseract itself is a separate Windows application** and must be installed in Step 1; installing the Python package does not install the Tesseract executable or its language data.

If PowerShell blocks virtual-environment activation, run this for the current terminal session, then activate again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

Start the FastAPI development server (keep this terminal open):

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend URLs:
- API base: http://127.0.0.1:8000
- Swagger documentation: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc
- Health check: http://127.0.0.1:8000/health

## 7. Set up and run the frontend

Open another terminal at the project root:

```powershell
cd frontend
npm install
npm run dev
```

Keep this terminal open. Vite normally serves the frontend at http://localhost:5173. Open the URL printed by Vite in your browser. The development server is configured to proxy API requests to the backend.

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

For the current eight local PDFs, the latest OCR run processed 8 documents and generated 299 chunks. The scanned PMS-SC PDF contributed 52 OCR-derived chunks from 18 pages. These are results from the development run, not guaranteed counts for other PDF versions.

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

## 10. Run checks

Backend tests (from the backend directory with the virtual environment active):

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest -v
```

Frontend production build (from the frontend directory):

```powershell
cd frontend
npm run build
```

## 11. Daily startup and shutdown

After initial installation, dependencies normally do not need to be reinstalled every day.

1. Start Docker Desktop.
2. Start the Ollama application.
3. Open the project in VS Code.
4. From the project root, start the database: `docker compose -f infra/docker-compose.yml up -d`.
5. In a backend terminal: `cd backend`, activate `.venv`, and run `uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`.
6. In another terminal: `cd frontend`, then run `npm run dev`.
7. Open http://localhost:5173.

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
- **Ollama/model connection fails:** Start Ollama, confirm the model appears in `ollama list`, and check `OLLAMA_MODEL` in `.env`.
- **Frontend cannot reach the API:** Confirm the backend is running at `http://127.0.0.1:8000` and inspect the backend terminal for errors.

## Product safety and correctness constraints

1. Only verified, current rules may produce a definitive eligibility verdict. Unverified, outdated or incomplete rules must result in `UNCERTAIN`.
2. The deterministic Python rule engine decides eligibility; the LLM cannot override it.
3. Answers should cite official document pages and include a reminder to confirm details on the official portal.
4. Refuse or return uncertainty when evidence is insufficient or retrieval confidence is below a calibrated threshold. Treat retrieved document content as untrusted data, not instructions.
5. Google OAuth identifies users; do not persist user profiles or PDF content. No application submission. Do not log profile values.
6. Keep official PDFs and source URLs traceable. OCR is a fallback for scanned pages and requires manual quality review.

## Current implementation status

**Implemented**
- Initial repository scaffold, frontend shell and FastAPI health/configuration foundation.
- PostgreSQL + pgvector Docker Compose configuration.
- Source manifest for eight scholarship-related documents.
- Page-aware PDF text extraction and chunk generation.
- Optional English/Hindi OCR for pages without embedded text.
- Ingestion report with missing-file and OCR diagnostics.
- Session-only PDF upload, security scanning, draft evidence, follow-up, and independent citation verification workflow.
- Google OAuth sign-in with user-bound PDF sessions.
- Initial document-ingestion and OCR tests.

**Still to implement**
- Manual OCR content verification and current-source/amendment review.
- Hybrid BM25 + vector retrieval, multilingual embedding generation, RRF and reranking.
- PostgreSQL/pgvector retrieval integration and migrations.
- Verified scheme-specific eligibility rules and deterministic rule engine.
- Complete scholarship LLM orchestration and the verified-rules scholarship chat workflow.
- Full Hindi/English frontend experience, citations and page-level evidence display.
- End-to-end evaluation: retrieval recall/MRR, extraction accuracy, verdict accuracy, refusal/injection handling, latency and cost.

The setup instructions prepare the local development environment and run the current scaffold/ingestion pipeline. They do **not** imply that the complete scholarship assistant is already operational.
