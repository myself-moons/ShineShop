"""Main FastAPI application factory and entry point."""

import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import get_settings
from app.routes import health, triage
from app.schemas import ErrorDetail, ErrorResponse
from app.security import (
    RequestSizeLimitMiddleware,
    SecurityHeadersMiddleware,
    SlidingWindowRateLimiter,
    apply_security_headers,
)
from app.services.llm import PromoCache, create_genai_client

logger = logging.getLogger(__name__)

_HTTP_ERROR_CODES: dict[int, str] = {
    404: "NOT_FOUND",
    429: "RATE_LIMITED",
    502: "UPSTREAM_ERROR",
    504: "UPSTREAM_ERROR",
}


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    """Verify required configuration on startup and log boot status."""
    settings = get_settings()
    settings.check_ready()
    logger.info("ShineShop started (model=%s)", settings.gemini_model)
    yield


async def validation_exception_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return standardized 422 VALIDATION_ERROR envelope with field reasons."""
    fields: dict[str, str] = {}
    for err in exc.errors():
        loc = ".".join(str(part) for part in err["loc"] if part != "body")
        fields[loc or "body"] = err["msg"]

    payload = ErrorResponse(
        error=ErrorDetail(
            code="VALIDATION_ERROR",
            message="The request payload failed schema validation.",
            fields=fields,
        )
    )
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=payload.model_dump(),
    )


async def http_exception_handler(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
    """Map Starlette/FastAPI HTTP exceptions to the standard error envelope."""
    error_code = _HTTP_ERROR_CODES.get(exc.status_code, "HTTP_ERROR")
    payload = ErrorResponse(
        error=ErrorDetail(
            code=error_code,
            message=str(exc.detail),
        )
    )
    return JSONResponse(
        status_code=exc.status_code,
        content=payload.model_dump(),
    )


async def generic_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    """Handle unexpected exceptions without leaking internal traces."""
    logger.error("Unhandled server exception: %s", type(exc).__name__)
    payload = ErrorResponse(
        error=ErrorDetail(
            code="INTERNAL",
            message="An unexpected server error occurred. Please try again later.",
        )
    )
    response = JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=payload.model_dump(),
    )
    apply_security_headers(response)
    return response


def _register_exception_handlers(app: FastAPI) -> None:
    """Attach standardized JSON exception handlers to the app."""
    app.add_exception_handler(RequestValidationError, validation_exception_handler)  # type: ignore[arg-type]
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)  # type: ignore[arg-type]
    app.add_exception_handler(Exception, generic_exception_handler)


def _mount_static_frontend(app: FastAPI, dist_dir: Path | None = None) -> None:
    """Serve the built Vite static bundle at root when present."""
    frontend_dist = dist_dir or (
        Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
    )
    if frontend_dist.is_dir():
        app.mount(
            "/",
            StaticFiles(directory=str(frontend_dist), html=True),
            name="static",
        )


def create_app() -> FastAPI:
    """Build and configure the FastAPI application instance."""
    settings = get_settings()

    app = FastAPI(
        title="ShineShop API",
        description="AI-Powered Inventory & Hyperlocal Promo Assistant",
        version="1.0.0",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=lifespan,
    )

    app.state.promo_cache = PromoCache()
    app.state.rate_limiter = SlidingWindowRateLimiter()
    app.state.genai_client = (
        create_genai_client(settings.gemini_api_key)
        if settings.gemini_api_key and not settings.testing
        else None
    )

    # Middleware order: SecurityHeadersMiddleware added last so it wraps all responses (including 413)
    app.add_middleware(RequestSizeLimitMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )
    app.add_middleware(SecurityHeadersMiddleware)

    app.include_router(health.router)
    app.include_router(triage.router)

    _register_exception_handlers(app)
    _mount_static_frontend(app)
    return app


app = create_app()
