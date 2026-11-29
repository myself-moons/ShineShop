"""Security middleware, rate limiting, and payload size guards."""

import time
from collections import defaultdict, deque
from typing import Deque, Dict, Tuple

from fastapi import Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from app.schemas import ErrorDetail, ErrorResponse

MAX_BODY_BYTES = 64 * 1024  # 64 KB limit for JSON API payloads


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Adds robust security headers to all HTTP responses."""

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        response = await call_next(request)

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = (
            "accelerometer=(), camera=(), geolocation=(), gyroscope=(), "
            "magnetometer=(), microphone=(), payment=(), usb=()"
        )
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; "
            "font-src 'self'; "
            "connect-src 'self';"
        )

        return response


class RequestSizeLimitMiddleware(BaseHTTPMiddleware):
    """Rejects oversized request bodies to prevent memory/DoS abuse."""

    def __init__(self, app, max_bytes: int = MAX_BODY_BYTES) -> None:
        super().__init__(app)
        self.max_bytes = max_bytes

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                if int(content_length) > self.max_bytes:
                    return self._oversized_response()
            except ValueError:
                return self._oversized_response()

        # Also check actual body size for chunked requests on POST/PUT/PATCH
        if request.method in ("POST", "PUT", "PATCH"):
            body = await request.body()
            if len(body) > self.max_bytes:
                return self._oversized_response()

        return await call_next(request)

    def _oversized_response(self) -> JSONResponse:
        payload = ErrorResponse(
            error=ErrorDetail(
                code="VALIDATION_ERROR",
                message=f"Request payload exceeds maximum allowed size of {self.max_bytes} bytes.",
            )
        )
        return JSONResponse(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            content=payload.model_dump(),
        )


class SlidingWindowRateLimiter:
    """In-memory per-IP sliding-window rate limiter."""

    def __init__(self, window_seconds: int = 60) -> None:
        self.window_seconds = window_seconds
        self._requests: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, client_ip: str, limit: int) -> Tuple[bool, int]:
        """Check whether client_ip is within limit.

        Returns:
            (allowed, retry_after_seconds)
        """
        if limit <= 0:
            return True, 0

        now = time.monotonic()
        cutoff = now - self.window_seconds
        timestamps = self._requests[client_ip]

        while timestamps and timestamps[0] <= cutoff:
            timestamps.popleft()

        if len(timestamps) >= limit:
            oldest = timestamps[0]
            retry_after = max(1, int(self.window_seconds - (now - oldest)) + 1)
            return False, retry_after

        timestamps.append(now)
        return True, 0

    def reset(self) -> None:
        """Clear all tracked request timestamps."""
        self._requests.clear()


_rate_limiter = SlidingWindowRateLimiter()


def get_rate_limiter() -> SlidingWindowRateLimiter:
    """Return the shared sliding-window rate limiter."""
    return _rate_limiter


def get_client_ip(request: Request) -> str:
    """Extract client IP safely (honouring Cloud Run X-Forwarded-For)."""
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"
