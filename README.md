# DocFlow Replay

DocFlow Replay is a FastAPI + React control plane for document-ingestion pipelines that need safer RAG reindexing.

It focuses on three operator jobs that map directly to the data-service AI role:

• replay failed parse/chunk/embed/index runs from a dead-letter queue
• compare per-source parser and chunking profiles against the last known-good publish config
• gate reindex publishes with trace coverage, retrieval eval pass rate, chunk-yield drift, and grounding alerts

## Why this matters

Generic RAG demos stop at chat. Production teams still need ingestion/indexing operations:

• heterogeneous document parsers and chunking rules per source
• observable replay flows when a pipeline stage fails
• publish decisions tied to eval + observability, not guesswork

This project makes those signals visible as a portfolio artifact.

## Stack

• `backend/` — FastAPI, Pydantic, in-memory seeded pipeline state, replay + gate endpoints
• `frontend/` — React (Vite) operator dashboard for failed runs, config diffs, and publish gates

## Retrieval / pipeline signals shown

• ingestion and indexing workflow shape: parse → chunk → embed → index → publish
• source-specific chunking config comparison for heterogeneous corpora
• eval / grounding guardrails before reindex publish
• FastAPI-based orchestration for replay actions

## Run locally

1. Start the backend
   • `cd backend`
   • `uv run uvicorn backend.main:app --reload`

2. Start the frontend
   • `cd frontend`
   • `npm install`
   • `npm run dev`

3. Open `http://127.0.0.1:5173`

## Verify

• Backend tests: `cd backend && uv run pytest`
• Frontend build: `cd frontend && npm run build`

## Notes

• Current data is seeded in memory so the replay workflow is easy to inspect in one session.
• The shape is intentionally ready to swap to real queue / trace / eval backends later.
