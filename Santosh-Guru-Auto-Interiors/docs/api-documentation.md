# API Documentation (Phase 2)

Base URL: `http://localhost:4000/api`. All bodies are JSON unless stated. Errors use the shape `{ "error": "message", "details": ... }`.

Authentication: `Authorization: Bearer <token>` from `POST /auth/login`. Tokens expire after `JWT_EXPIRES_IN` (default 8 hours).

| Method | Path | Access | Purpose |
|--------|------|--------|---------|
| GET | `/health` | Public | API and database status |
| POST | `/auth/login` | Public | Owner login, returns JWT |
| POST | `/auth/logout` | Public | Client discards its token |
| GET | `/auth/me` | Owner | Current user |
| GET | `/categories` | Public | Vehicle and product categories |
| GET | `/inventory-options` | Owner | Inventory names for product forms |
| GET | `/vehicles` | Public (`?scope=admin` for owner, includes inactive) | Vehicle list |
| GET | `/vehicles/:id` | Public (inactive: owner only) | Vehicle with compatible products |
| POST | `/vehicles` | Owner | Add vehicle |
| PUT | `/vehicles/:id` | Owner | Edit vehicle |
| DELETE | `/vehicles/:id` | Owner | Delete, or disable if used in quotations |
| GET | `/products` | Public | Search: `q`, `categoryCode`, `vehicleId`, `minPrice`, `maxPrice`, `inStock=true`, `sort=price_asc\|price_desc\|newest\|name`, `page`, `pageSize` |
| GET | `/products/:id` | Public | Product detail with grades and materials |
| POST | `/products` | Owner | Add product (with `vehicleIds`, `grades`, `materials`) |
| PUT | `/products/:id` | Owner | Edit product; arrays replace the existing set when sent |
| DELETE | `/products/:id` | Owner | Delete, or disable if used in quotations |
| POST | `/quotations` | Public | Create quotation. Body: `customerName`, `customerPhone?`, `vehicleId`, `notes?`, `items[{productId, gradeId?, quantity}]`. Returns the quotation and its 4-digit `order.orderCode`. Prices are computed by the server. |
| GET | `/quotations` | Owner | Recent quotations |
| GET | `/quotations/:id` | Owner | Quotation with lines |
| GET | `/orders` | Owner | Orders. Filters: `status`, `paymentStatus`, `page`, `pageSize` |
| GET | `/orders/code/:code` | Owner | POS lookup by 4-digit code |
| PUT | `/orders/:id/status` | Owner | Body: `{ "status": "IN_PROGRESS" \| "COMPLETED" \| "CANCELLED", "paymentMode"?: "CASH" \| "UPI" \| "UDHAAR" }`. Completing requires `paymentMode`, records payment and deducts materials in one transaction. |
| PUT | `/orders/:id/payment` | Owner | Body: `{ "paymentStatus": "PAID" \| "PENDING", "paymentMode"? }`. Settles or reopens Udhaar after completion. |
| GET | `/inventory` | Owner | Stock levels with `lowStock` flag |
| POST | `/inventory` | Owner | Add material (opening stock is logged) |
| PUT | `/inventory/:id` | Owner | Edit; a change in `currentStock` is logged as an IN/OUT adjustment |
| GET | `/analytics/overview` | Owner | `?from=&to=` KPIs: revenue, gross profit, expenses, net profit, margin, orders, pending udhaar, low stock |
| GET | `/analytics/revenue` | Owner | Revenue series, `groupBy=day\|month` |
| GET | `/analytics/profit` | Owner | Gross profit and margin series |
| GET | `/analytics/products` | Owner | Product-wise sales and profit |
| GET | `/analytics/inventory` | Owner | Stock used in the period, per material |
| GET | `/settings` | Public | Business settings (phone, address, hours, `pricesVisible`, …) |
| PUT | `/settings` | Owner | Update whitelisted keys only (unknown keys return 422) |
| GET | `/expenses` | Owner | Recorded business expenses |
| POST | `/expenses` | Owner | Record an expense (`category`, `amount`, `expenseDate`, `description?`) |
| POST | `/uploads/:category` | Owner | Multipart upload, field `file`. Categories: `vehicles`, `products`, `services`, `owners`, `logo`. JPEG/PNG/WebP, max `MAX_UPLOAD_MB`. Returns `{ path }`. |

## Status codes used

| Code | Meaning |
|------|---------|
| 200 / 201 | Success / created |
| 400 | Validation error (see `details`) or bad upload |
| 401 | Missing, invalid or expired login |
| 403 | Logged in but not allowed |
| 404 | Not found, or inactive product/vehicle for the public |
| 409 | Duplicate value, already completed/cancelled, or insufficient stock |
| 422 | Business rule failed (incompatible product, grade not on product, missing payment mode) |
| 500 | Unexpected server error (details are logged on the server, not sent to the client) |

## Business rules enforced by the server

1. Prices come only from the database. Any price sent by the browser is ignored.
2. A product must be compatible with the selected vehicle.
3. Products with no price, or the CUSTOM_ESTIMATE tier, are flagged as estimates and excluded from the fixed subtotal.
4. Public prices are hidden until the owner sets `pricesVisible` to `true`.
5. Order codes are unique 4-digit codes.
6. Completing an order deducts `quantityPerUnit × quantity × (1 + wastage%)` from stock. If any material is short, nothing is changed.
7. Completed or cancelled orders cannot change status again.
8. Products and vehicles used in past quotations are disabled, not deleted.
