# Business Analysis – Definitions Used by the API

| Term | Definition in this system |
|------|---------------------------|
| Quoted value | Sum of quotation subtotals for orders that are not yet completed or cancelled |
| Revenue | Sum of quotation subtotals (fixed-price lines) for COMPLETED orders in the period |
| Material cost | `rawMaterialCost × gradeCostMultiplier × (1 + wastagePct/100)` per unit, × quantity. Wastage is included once, here. |
| Labour cost | `labourCost` per unit, × quantity |
| Gross profit | Σ over fixed-price lines of (line total − material cost − labour cost) |
| Gross margin % | Gross profit ÷ revenue × 100 |
| Net profit | Gross profit − recorded business expenses in the same period |
| Pending udhaar | Revenue of COMPLETED Udhaar orders not yet marked PAID |
| Low stock | Current stock ≤ reorder level |

Clarifications:
- A quotation that contains estimate-only items is not counted as revenue for those lines until they are priced and completed.
- Expenses are counted by expense date; revenue and profit are counted by order completion date.
- Material cost is not counted again as an expense, so the same cost never appears twice.

Phase 3 adds the full database design write-up, ER diagram, data dictionary and the analytical SQL queries.
