-- =====================================================================
-- Santosh and Guru Auto Interiors – Analytical SQL (PostgreSQL 16)
-- =====================================================================
-- Business definitions (must match backend/src/services/analytics.service.ts):
--   Revenue        = quotation subtotal of COMPLETED orders (fixed-price lines only)
--   Gross profit   = Σ (lineTotal − materialCost − labourCost), estimate lines excluded
--   Margin %       = gross profit ÷ revenue × 100
--   Wastage cost   = materialCost × wastagePct ÷ (100 + wastagePct)
--                    (materialCost already contains wastage: raw × grade × (1 + w/100))
--
-- Run one query:     psql -h localhost -U sgai -d sgai_db -c "<paste query>"
-- Run all of them:   psql -h localhost -U sgai -d sgai_db -f database/analytical-queries.sql
-- Table names are quoted because Prisma creates them in PascalCase.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Q01  Monthly revenue and completed-order count
-- ---------------------------------------------------------------------
SELECT to_char(date_trunc('month', o."completedAt"), 'YYYY-MM') AS month,
       COUNT(*)                                                 AS completed_orders,
       SUM(q.subtotal)                                          AS revenue
FROM "Order" o
JOIN "Quotation" q ON q.id = o."quotationId"
WHERE o.status = 'COMPLETED'
GROUP BY 1
ORDER BY 1;


-- ---------------------------------------------------------------------
-- Q02  Monthly gross profit and margin
-- ---------------------------------------------------------------------
SELECT to_char(date_trunc('month', o."completedAt"), 'YYYY-MM')                     AS month,
       SUM(qi."lineTotal")                                                          AS revenue,
       SUM(qi."lineTotal" - qi."materialCost" - qi."labourCost")                    AS gross_profit,
       ROUND(100.0 * SUM(qi."lineTotal" - qi."materialCost" - qi."labourCost")
             / NULLIF(SUM(qi."lineTotal"), 0), 2)                                   AS margin_pct
FROM "Order" o
JOIN "QuotationItem" qi ON qi."quotationId" = o."quotationId"
WHERE o.status = 'COMPLETED'
  AND NOT qi."isEstimate"
GROUP BY 1
ORDER BY 1;


-- ---------------------------------------------------------------------
-- Q03  Best-selling products (top 10 by revenue)
-- ---------------------------------------------------------------------
SELECT p.sku,
       p."nameEn"                                                        AS product,
       SUM(qi.quantity)                                                  AS units_sold,
       SUM(qi."lineTotal")                                               AS revenue,
       SUM(qi."lineTotal" - qi."materialCost" - qi."labourCost")         AS gross_profit
FROM "Order" o
JOIN "QuotationItem" qi ON qi."quotationId" = o."quotationId"
JOIN "Product" p        ON p.id = qi."productId"
WHERE o.status = 'COMPLETED'
  AND NOT qi."isEstimate"
GROUP BY p.id, p.sku, p."nameEn"
ORDER BY revenue DESC
LIMIT 10;


-- ---------------------------------------------------------------------
-- Q04  Highest-revenue vehicle category
-- ---------------------------------------------------------------------
SELECT vc."nameEn"                AS vehicle_category,
       COUNT(DISTINCT o.id)       AS orders,
       SUM(q.subtotal)            AS revenue,
       ROUND(100.0 * SUM(q.subtotal)
             / NULLIF(SUM(SUM(q.subtotal)) OVER (), 0), 2) AS share_of_revenue_pct
FROM "Order" o
JOIN "Quotation" q       ON q.id = o."quotationId"
JOIN "Vehicle" v         ON v.id = q."vehicleId"
JOIN "VehicleCategory" vc ON vc.id = v."categoryId"
WHERE o.status = 'COMPLETED'
GROUP BY vc.id, vc."nameEn"
ORDER BY revenue DESC;


