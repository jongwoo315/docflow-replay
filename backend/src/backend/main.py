from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .service import ReplayStore


class ReplayRequest(BaseModel):
    note: str | None = None


store = ReplayStore.seed()


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield


app = FastAPI(
    title="DocFlow Replay API",
    version="0.1.0",
    summary="Control plane for replaying failed RAG ingestion jobs.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}


@app.get("/api/summary")
async def get_summary() -> dict:
    return store.summary()


@app.get("/api/runs")
async def list_runs() -> dict:
    return {"runs": store.list_runs()}


@app.get("/api/sources")
async def list_sources() -> dict:
    return {"sources": store.list_sources()}


@app.get("/api/sources/{source_id}/config-diff")
async def config_diff(source_id: str) -> dict:
    try:
        return store.compare_configs(source_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="source not found") from exc


@app.get("/api/runs/{run_id}/publish-gate")
async def publish_gate(run_id: str) -> dict:
    try:
        return store.publish_gate(run_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="run not found") from exc


@app.post("/api/runs/{run_id}/replay")
async def replay_run(run_id: str, _: ReplayRequest | None = None) -> dict:
    try:
        return store.replay_run(run_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="run not found") from exc


def main() -> None:
    import uvicorn

    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=False)
