"""Tests for the main application and static frontend mounting."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.main import _mount_static_frontend, create_app


def test_root_and_app_serve_static_frontend_without_build_artifact(tmp_path: Path):
    """Static mount should serve index.html and app.html independently of gitignored dist/."""
    (tmp_path / "index.html").write_text(
        "<!doctype html><html><body><h1>Turn Daily Shop Stock into Ready-to-Share Local Promos</h1></body></html>",
        encoding="utf-8",
    )
    (tmp_path / "app.html").write_text(
        "<!doctype html><html><body><h1>Stock Triage &amp; Hyperlocal Promo Assistant</h1></body></html>",
        encoding="utf-8",
    )

    app = create_app()
    # Replace any existing static mount with isolated tmp_path fixture
    app.router.routes = [r for r in app.router.routes if getattr(r, "name", None) != "static"]
    _mount_static_frontend(app, dist_dir=tmp_path)

    with TestClient(app) as client:
        root_res = client.get("/")
        app_res = client.get("/app.html")

    assert root_res.status_code == 200
    assert "Turn Daily Shop Stock into Ready-to-Share Local Promos" in root_res.text
    assert app_res.status_code == 200
    assert "Stock Triage &amp; Hyperlocal Promo Assistant" in app_res.text
