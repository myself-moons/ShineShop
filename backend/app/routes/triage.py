"""API router for stock triage and hyperlocal promotion generation."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse

from app.config import Settings, get_settings
from app.schemas import (
    ErrorDetail,
    ErrorResponse,
    TriageMeta,
    TriageRequest,
    TriageResponse,
)
from app.security import SlidingWindowRateLimiter, get_client_ip
from app.services.llm import GeminiPromoService, PromoCache, UpstreamError
from app.services.triage import run_triage

router = APIRouter(prefix="/api", tags=["triage"])


def get_promo_service(
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
) -> GeminiPromoService:
    """Dependency provider reusing app-scoped Gemini client and promo cache."""
    cache: PromoCache | None = getattr(request.app.state, "promo_cache", None)
    client = getattr(request.app.state, "genai_client", None)
    return GeminiPromoService(settings=settings, client=client, cache=cache)


def get_app_rate_limiter(request: Request) -> SlidingWindowRateLimiter:
    """Dependency provider returning app-scoped rate limiter."""
    limiter: SlidingWindowRateLimiter | None = getattr(request.app.state, "rate_limiter", None)
    if limiter is None:
        limiter = SlidingWindowRateLimiter()
        request.app.state.rate_limiter = limiter
    return limiter


@router.post("/triage", response_model=TriageResponse)
async def triage_and_generate_promos(
    request: Request,
    payload: TriageRequest,
    settings: Annotated[Settings, Depends(get_settings)],
    promo_service: Annotated[GeminiPromoService, Depends(get_promo_service)],
    limiter: Annotated[SlidingWindowRateLimiter, Depends(get_app_rate_limiter)],
) -> TriageResponse | JSONResponse:
    """Run deterministic inventory triage and generate hyperlocal promotions via Gemini."""
    client_ip = get_client_ip(request)
    allowed, retry_after = limiter.check(client_ip, settings.rate_limit)

    if not allowed:
        error_payload = ErrorResponse(
            error=ErrorDetail(
                code="RATE_LIMITED",
                message=f"Rate limit exceeded. Please retry in {retry_after} seconds.",
            )
        )
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content=error_payload.model_dump(),
            headers={"Retry-After": str(retry_after)},
        )

    summary, triage_items = run_triage(payload.items)

    try:
        promotions, cached, latency_ms = await promo_service.generate_promotions(
            payload, triage_items
        )
    except UpstreamError as exc:
        http_status = (
            status.HTTP_504_GATEWAY_TIMEOUT if exc.is_timeout else status.HTTP_502_BAD_GATEWAY
        )
        error_payload = ErrorResponse(
            error=ErrorDetail(
                code="UPSTREAM_ERROR",
                message=str(exc),
            )
        )
        return JSONResponse(
            status_code=http_status,
            content=error_payload.model_dump(),
        )

    return TriageResponse(
        summary=summary,
        triage_items=triage_items,
        promotions=promotions,
        meta=TriageMeta(
            model=settings.gemini_model,
            cached=cached,
            latency_ms=latency_ms,
        ),
    )
