"""Integration tests for POST /api/triage endpoint."""

from fastapi.testclient import TestClient

from app.main import create_app
from app.routes.triage import get_promo_service
from app.schemas import PromoCopy
from app.security import get_rate_limiter
from app.services.llm import UpstreamError


class FakePromoService:
    """Mock promo service for endpoint tests."""

    def __init__(self, error: UpstreamError | None = None) -> None:
        self.error = error

    async def generate_promotions(self, request, triage_items):
        if self.error is not None:
            raise self.error
        return (
            PromoCopy(
                whatsapp_message="Flash sale at Corner Bakery! Fresh sourdough 40% OFF today only!",
                instore_chalkboard="TODAY ONLY: Sourdough 40% OFF!",
                bundle_suggestion="Pair sourdough with herb butter for a breakfast combo.",
            ),
            False,
            42,
        )


def _valid_payload() -> dict:
    return {
        "store_name": "Corner Bakery",
        "store_type": "bakery",
        "target_audience": "Morning commuters and families",
        "promo_tone": "urgent_clearance",
        "items": [
            {
                "name": "Artisan Sourdough Loaf",
                "quantity": 6,
                "days_until_expiry": 1,
                "original_price": 120.0,
                "is_fast_moving": False,
                "days_idle": 2,
            },
            {
                "name": "Butter Croissant",
                "quantity": 2,
                "days_until_expiry": 2,
                "original_price": 75.0,
                "is_fast_moving": True,
                "days_idle": 0,
            },
        ],
    }


def test_triage_route_happy_path():
    """POST /api/triage should return 200 with summary, triage items, and promos."""
    get_rate_limiter().reset()
    app = create_app()
    app.dependency_overrides[get_promo_service] = lambda: FakePromoService()

    with TestClient(app) as client:
        response = client.post("/api/triage", json=_valid_payload())

    assert response.status_code == 200
    data = response.json()
    assert data["summary"]["total_items"] == 2
    assert data["summary"]["urgent_clearance_count"] == 2
    assert len(data["triage_items"]) == 2
    assert "Corner Bakery" in data["promotions"]["whatsapp_message"]
    assert data["meta"]["latency_ms"] == 42


def test_triage_route_validation_error():
    """Invalid payloads should return 422 VALIDATION_ERROR with field messages."""
    get_rate_limiter().reset()
    app = create_app()
    app.dependency_overrides[get_promo_service] = lambda: FakePromoService()

    bad_payload = _valid_payload()
    bad_payload["items"] = []  # min_length=1 violated

    with TestClient(app) as client:
        response = client.post("/api/triage", json=bad_payload)

    assert response.status_code == 422
    data = response.json()
    assert data["error"]["code"] == "VALIDATION_ERROR"
    assert "items" in data["error"]["fields"]


def test_triage_route_upstream_error_502():
    """Upstream failure should return 502 UPSTREAM_ERROR without leaking internals."""
    get_rate_limiter().reset()
    app = create_app()
    app.dependency_overrides[get_promo_service] = lambda: FakePromoService(
        error=UpstreamError("AI service temporarily unavailable.", is_timeout=False)
    )

    with TestClient(app) as client:
        response = client.post("/api/triage", json=_valid_payload())

    assert response.status_code == 502
    data = response.json()
    assert data["error"]["code"] == "UPSTREAM_ERROR"


def test_triage_route_upstream_timeout_504():
    """Upstream timeout should return 504 UPSTREAM_ERROR."""
    get_rate_limiter().reset()
    app = create_app()
    app.dependency_overrides[get_promo_service] = lambda: FakePromoService(
        error=UpstreamError("AI promotion generator timed out.", is_timeout=True)
    )

    with TestClient(app) as client:
        response = client.post("/api/triage", json=_valid_payload())

    assert response.status_code == 504
    data = response.json()
    assert data["error"]["code"] == "UPSTREAM_ERROR"


def test_triage_route_rate_limit_429(monkeypatch):
    """Exceeding RATE_LIMIT requests in window should return 429 with Retry-After."""
    monkeypatch.setenv("RATE_LIMIT", "2")
    get_rate_limiter().reset()
    app = create_app()
    app.dependency_overrides[get_promo_service] = lambda: FakePromoService()

    with TestClient(app) as client:
        assert client.post("/api/triage", json=_valid_payload()).status_code == 200
        assert client.post("/api/triage", json=_valid_payload()).status_code == 200
        third = client.post("/api/triage", json=_valid_payload())

    assert third.status_code == 429
    assert "retry-after" in third.headers
    assert third.json()["error"]["code"] == "RATE_LIMITED"


def test_triage_route_oversized_payload_413():
    """Payloads > 64 KB must be rejected with 413 VALIDATION_ERROR."""
    get_rate_limiter().reset()
    app = create_app()
    app.dependency_overrides[get_promo_service] = lambda: FakePromoService()

    huge_payload = _valid_payload()
    huge_payload["store_name"] = "A" * 70000

    with TestClient(app) as client:
        response = client.post("/api/triage", json=huge_payload)

    assert response.status_code == 413
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
