import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

const currency = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

function Pill({ tone, children }) {
  return <span className={`pill pill-${tone}`}>{children}</span>
}

function App() {
  const [summary, setSummary] = useState(null)
  const [runs, setRuns] = useState([])
  const [sources, setSources] = useState([])
  const [selectedRunId, setSelectedRunId] = useState('run-1842')
  const [selectedSourceId, setSelectedSourceId] = useState('vendor-guides')
  const [configDiff, setConfigDiff] = useState(null)
  const [publishGate, setPublishGate] = useState(null)
  const [replayResult, setReplayResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const apiBase = import.meta.env.VITE_API_BASE ?? ''

  const fetchJson = useCallback(async (path) => {
    const response = await fetch(`${apiBase}${path}`)
    if (!response.ok) {
      throw new Error(`Request failed: ${path}`)
    }
    return response.json()
  }, [apiBase])

  const refreshGate = useCallback(async (runId) => {
    const gate = await fetchJson(`/api/runs/${runId}/publish-gate`)
    setPublishGate(gate)
  }, [fetchJson])

  useEffect(() => {
    const load = async () => {
      try {
        const [summaryPayload, runsPayload, sourcesPayload] = await Promise.all([
          fetchJson('/api/summary'),
          fetchJson('/api/runs'),
          fetchJson('/api/sources'),
        ])
        setSummary(summaryPayload)
        setRuns(runsPayload.runs)
        setSources(sourcesPayload.sources)
      } catch (fetchError) {
        setError(fetchError.message)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [fetchJson])

  useEffect(() => {
    if (!selectedSourceId) return
    fetchJson(`/api/sources/${selectedSourceId}/config-diff`)
      .then(setConfigDiff)
      .catch((fetchError) => setError(fetchError.message))
  }, [fetchJson, selectedSourceId])

  useEffect(() => {
    if (!selectedRunId) return
    refreshGate(selectedRunId).catch((fetchError) => setError(fetchError.message))
  }, [refreshGate, selectedRunId])

  const selectedRun = useMemo(
    () => runs.find((run) => run.id === selectedRunId),
    [runs, selectedRunId],
  )

  const onReplay = async () => {
    try {
      const response = await fetch(`${apiBase}/api/runs/${selectedRunId}/replay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Replay from UI with gated publish checks' }),
      })
      if (!response.ok) {
        throw new Error('Replay failed')
      }
      const payload = await response.json()
      setReplayResult(payload)
      const refreshedRuns = await fetchJson('/api/runs')
      setRuns(refreshedRuns.runs)
      await refreshGate(selectedRunId)
    } catch (fetchError) {
      setError(fetchError.message)
    }
  }

  if (loading) {
    return <main className="app-shell"><p>Loading control plane…</p></main>
  }

  if (error) {
    return <main className="app-shell"><p className="error">{error}</p></main>
  }

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div>
          <p className="eyebrow">portfolio artifact</p>
          <h1>DocFlow Replay</h1>
          <p className="hero-copy">
            Replay dead-lettered ingestion jobs, compare parser and chunking drift per source,
            and ship reindex publishes only when trace coverage, retrieval evals, and grounding
            checks are safe.
          </p>
        </div>
        <div className="hero-badges">
          <Pill tone="teal">FastAPI orchestration</Pill>
          <Pill tone="purple">RAG ingestion ops</Pill>
          <Pill tone="amber">Eval-gated publish</Pill>
        </div>
      </section>

      <section className="metrics-grid">
        <article className="metric-card">
          <span>Replay candidates</span>
          <strong>{summary.replay_candidates}</strong>
        </article>
        <article className="metric-card">
          <span>Sources at risk</span>
          <strong>{summary.sources_at_risk}</strong>
        </article>
        <article className="metric-card">
          <span>Healthy sources</span>
          <strong>{summary.healthy_sources}</strong>
        </article>
        <article className="metric-card">
          <span>Total tracked runs</span>
          <strong>{summary.total_runs}</strong>
        </article>
      </section>

      <section className="content-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Dead-letter queue</p>
              <h2>Recent ingest runs</h2>
            </div>
            <select value={selectedRunId} onChange={(event) => setSelectedRunId(event.target.value)}>
              {runs.map((run) => (
                <option key={run.id} value={run.id}>
                  {run.id}
                </option>
              ))}
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Run</th>
                  <th>Status</th>
                  <th>Stage</th>
                  <th>Lag</th>
                  <th>Eval</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr
                    key={run.id}
                    className={run.id === selectedRunId ? 'active-row' : ''}
                    onClick={() => setSelectedRunId(run.id)}
                  >
                    <td>{run.id}</td>
                    <td><Pill tone={run.status === 'healthy' ? 'teal' : run.status === 'blocked' ? 'amber' : 'rose'}>{run.status}</Pill></td>
                    <td>{run.failed_stage ?? '—'}</td>
                    <td>{run.queue_lag_minutes}m</td>
                    <td>{Math.round(run.eval_pass_rate * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selectedRun && (
            <div className="detail-card">
              <h3>{selectedRun.source_name}</h3>
              <p>{selectedRun.failure_reason ?? 'No active failure.'}</p>
              <div className="detail-grid">
                <span>Sample doc: {selectedRun.sample_doc}</span>
                <span>Chunks: {currency.format(selectedRun.chunks)} / {currency.format(selectedRun.expected_chunks)}</span>
                <span>Trace coverage: {Math.round(selectedRun.trace_coverage * 100)}%</span>
                <span>Grounding alerts: {selectedRun.grounding_alerts}</span>
              </div>
            </div>
          )}
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Source profile drift</p>
              <h2>Chunking config diff</h2>
            </div>
            <select value={selectedSourceId} onChange={(event) => setSelectedSourceId(event.target.value)}>
              {sources.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.name}
                </option>
              ))}
            </select>
          </div>
          {configDiff && (
            <>
              <p className="muted">Source sample: {configDiff.sample_doc}</p>
              <ul className="delta-list">
                {configDiff.deltas.length === 0 ? (
                  <li>No config drift from last successful publish.</li>
                ) : (
                  configDiff.deltas.map((delta) => (
                    <li key={delta.field}>
                      <strong>{delta.field}</strong>
                      <span>{String(delta.before)} → {String(delta.after)}</span>
                    </li>
                  ))
                )}
              </ul>
            </>
          )}
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Publish guardrail</p>
              <h2>Trace + eval gate</h2>
            </div>
            {publishGate && <Pill tone={publishGate.decision === 'publish' ? 'teal' : 'amber'}>{publishGate.decision}</Pill>}
          </div>
          {publishGate && (
            <>
              <div className="score-row">
                <strong>{publishGate.score}</strong>
                <span>Gate score</span>
              </div>
              <div className="checks-grid">
                <div>
                  <span>Trace coverage</span>
                  <strong>{Math.round(publishGate.checks.trace_coverage * 100)}%</strong>
                </div>
                <div>
                  <span>Eval pass rate</span>
                  <strong>{Math.round(publishGate.checks.eval_pass_rate * 100)}%</strong>
                </div>
                <div>
                  <span>Chunk yield</span>
                  <strong>{Math.round(publishGate.checks.chunk_yield_ratio * 100)}%</strong>
                </div>
                <div>
                  <span>Grounding alerts</span>
                  <strong>{publishGate.checks.grounding_alerts}</strong>
                </div>
              </div>
              <ul className="reason-list">
                {publishGate.blocked_reasons.length === 0 ? (
                  <li>Ready to publish.</li>
                ) : (
                  publishGate.blocked_reasons.map((reason) => <li key={reason}>{reason}</li>)
                )}
              </ul>
              <button type="button" className="primary-button" onClick={onReplay}>Replay selected run</button>
            </>
          )}
        </article>
      </section>

      {replayResult && (
        <section className="replay-banner">
          <h3>Replay result</h3>
          <p>
            {replayResult.run_id} moved to <strong>{replayResult.status}</strong>. Score{' '}
            <strong>{replayResult.before.score}</strong> → <strong>{replayResult.after.score}</strong>.
          </p>
          <p>Next action: {replayResult.recommended_action}</p>
        </section>
      )}
    </main>
  )
}

export default App
