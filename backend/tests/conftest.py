"""Pytest fixtures and configuration."""

import os

import pytest
from fastapi.testclient import TestClient

# Ensure test flags are set before importing app modules
os.environ["TESTING"] = "true"
os.environ["GEMINI_API_KEY"] = "test-mock-gemini-key"
os.environ["GEMINI_MODEL"] = "gemini-2.5-flash"
os.environ["ALLOWED_ORIGINS"] = "http://localhost:5173"

from app.config import get_settings
from app.main import create_app


@pytest.fixture(autouse=True)
def reset_settings_cache():
    """Clear settings cache to ensure clean test configuration."""
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def client():
    """FastAPI test client fixture."""
    app = create_app()
    with TestClient(app) as test_client:
        yield test_client
