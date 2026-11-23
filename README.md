# SchemeGuide

A bilingual (English/Hindi) scholarship eligibility assistant for students, parents and community helpers. SchemeGuide retrieves evidence from official scheme PDFs, evaluates eligibility using **verified deterministic rules**, and uses an LLM only to extract/explain information. Every factual claim should be traceable to a source page.

## Architecture

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, react-i18next.
- **Backend:** Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, pytest.
- **Database:** PostgreSQL 16 + pgvector (Docker).
- **Local LLM:** Ollama behind an `LLMClient` interface.
- **Retrieval (planned):** BM25 + vector search + Reciprocal Rank Fusion (RRF), followed by reranking.
- **Evaluation (planned):** retrieval, extraction, verdict, refusal, injection, latency and cost metrics.

## 1. Prerequisites

Install the following before setting up the project:

| Tool | Recommended version | Download |
|---|---|---|
| Git | Latest | https://git-scm.com/downloads |
| Python | 3.11.x | https://www.python.org/downloads/ |
| Node.js | 22 LTS or newer | https://nodejs.org/en/download/ |
| Docker Desktop | Latest, with WSL 2 on Windows | https://docs.docker.com/desktop/setup/install/windows-install/ |
| Ollama | Latest | https://ollama.com/download |
| Visual Studio Code | Latest | https://code.visualstudio.com/ |

During Python installation on Windows, enable **Add Python to PATH**. After installing Docker Desktop, start it and wait until the Docker engine is running. Ollama should also be installed and running.

### Verify installations (Windows PowerShell)

Open PowerShell and run:

```powershell
git --version
py -3.11 --version
node --version
npm --version
docker --version
docker compose version
ollama --version
```

If a command is not recognized, finish installing that tool and reopen the terminal. Python should report version 3.11.x; Node should report 22 or newer.

## 2. Clone the repository and open it

Run these commands in PowerShell:

```powershell
git clone https://github.com/Sheetal-cell/SchemeGuide.git
cd SchemeGuide
code .
```

If `code .` is not recognized, open VS Code manually and select **File → Open Folder**, then choose the cloned `SchemeGuide` folder.

## 3. Create the environment file

Run this from the project root (the folder containing `.env.example`):

```powershell
Copy-Item .env.example .env
```

The `.env` file contains local configuration such as the database URL and Ollama model. Keep secrets and local environment values out of Git; do not commit `.env`.

## 4. Download and start the local LLM

In PowerShell:

```powershell
ollama pull qwen2.5:7b
ollama list
```

The first command downloads the model; it may take time and requires an internet connection and sufficient disk space/RAM. If your computer has limited memory, use the smaller model:

```powershell
ollama pull qwen2.5:3b
```

If you choose the 3B model, open the project's `.env` file and set:

```env
OLLAMA_MODEL=qwen2.5:3b
```

Ollama normally serves its local API at `http://localhost:11434`. Keep it local; do not expose it publicly. If Ollama is not already running, start the Ollama application before using the backend.

## 5. Start PostgreSQL + pgvector

Open a terminal at the **project root** and run:

```powershell
docker compose -f infra/docker-compose.yml up -d
docker ps
```

The compose file starts the PostgreSQL 16 + pgvector database container. The development database configuration is:

- Host: `localhost`
- Port: `5432`
- Database: `schemeguide`
- Username: `schemeguide`
- Password: `schemeguide_dev`

These are local development credentials only. Do not reuse them in production. To view database logs:

```powershell
docker compose -f infra/docker-compose.yml logs -f
```

## 6. Set up and run the backend

Open a **new PowerShell terminal** in VS Code. From the project root:

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If PowerShell blocks virtual-environment activation, run this for the current terminal session and activate again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

Start the FastAPI development server (keep this terminal open):

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend endpoints:

- API base: http://127.0.0.1:8000
- Interactive Swagger documentation: http://127.0.0.1:8000/docs
- ReDoc documentation: http://127.0.0.1:8000/redoc
- Health check: http://127.0.0.1:8000/health

## 7. Set up and run the frontend

Open **another new terminal** in VS Code. Make sure you are at the project root (not inside `backend`), then run:

```powershell
cd frontend
npm install
npm run dev
```

Keep this terminal open. Vite will print the local development URL, normally:

