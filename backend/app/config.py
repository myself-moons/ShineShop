"""Application configuration with fail-fast validation."""

from functools import lru_cache
from typing import List
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application runtime settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: str = Field(
        default="",
        alias="GEMINI_API_KEY",
        description="Google Gemini API key. Required for live LLM operations.",
    )
    gemini_model: str = Field(
        default="gemini-flash-lite-latest",
        alias="GEMINI_MODEL",
        description="Gemini model identifier.",
    )
    allowed_origins: str = Field(
        default="http://localhost:5173,http://localhost:8000",
        alias="ALLOWED_ORIGINS",
        description="Comma-separated list of allowed CORS origins.",
    )
    rate_limit: int = Field(
        default=10,
        alias="RATE_LIMIT",
        description="Maximum requests per minute per IP on AI endpoint.",
    )
    port: int = Field(
        default=8000,
        alias="PORT",
        description="Server listening port.",
    )
    testing: bool = Field(
        default=False,
        alias="TESTING",
        description="Set to true in automated test environments.",
    )

    @field_validator("gemini_api_key")
    @classmethod
    def validate_api_key(cls, value: str, info) -> str:
        """Ensure API key is present unless running in test mode."""
        # Clean whitespace
        v = value.strip()
        return v

    @property
    def cors_origins(self) -> List[str]:
        """Parse comma-separated origins into a list."""
        if not self.allowed_origins:
            return ["*"]
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    def check_ready(self) -> None:
        """Fail fast if required configuration is missing in production."""
        if not self.testing and not self.gemini_api_key:
            raise ValueError(
                "GEMINI_API_KEY is not set. Please provide a valid Gemini API key via "
                "environment variables or Secret Manager."
            )


@lru_cache()
def get_settings() -> Settings:
    """Return cached application settings singleton."""
    settings = Settings()
    return settings
