"""Deterministic inventory triage engine.

Classifies inventory items into urgent clearance, dead stock, restock alerts,
or healthy stock without needing LLM calls.
"""

from typing import List, Tuple
from app.schemas import (
    InventoryItemInput,
    TriageItemResult,
    TriageStatus,
    TriageSummary,
)


def classify_item(item: InventoryItemInput) -> TriageItemResult:
    """Classify a single inventory item deterministically."""
    if item.quantity == 0:
        advice = (
            "Out of stock on a fast-moving staple — reorder immediately."
            if item.is_fast_moving
            else "Currently out of stock (0 units). Restock if customer demand persists."
        )
        return TriageItemResult(
            name=item.name,
            status=TriageStatus.RESTOCK_ALERT,
            recommended_discount_pct=0,
            action_advice=advice,
        )

    expiry = item.days_until_expiry

    # Perishable urgent expiry check (<= 3 days) takes top priority
    if expiry is not None and expiry <= 3:
        discount = 40 if expiry <= 1 else 30
        window_text = "within 24 hours" if expiry <= 1 else f"within {expiry} days"
        return TriageItemResult(
            name=item.name,
            status=TriageStatus.URGENT_CLEARANCE,
            recommended_discount_pct=discount,
            action_advice=(
                f"Expires {window_text} ({item.quantity} units left). "
                f"Launch a {discount}% flash clearance or combo deal today."
            ),
        )

    # Fast-moving low stock check
    if item.is_fast_moving and item.quantity <= 5:
        return TriageItemResult(
            name=item.name,
            status=TriageStatus.RESTOCK_ALERT,
            recommended_discount_pct=0,
            action_advice=(
                f"Low stock ({item.quantity} units left) on a fast-moving item. "
                "Reorder today to prevent lost sales."
            ),
        )

    # Near-expiry excess stock (4-7 days with >= 5 units)
    if expiry is not None and expiry <= 7 and item.quantity >= 5:
        return TriageItemResult(
            name=item.name,
            status=TriageStatus.URGENT_CLEARANCE,
            recommended_discount_pct=20,
            action_advice=(
                f"{item.quantity} units expire in {expiry} days. "
                "Offer 20% off or bundle with daily staples to clear before expiry."
            ),
        )

    # Slow-moving / dead stock check
    if item.days_idle >= 21 or (item.days_idle >= 14 and item.quantity >= 10):
        discount = 35 if item.days_idle >= 45 else 25
        return TriageItemResult(
            name=item.name,
            status=TriageStatus.DEAD_STOCK,
            recommended_discount_pct=discount,
            action_advice=(
                f"Idle for {item.days_idle} days ({item.quantity} units tied up). "
                f"Promote a {discount}% clearance or multi-buy offer to unlock cash flow."
            ),
        )

    return TriageItemResult(
        name=item.name,
        status=TriageStatus.HEALTHY,
        recommended_discount_pct=0,
        action_advice="Healthy stock levels and shelf life. Maintain regular pricing.",
    )


def run_triage(
    items: List[InventoryItemInput],
) -> Tuple[TriageSummary, List[TriageItemResult]]:
    """Run deterministic triage across all submitted inventory items."""
    results = [classify_item(item) for item in items]

    counts = {
        TriageStatus.URGENT_CLEARANCE: 0,
        TriageStatus.DEAD_STOCK: 0,
        TriageStatus.RESTOCK_ALERT: 0,
        TriageStatus.HEALTHY: 0,
    }
    for res in results:
        counts[res.status] += 1

    summary = TriageSummary(
        total_items=len(results),
        urgent_clearance_count=counts[TriageStatus.URGENT_CLEARANCE],
        dead_stock_count=counts[TriageStatus.DEAD_STOCK],
        restock_alert_count=counts[TriageStatus.RESTOCK_ALERT],
        healthy_count=counts[TriageStatus.HEALTHY],
    )
    return summary, results
