"""Health check router."""

from fastapi import APIRouter

from app.schemas import HealthResponse

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def get_health() -> HealthResponse:
    """Return application health status for probes and monitors."""
    return HealthResponse(
        status="ok",
        version="1.0.0",
        service="ShineShop",
    )
