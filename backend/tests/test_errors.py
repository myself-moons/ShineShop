"""Tests for generic error handling and standard envelope format."""

from fastapi.testclient import TestClient


def test_404_returns_standard_error_envelope(client: TestClient):
    """404 responses must follow the standardized error envelope."""
    response = client.get("/api/non-existent-route")
    assert response.status_code == 404
    data = response.json()
    assert "error" in data
    assert data["error"]["code"] == "NOT_FOUND"
    assert "Not Found" in data["error"]["message"]
