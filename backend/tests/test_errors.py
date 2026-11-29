"""Tests for generic error handling and standard envelope format."""

from fastapi.testclient import TestClient

from app.main import create_app


def test_404_returns_standard_error_envelope(client: TestClient):
    """404 responses must follow the standardized error envelope."""
    response = client.get("/api/non-existent-route")
    assert response.status_code == 404
    data = response.json()
    assert "error" in data
    assert data["error"]["code"] == "NOT_FOUND"
    assert "Not Found" in data["error"]["message"]


def test_500_returns_generic_error_without_stack_trace(monkeypatch):
    """Unhandled exceptions must return 500 INTERNAL with security headers and no details."""

    def boom(_items):
        raise RuntimeError("secret-db-connection-string-leaked")

    monkeypatch.setattr("app.routes.triage.run_triage", boom)

    app = create_app()
    payload = {
        "store_name": "Corner Bakery",
        "store_type": "bakery",
        "items": [
            {
                "name": "Sourdough",
                "quantity": 5,
                "days_until_expiry": 1,
                "original_price": 120.0,
            }
        ],
    }

    with TestClient(app, raise_server_exceptions=False) as test_client:
        response = test_client.post("/api/triage", json=payload)

    assert response.status_code == 500
    assert response.headers["x-content-type-options"] == "nosniff"
    data = response.json()
    assert data["error"]["code"] == "INTERNAL"
    assert "secret-db-connection-string-leaked" not in response.text