-- ---------------------------------------------------------------------
-- Q05  Most profitable work category (upholstery, metal, electrical, woodwork)
-- ---------------------------------------------------------------------
SELECT pc."nameEn"                                                       AS work_category,
       SUM(qi."lineTotal")                                               AS revenue,
       SUM(qi."lineTotal" - qi."materialCost" - qi."labourCost")         AS gross_profit,
       ROUND(100.0 * SUM(qi."lineTotal" - qi."materialCost" - qi."labourCost")
             / NULLIF(SUM(qi."lineTotal"), 0), 2)                        AS margin_pct
FROM "Order" o
JOIN "QuotationItem" qi  ON qi."quotationId" = o."quotationId"
JOIN "Product" p         ON p.id = qi."productId"
JOIN "ProductCategory" pc ON pc.id = p."categoryId"
WHERE o.status = 'COMPLETED'
  AND NOT qi."isEstimate"
GROUP BY pc.id, pc."nameEn"
ORDER BY gross_profit DESC;


-- ---------------------------------------------------------------------
-- Q06  Pending customer payments (Udhaar not yet settled), oldest first
-- ---------------------------------------------------------------------
SELECT o."orderCode",
       q."customerName",
       q."customerPhone",
       o."completedAt"::date                          AS completed_on,
       q.subtotal                                     AS amount_due,
       (CURRENT_DATE - o."completedAt"::date)         AS days_outstanding
FROM "Order" o
JOIN "Quotation" q ON q.id = o."quotationId"
WHERE o.status = 'COMPLETED'
  AND o."paymentStatus" = 'PENDING'
ORDER BY days_outstanding DESC;

-- Summary line for the same question:
SELECT COUNT(*)            AS pending_accounts,
       SUM(q.subtotal)     AS total_pending_udhaar
FROM "Order" o
JOIN "Quotation" q ON q.id = o."quotationId"
WHERE o.status = 'COMPLETED'
  AND o."paymentStatus" = 'PENDING';


-- ---------------------------------------------------------------------
-- Q07  Low-stock materials (current stock at or below reorder level)
-- ---------------------------------------------------------------------
SELECT name,
       unit,
       "currentStock",
       "reorderLevel",
       ("reorderLevel" - "currentStock") AS shortfall
FROM "InventoryItem"
WHERE "currentStock" <= "reorderLevel"
ORDER BY shortfall DESC;


-- ---------------------------------------------------------------------
-- Q08  Average order value (completed orders): mean and median
-- ---------------------------------------------------------------------
SELECT COUNT(*)                                                       AS completed_orders,
       ROUND(AVG(q.subtotal), 2)                                      AS average_order_value,
       ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY q.subtotal)
             ::numeric, 2)                                            AS median_order_value
FROM "Order" o
JOIN "Quotation" q ON q.id = o."quotationId"
WHERE o.status = 'COMPLETED';


-- ---------------------------------------------------------------------
-- Q09  Customer purchase frequency and repeat-customer rate
-- ---------------------------------------------------------------------
WITH per_customer AS (
    SELECT COALESCE(q."customerPhone", q."customerName") AS customer_key,
           COUNT(*)                                       AS orders,
           SUM(q.subtotal)                                AS total_spend
    FROM "Order" o
    JOIN "Quotation" q ON q.id = o."quotationId"
    WHERE o.status = 'COMPLETED'
    GROUP BY 1
)
SELECT COUNT(*)                                                         AS customers,
       ROUND(AVG(orders), 2)                                            AS avg_orders_per_customer,
       COUNT(*) FILTER (WHERE orders > 1)                               AS repeat_customers,
       ROUND(100.0 * COUNT(*) FILTER (WHERE orders > 1)
             / NULLIF(COUNT(*), 0), 1)                                  AS repeat_rate_pct
FROM per_customer;


-- ---------------------------------------------------------------------
-- Q10  Monthly revenue growth (month-on-month %)
-- ---------------------------------------------------------------------
WITH monthly AS (
    SELECT date_trunc('month', o."completedAt") AS month,
           SUM(q.subtotal)                       AS revenue
    FROM "Order" o
    JOIN "Quotation" q ON q.id = o."quotationId"
    WHERE o.status = 'COMPLETED'
    GROUP BY 1
)
SELECT to_char(month, 'YYYY-MM')                                         AS month,
       revenue,
       LAG(revenue) OVER (ORDER BY month)                                AS previous_month_revenue,
       ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY month))
             / NULLIF(LAG(revenue) OVER (ORDER BY month), 0), 2)         AS growth_pct