http://localhost:5173

Open that URL in your browser. The frontend development server is configured to proxy API requests to the backend.

## 8. Run checks

Run backend tests from a terminal with the backend virtual environment activated:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest -v
```

Run the frontend production build from the project root:

```powershell
cd frontend
npm run build
```

You can also check that Docker is running with `docker ps` and that the model is available with `ollama list`.

## 9. Daily startup workflow

After the initial installation, you do **not** need to reinstall Python packages or run `npm install` every time. For normal development:

1. Start Docker Desktop.
2. Start Ollama (open the Ollama application).
3. Open the project in VS Code.
4. In a terminal at the project root, start the database: `docker compose -f infra/docker-compose.yml up -d`.
5. In a backend terminal: `cd backend`, activate `.venv`, then run `uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`.
6. In a separate frontend terminal: `cd frontend`, then run `npm run dev`.
7. Open http://localhost:5173.

To stop the database when you are finished:

```powershell
docker compose -f infra/docker-compose.yml down
```

This stops the container but preserves its named volume/data. To remove the database volume as well (this permanently deletes local database data):

```powershell
docker compose -f infra/docker-compose.yml down -v
```

## Troubleshooting

- **`py -3.11` is not recognized:** Install Python 3.11 and enable the Python launcher/PATH options, then reopen PowerShell.
- **Virtual environment activation is blocked:** Use the process-scoped execution-policy command in Step 6; it affects only the current PowerShell process.
- **Port 8000 or 5173 is already in use:** Stop the other process using that port, or configure the development server to use another port.
- **Docker commands fail:** Start Docker Desktop and wait for the engine to finish starting; then retry `docker ps`.
- **Database connection fails:** Check `docker ps` and `docker compose -f infra/docker-compose.yml logs`; confirm the container is healthy and port 5432 is free.
- **Ollama/model connection fails:** Start Ollama and confirm the model appears in `ollama list`; check `OLLAMA_MODEL` in `.env`.
- **Frontend cannot reach the API:** Confirm the backend is running at `http://127.0.0.1:8000` and inspect the backend terminal for errors.
- **Dependency installation fails:** Confirm the Python/Node versions above, activate the backend virtual environment before installing Python requirements, and run `npm install` from the `frontend` directory.

## Important product constraints

1. Only verified rules may produce a definitive eligibility verdict. Unverified/outdated rules result in `UNCERTAIN`.
2. The deterministic Python rule engine decides eligibility; the LLM cannot override it.
3. Answers cite official document pages and include a confirm-on-official-site disclaimer.
4. Refuse when evidence is insufficient, retrieval confidence is below a calibrated threshold, or input is suspicious.
5. No accounts, application submission, or persistent storage of personal profile data. Do not log profile values.
6. Keep official PDFs and source URLs traceable; OCR is a last resort for scanned PDFs.

## Scaffold status

This repository currently contains the **initial project scaffold**: health endpoint, configuration, model interface, minimal rule-engine example, Docker database, frontend shell, tests and CI. PDF ingestion, hybrid retrieval, verified scheme data, complete API endpoints, streaming chat and full evaluation still need to be implemented. The setup instructions above get the development environment running; they do not mean all product features are complete.

## 10. Extract text from downloaded scheme PDFs

After downloading PDFs into `data/raw/`, run this from the repository root with the backend virtual environment active:

```powershell
python scripts/extract_scheme_pdfs.py
```

The ingestion pipeline uses PyMuPDF and writes:

- `data/processed/chunks.jsonl`: page-aware text chunks with source ID, scheme, authority, source URLs, review status, PDF SHA-256, and 1-based page number.
- `data/processed/ingestion_report.json`: document/page counts, missing files, extraction errors, and pages with no extractable text.

To change chunk size and overlap:

```powershell
python scripts/extract_scheme_pdfs.py --chunk-size 1200 --overlap 180
```

Scanned pages with no extracted text are flagged for OCR/manual review; OCR is not silently applied. Extracted text is retrieval evidence only and must not be treated as a verified eligibility ruleset. The raw PDFs and generated processed data are local artifacts and should not be committed unless explicitly approved for distribution.

Run the ingestion unit tests from the backend directory:

```powershell
pytest -v tests/test_document_ingestion.py
```
