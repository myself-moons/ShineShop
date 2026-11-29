"""Unit tests for security middleware, rate limiting, and IP extraction."""

from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.main import create_app
from app.security import SlidingWindowRateLimiter, get_client_ip


def test_invalid_content_length_header_rejected():
    """Requests with non-numeric Content-Length header must be rejected with 413."""
    app = create_app()
    with TestClient(app) as client:
        response = client.post(
            "/api/triage",
            content=b"{}",
            headers={"Content-Length": "not-a-number", "Content-Type": "application/json"},
        )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_get_client_ip_prefers_rightmost_x_forwarded_for():
    """get_client_ip should extract the rightmost IP from X-Forwarded-For to prevent spoofing."""
    fake_req = SimpleNamespace(
        headers={"x-forwarded-for": "198.51.100.99, 203.0.113.10"},
        client=SimpleNamespace(host="127.0.0.1"),
    )
    assert get_client_ip(fake_req) == "203.0.113.10"


def test_get_client_ip_falls_back_to_client_host():
    """get_client_ip should fall back to client.host or 'unknown'."""
    req_with_host = SimpleNamespace(headers={}, client=SimpleNamespace(host="10.1.2.3"))
    assert get_client_ip(req_with_host) == "10.1.2.3"

    req_without_client = SimpleNamespace(headers={}, client=None)
    assert get_client_ip(req_without_client) == "unknown"


def test_rate_limiter_disabled_when_limit_zero():
    """Limit <= 0 should allow requests without blocking."""
    limiter = SlidingWindowRateLimiter(window_seconds=60)
    allowed, retry_after = limiter.check("1.2.3.4", limit=0)
    assert allowed is True
    assert retry_after == 0


def test_rate_limiter_prunes_stale_ips(monkeypatch):
    """Rate limiter should prune expired IP entries when reaching max_tracked_ips."""
    now = [100.0]
    monkeypatch.setattr("app.security.time.monotonic", lambda: now[0])

    limiter = SlidingWindowRateLimiter(window_seconds=60, max_tracked_ips=2)
    limiter.check("10.0.0.1", limit=5)
    limiter.check("10.0.0.2", limit=5)

    # Advance past window so previous IPs become stale
    now[0] += 65.0
    limiter.check("10.0.0.3", limit=5)

    assert "10.0.0.1" not in limiter._requests
    assert "10.0.0.2" not in limiter._requests
    assert "10.0.0.3" in limiter._requests
