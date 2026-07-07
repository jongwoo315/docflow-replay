from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_summary_focuses_on_replay_workflow() -> None:
    response = client.get('/api/summary')

    assert response.status_code == 200
    payload = response.json()
    assert payload['pipeline_name'] == 'DocFlow Replay'
    assert payload['replay_candidates'] == 2
    assert 'trace + eval gates' in payload['operator_focus']


def test_config_diff_exposes_chunking_regression() -> None:
    response = client.get('/api/sources/vendor-guides/config-diff')

    assert response.status_code == 200
    payload = response.json()
    fields = {item['field'] for item in payload['deltas']}
    assert fields == {'size', 'overlap'}


def test_replay_improves_publish_gate() -> None:
    response = client.post('/api/runs/run-1842/replay', json={'note': 'retry with known-good profile'})

    assert response.status_code == 200
    payload = response.json()
    assert payload['after']['score'] > payload['before']['score']
    assert payload['recommended_action'] in {'publish', 'inspect source profile'}
