"""Tests for the main application and static frontend mounting."""

from fastapi.testclient import TestClient


def test_root_serves_frontend_html(client: TestClient):
    """GET / should serve the built frontend HTML."""
    response = client.get("/")
    assert response.status_code == 200
    assert "ShineShop" in response.text
    assert "Turn Daily Inventory into Ready-to-Share Local Promos" in response.text
