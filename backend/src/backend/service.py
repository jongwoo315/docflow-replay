from __future__ import annotations

from dataclasses import dataclass
from math import floor

from .data import load_seed_data


@dataclass
class ReplayStore:
    data: dict

    @classmethod
    def seed(cls) -> "ReplayStore":
        return cls(data=load_seed_data())

    @property
    def runs(self) -> list[dict]:
        return self.data["runs"]

    @property
    def sources(self) -> list[dict]:
        return self.data["sources"]

    def list_runs(self) -> list[dict]:
        status_order = {"failed": 0, "blocked": 1, "healthy": 2, "replayed": 3}
        return sorted(self.runs, key=lambda run: (status_order.get(run["status"], 99), -run["queue_lag_minutes"]))

    def get_run(self, run_id: str) -> dict:
        for run in self.runs:
            if run["id"] == run_id:
                return run
        raise KeyError(run_id)

    def list_sources(self) -> list[dict]:
        return self.sources

    def compare_configs(self, source_id: str) -> dict:
        run = next((item for item in self.runs if item["source_id"] == source_id), None)
        if run is None:
            raise KeyError(source_id)
        previous = run["last_successful_config"]
        current = run["current_config"]
        deltas = []
        for key in ["strategy", "size", "overlap"]:
            if previous.get(key) != current.get(key):
                deltas.append(
                    {
                        "field": key,
                        "before": previous.get(key),
                        "after": current.get(key),
                    }
                )
        return {
            "source_id": source_id,
            "run_id": run["id"],
            "sample_doc": run["sample_doc"],
            "previous": previous,
            "current": current,
            "deltas": deltas,
        }

    def publish_gate(self, run_id: str) -> dict:
        run = self.get_run(run_id)
        coverage_score = floor(run["trace_coverage"] * 100)
        eval_score = floor(run["eval_pass_rate"] * 100)
        chunk_ratio = min(run["chunks"] / run["expected_chunks"], 1.0)
        chunk_score = floor(chunk_ratio * 100)
        alert_penalty = min(run["grounding_alerts"] * 6, 24)
        score = round((coverage_score * 0.35) + (eval_score * 0.4) + (chunk_score * 0.25) - alert_penalty, 1)
        blocked_reasons = []
        if run["trace_coverage"] < 0.8:
            blocked_reasons.append("trace coverage below 0.80")
        if run["eval_pass_rate"] < 0.85:
            blocked_reasons.append("retrieval eval pass rate below 0.85")
        if run["grounding_alerts"] > 2:
            blocked_reasons.append("too many grounding alerts for safe publish")
        if run["chunks"] < run["expected_chunks"] * 0.9:
            blocked_reasons.append("chunk yield deviates more than 10% from baseline")

        return {
            "run_id": run_id,
            "score": score,
            "decision": "hold" if blocked_reasons else "publish",
            "checks": {
                "trace_coverage": run["trace_coverage"],
                "eval_pass_rate": run["eval_pass_rate"],
                "chunk_yield_ratio": round(chunk_ratio, 3),
                "grounding_alerts": run["grounding_alerts"],
            },
            "blocked_reasons": blocked_reasons,
        }

    def replay_run(self, run_id: str) -> dict:
        run = self.get_run(run_id)
        gate = self.publish_gate(run_id)
        replay_status = "replayed" if gate["decision"] == "publish" else "needs_review"
        run["status"] = replay_status
        run["attempts"] += 1
        run["queue_lag_minutes"] = max(run["queue_lag_minutes"] - 12, 2)
        run["trace_coverage"] = round(min(run["trace_coverage"] + 0.08, 0.98), 2)
        run["eval_pass_rate"] = round(min(run["eval_pass_rate"] + 0.09, 0.99), 2)
        run["grounding_alerts"] = max(run["grounding_alerts"] - 2, 0)
        if run["chunks"] < run["expected_chunks"]:
            run["chunks"] = min(run["chunks"] + 120, run["expected_chunks"])
        gate_after_replay = self.publish_gate(run_id)
        return {
            "run_id": run_id,
            "status": run["status"],
            "attempts": run["attempts"],
            "before": gate,
            "after": gate_after_replay,
            "recommended_action": "publish" if gate_after_replay["decision"] == "publish" else "inspect source profile",
        }

    def summary(self) -> dict:
        total_runs = len(self.runs)
        replay_candidates = sum(1 for run in self.runs if run["status"] in {"failed", "blocked"})
        sources_at_risk = sum(1 for source in self.sources if source["grounding_pass_rate"] < 0.9 or source["quality_score"] < 0.8)
        return {
            "pipeline_name": "DocFlow Replay",
            "replay_candidates": replay_candidates,
            "sources_at_risk": sources_at_risk,
            "healthy_sources": sum(1 for run in self.runs if run["status"] == "healthy"),
            "total_runs": total_runs,
            "operator_focus": "Replay dead-lettered ingest jobs, compare source chunking profiles, and publish only when trace + eval gates pass.",
        }