FROM monthly
ORDER BY month;


-- ---------------------------------------------------------------------
-- Q11  Quote-to-order conversion (how many quotes became completed jobs)
-- ---------------------------------------------------------------------
SELECT o.status,
       COUNT(*)                                    AS orders,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct,
       SUM(q.subtotal)                             AS quoted_value
FROM "Order" o
JOIN "Quotation" q ON q.id = o."quotationId"
GROUP BY o.status
ORDER BY orders DESC;


-- ---------------------------------------------------------------------
-- Q12  Payment-method mix (completed orders)
-- ---------------------------------------------------------------------
SELECT o."paymentMode"                              AS payment_mode,
       COUNT(*)                                     AS orders,
       SUM(q.subtotal)                              AS revenue,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct
FROM "Order" o
JOIN "Quotation" q ON q.id = o."quotationId"
WHERE o.status = 'COMPLETED'
GROUP BY o."paymentMode"
ORDER BY orders DESC;


-- ---------------------------------------------------------------------
-- Q13  Wastage cost by product (cost lost to the wastage buffer)
-- ---------------------------------------------------------------------
SELECT p.sku,
       p."nameEn"                                                                AS product,
       ROUND(SUM(qi."materialCost" * p."wastagePct" / (100 + p."wastagePct")), 2) AS wastage_cost,
       SUM(qi."materialCost")                                                    AS total_material_cost,
       ROUND(100.0 * SUM(qi."materialCost" * p."wastagePct" / (100 + p."wastagePct"))
             / NULLIF(SUM(qi."materialCost"), 0), 2)                             AS wastage_share_pct
FROM "Order" o
JOIN "QuotationItem" qi ON qi."quotationId" = o."quotationId"
JOIN "Product" p        ON p.id = qi."productId"
WHERE o.status = 'COMPLETED'
  AND NOT qi."isEstimate"
GROUP BY p.id, p.sku, p."nameEn"
ORDER BY wastage_cost DESC;


-- ---------------------------------------------------------------------
-- Q14  Inventory consumption by material (stock used by completed orders)
-- ---------------------------------------------------------------------
SELECT i.name                              AS material,
       i.unit,
       SUM(t.quantity)                     AS quantity_used,
       i."currentStock"                    AS stock_remaining,
       i."reorderLevel"                    AS reorder_level,
       ROUND(SUM(t.quantity) * i."unitCost", 2) AS cost_of_material_used
FROM "InventoryTransaction" t
JOIN "InventoryItem" i ON i.id = t."inventoryItemId"
WHERE t.type = 'OUT'
  AND t.reason = 'Order consumption'
GROUP BY i.id, i.name, i.unit, i."currentStock", i."reorderLevel", i."unitCost"
ORDER BY cost_of_material_used DESC;


-- ---------------------------------------------------------------------
-- Q15  Monthly net profit (gross profit minus recorded expenses)
-- ---------------------------------------------------------------------
WITH gross AS (
    SELECT date_trunc('month', o."completedAt") AS month,
           SUM(qi."lineTotal" - qi."materialCost" - qi."labourCost") AS gross_profit
    FROM "Order" o
    JOIN "QuotationItem" qi ON qi."quotationId" = o."quotationId"
    WHERE o.status = 'COMPLETED' AND NOT qi."isEstimate"
    GROUP BY 1
),
exp AS (
    SELECT date_trunc('month', e."expenseDate") AS month,
           SUM(e.amount)                         AS expenses
    FROM "BusinessExpense" e
    GROUP BY 1
)
SELECT to_char(COALESCE(g.month, x.month), 'YYYY-MM')          AS month,
       COALESCE(g.gross_profit, 0)                              AS gross_profit,
       COALESCE(x.expenses, 0)                                  AS expenses,
       COALESCE(g.gross_profit, 0) - COALESCE(x.expenses, 0)    AS net_profit
FROM gross g
FULL OUTER JOIN exp x ON x.month = g.month
ORDER BY 1;
