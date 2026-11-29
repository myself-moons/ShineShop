"""Pydantic schemas for request, response, and error payloads."""

from typing import Dict, Optional
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """Health check response schema."""

    status: str = Field(default="ok", description="Service health status")
    version: str = Field(default="1.0.0", description="API version")
    service: str = Field(default="ShineShop", description="Service identifier")


class ErrorDetail(BaseModel):
    """Detailed error schema."""

    code: str = Field(description="Error code identifier")
    message: str = Field(description="Human-readable error description")
    fields: Optional[Dict[str, str]] = Field(
        default=None, description="Field-specific error messages"
    )


class ErrorResponse(BaseModel):
    """Standardized API error envelope."""

    error: ErrorDetail
