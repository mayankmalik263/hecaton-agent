"""The engine of the Windows app: the key, the lock, the runner inside the API, and the stop when the app closes."""

import json
import os
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request

from fastapi.testclient import TestClient

from agent_fleet.core.lock import hold
from agent_fleet.main import create_app

ORIGIN = "http://tauri.localhost"


def test_only_the_key_opens_the_api(db_url):
    with TestClient(create_app(run_migrations=False, api_key="right", origins=[ORIGIN])) as client:
        assert client.get("/api/v1/config").status_code == 401
        assert client.get("/health", headers={"Authorization": "Bearer wrong"}).status_code == 401
        ok = client.get("/health", headers={"Authorization": "Bearer right", "Origin": ORIGIN})
        assert ok.status_code == 200
        assert ok.headers["access-control-allow-origin"] == ORIGIN
        other = client.get("/health", headers={"Authorization": "Bearer right", "Origin": "http://localhost:3000"})
        assert "access-control-allow-origin" not in other.headers
        # The browser asks first, without the key.
        ask = {"Origin": ORIGIN, "Access-Control-Request-Method": "POST"}
        ask["Access-Control-Request-Headers"] = "authorization,content-type"
        assert client.options("/api/v1/runs", headers=ask).status_code == 200


def test_a_second_program_does_not_get_the_lock(tmp_path):
    assert hold("runner", tmp_path)
    code = (
        "import sys, pathlib; from agent_fleet.core.lock import hold; "
        "sys.exit(0 if hold('runner', pathlib.Path(sys.argv[1])) else 3)"
    )
    assert subprocess.run([sys.executable, "-c", code, str(tmp_path)], timeout=30).returncode == 3


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def test_the_engine_runs_all_and_stops_with_the_app(db_url):
    port = _free_port()
    engine = subprocess.Popen(
        [sys.executable, "-m", "agent_fleet.desktop"],
        stdin=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=dict(os.environ),
        text=True,
    )
    try:
        engine.stdin.write(json.dumps({"port": port, "key": "k", "origin": ORIGIN}) + "\n")
        engine.stdin.flush()
        url = f"http://127.0.0.1:{port}/api/v1/runner/status"
        online = False
        for _ in range(150):
            assert engine.poll() is None, engine.stderr.read()
            try:
                request = urllib.request.Request(url, headers={"Authorization": "Bearer k"})
                online = json.load(urllib.request.urlopen(request, timeout=5))["any_online"]
            except (urllib.error.URLError, OSError):
                pass
            if online:
                break
            time.sleep(0.2)
        assert online
        engine.stdin.close()
        engine.stdin = None
        assert engine.wait(timeout=20) == 0
    finally:
        if engine.poll() is None:
            engine.kill()
