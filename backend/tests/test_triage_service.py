"""Unit tests for deterministic inventory triage logic."""

from app.schemas import InventoryItemInput, TriageStatus
from app.services.triage import classify_item, run_triage


def test_classify_urgent_expiry_1_day():
    """Items expiring in <= 1 day should get 40% urgent clearance."""
    item = InventoryItemInput(
        name="Fresh Croissant",
        quantity=10,
        days_until_expiry=1,
        original_price=80.0,
    )
    result = classify_item(item)
    assert result.status == TriageStatus.URGENT_CLEARANCE
    assert result.recommended_discount_pct == 40
    assert "within 24 hours" in result.action_advice


def test_classify_urgent_expiry_3_days():
    """Items expiring in 2-3 days should get 30% urgent clearance."""
    item = InventoryItemInput(
        name="Greek Yogurt",
        quantity=6,
        days_until_expiry=3,
        original_price=150.0,
    )
    result = classify_item(item)
    assert result.status == TriageStatus.URGENT_CLEARANCE
    assert result.recommended_discount_pct == 30


def test_classify_near_expiry_excess_stock():
    """Items expiring in 4-7 days with >= 5 units should get 20% clearance."""
    item = InventoryItemInput(
        name="Paneer 200g",
        quantity=8,
        days_until_expiry=6,
        original_price=95.0,
    )
    result = classify_item(item)
    assert result.status == TriageStatus.URGENT_CLEARANCE
    assert result.recommended_discount_pct == 20


def test_classify_fast_moving_restock_alert():
    """Fast-moving items with <= 5 units should trigger restock alert."""
    item = InventoryItemInput(
        name="Whole Milk 1L",
        quantity=3,
        days_until_expiry=5,
        original_price=72.0,
        is_fast_moving=True,
    )
    result = classify_item(item)
    assert result.status == TriageStatus.RESTOCK_ALERT
    assert result.recommended_discount_pct == 0


def test_classify_zero_quantity_restock():
    """Zero quantity items should trigger restock alert."""
    item = InventoryItemInput(
        name="Toor Dal 1kg",
        quantity=0,
        original_price=160.0,
        is_fast_moving=True,
    )
    result = classify_item(item)
    assert result.status == TriageStatus.RESTOCK_ALERT
    assert "reorder immediately" in result.action_advice.lower()


def test_classify_dead_stock():
    """Items idle >= 21 days or >= 14 days with >= 10 units are dead stock."""
    item_25 = InventoryItemInput(
        name="Imported Olive Oil",
        quantity=4,
        original_price=850.0,
        days_idle=25,
    )
    res_25 = classify_item(item_25)
    assert res_25.status == TriageStatus.DEAD_STOCK
    assert res_25.recommended_discount_pct == 25

    item_50 = InventoryItemInput(
        name="Scented Candle",
        quantity=12,
        original_price=300.0,
        days_idle=50,
    )
    res_50 = classify_item(item_50)
    assert res_50.status == TriageStatus.DEAD_STOCK
    assert res_50.recommended_discount_pct == 35


def test_classify_healthy_stock():
    """Normal inventory with plenty of shelf life and low idle days is healthy."""
    item = InventoryItemInput(
        name="Basmati Rice 5kg",
        quantity=15,
        days_until_expiry=180,
        original_price=550.0,
        days_idle=2,
    )
    result = classify_item(item)
    assert result.status == TriageStatus.HEALTHY
    assert result.recommended_discount_pct == 0


def test_run_triage_summary_counts():
    """run_triage should return accurate aggregate counts."""
    items = [
        InventoryItemInput(name="Bread", quantity=5, days_until_expiry=1, original_price=40.0),
        InventoryItemInput(name="Milk", quantity=2, original_price=60.0, is_fast_moving=True),
        InventoryItemInput(name="Jam", quantity=10, original_price=120.0, days_idle=30),
        InventoryItemInput(name="Sugar", quantity=20, original_price=50.0, days_idle=1),
    ]
    summary, results = run_triage(items)
    assert summary.total_items == 4
    assert summary.urgent_clearance_count == 1
    assert summary.restock_alert_count == 1
    assert summary.dead_stock_count == 1
    assert summary.healthy_count == 1
    assert len(results) == 4
