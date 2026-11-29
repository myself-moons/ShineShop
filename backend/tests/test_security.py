"""Unit tests for security middleware, rate limiting, and IP extraction."""

from types import SimpleNamespace

from app.main import create_app
from app.security import SlidingWindowRateLimiter, get_client_ip
from fastapi.testclient import TestClient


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


def test_get_client_ip_prefers_x_forwarded_for():
    """get_client_ip should extract the first IP from X-Forwarded-For."""
    fake_req = SimpleNamespace(
        headers={"x-forwarded-for": "203.0.113.10, 10.0.0.1"},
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
