"""Tests for the main application and static frontend mounting."""

from fastapi.testclient import TestClient


def test_root_serves_landing_html(client: TestClient):
    """GET / should serve the built landing page HTML."""
    response = client.get("/")
    assert response.status_code == 200
    assert "ShineShop" in response.text
    assert "Turn Daily Shop Stock into Ready-to-Share Local Promos" in response.text


def test_app_route_serves_assistant_html(client: TestClient):
    """GET /app.html should serve the interactive assistant page."""
    response = client.get("/app.html")
    assert response.status_code == 200
    assert "Stock Triage &amp; Hyperlocal Promo Assistant" in response.text
