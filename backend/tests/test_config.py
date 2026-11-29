"""Tests for configuration validation and fail-fast behavior."""

import pytest

from app.config import Settings


def test_settings_cors_origins_parsing():
    """Settings should correctly split allowed origins and reject wildcard."""
    settings = Settings(
        GEMINI_API_KEY="test-key",
        ALLOWED_ORIGINS="http://localhost:3000, https://shineshop.app, *",
        TESTING=True,
    )
    assert settings.cors_origins == ["http://localhost:3000", "https://shineshop.app"]


def test_settings_empty_cors_origins():
    """Empty ALLOWED_ORIGINS should return empty list (strict same-origin)."""
    settings = Settings(
        GEMINI_API_KEY="test-key",
        ALLOWED_ORIGINS="   ",
        TESTING=True,
    )
    assert settings.cors_origins == []


def test_settings_fail_fast_when_missing_key():
    """Settings.check_ready() should raise ValueError if key is missing in production."""
    settings = Settings(
        GEMINI_API_KEY="",
        TESTING=False,
    )
    with pytest.raises(ValueError, match="GEMINI_API_KEY is not set"):
        settings.check_ready()


def test_settings_check_ready_passes_with_key():
    """Settings.check_ready() should not raise when key is present."""
    settings = Settings(
        GEMINI_API_KEY="valid-secret-key",
        TESTING=False,
    )
    settings.check_ready()
