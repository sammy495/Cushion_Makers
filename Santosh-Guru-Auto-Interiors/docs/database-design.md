# Database Design

Santosh and Guru Auto Interiors – PostgreSQL 16 schema, managed by Prisma 6.

This document describes the database for a business analyst. Everything here was generated from, or checked against, the live database in `sgai_db`. The schema SQL is in `database/schema.sql`, and the analytical queries are in `database/analytical-queries.sql`.

---

## 1. Business context in one paragraph

Customers bring in a vehicle and ask for interior work: seat covers, roof hoods, bumpers, LED lighting, flooring. The workshop prices the work from its catalogue, issues a quotation with a 4-digit code, and later completes the job. Completion uses material from stock and records how the customer paid (cash, UPI, or Udhaar credit). The owner needs to know revenue, profit, what is owed, what is running low, and which work pays best.

## 2. Entity-relationship diagram

```mermaid
erDiagram
    VehicleCategory ||--o{ Vehicle : groups
    Vehicle ||--o{ ProductVehicle : "compatible with"
    Product ||--o{ ProductVehicle : "fits"
    ProductCategory ||--o{ Product : classifies
    Product ||--o{ MaterialGrade : offers
    Product ||--o{ ProductMaterial : "uses"
    InventoryItem ||--o{ ProductMaterial : "supplies"
    InventoryItem ||--o{ InventoryTransaction : "moves"
    Customer ||--o{ Quotation : requests
    Vehicle ||--o{ Quotation : "quoted for"
    Quotation ||--|{ QuotationItem : contains
    Product ||--o{ QuotationItem : "priced as"
    MaterialGrade o|--o{ QuotationItem : "grade chosen"
    Quotation ||--|| Order : "becomes"
    Order ||--o{ InventoryTransaction : "consumes stock"
    User {
        int id PK
        string email UK
        string role
    }
    SiteSetting {
        string key PK
        string value
    }
    BusinessExpense {
        int id PK
        string category
        decimal amount
        datetime expenseDate
    }
```

Reading the diagram: a **Quotation** is the price a customer was given. Its **Order** is the job the workshop carries out. Each completed Order creates stock movements in **InventoryTransaction**. **User**, **SiteSetting** and **BusinessExpense** stand alone.

## 3. Table catalogue

There are 16 tables.

| Table | Purpose |
|---|---|
| `SiteSetting` | Key/value business settings (phone, WhatsApp, hours, public price switch). Written only through the whitelisted settings API. |
| `User` | Owner and staff login accounts. Passwords stored as bcrypt hashes only. |
| `VehicleCategory` | The four customer vehicle groups: two-wheelers, auto-rickshaws, tempo/vans, four-wheelers. |
| `Vehicle` | Example vehicles that customers select (TVS Jupiter, Bajaj RE Auto, etc.). Admin can add more. |
| `ProductCategory` | Work categories: upholstery, metal, electrical, woodwork and other customisation. |
| `Product` | Customisable services and products the workshop sells or installs. Holds the price and cost inputs for the pricing engine. |
| `ProductVehicle` | Junction table: which products fit which vehicles (many-to-many). |
| `MaterialGrade` | Quality grades for a product (Standard, Premium, Heavy-Duty). Each grade has a price and cost multiplier. |
| `InventoryItem` | Raw materials in stock: rexine, fabric, foam, pipe, LED parts. Holds stock level and reorder level. |
| `ProductMaterial` | Bill of materials: how much of each material one unit of a product uses. |
| `Customer` | Repeat customers, identified by mobile number. Optional link from a quotation. |
| `Quotation` | A price estimate requested by a customer for one vehicle. Totals are calculated by the server and stored as a snapshot. |
| `QuotationItem` | One product line of a quotation, with the price and cost snapshot taken at quote time. |
| `Order` | The workshop job created with each quotation. Carries the 4-digit code, status, payment and completion date. |
| `InventoryTransaction` | Stock ledger: every IN and OUT movement, linked to the order that caused it. Audit trail for stock. |
| `BusinessExpense` | Recorded running costs (rent, electricity, transport). Used for net profit. |

## 4. Main business flow and the data it writes

| Step | Action | Tables written |
|---|---|---|
| 1 | Customer picks a vehicle and products | none (read only) |
| 2 | Quotation requested | `Customer` (upsert by phone), `Quotation`, `QuotationItem`, `Order` (status QUOTED, with the 4-digit code) |
| 3 | Owner looks up the code at POS | none (read only) |
| 4 | Owner completes the job with a payment mode | `Order` (COMPLETED, payment, `completedAt`), `InventoryItem` (stock reduced), `InventoryTransaction` (OUT rows) |
| 5 | Udhaar customer pays later | `Order` (paymentStatus PAID, amountPaid) |
| 6 | Owner records a running cost | `BusinessExpense` |
| 7 | Owner adjusts stock by hand | `InventoryItem`, `InventoryTransaction` (IN/OUT, reason "Manual stock adjustment") |

Steps 2 and 4 run inside database transactions. If any part fails, nothing is written. For example, a completion short of material changes neither the order nor the stock.

## 5. Data dictionary

Every column in the live database, with type, nullability, default and key. The types are the ones PostgreSQL reports (see Section 7 for why money is `DECIMAL`).

| Table | Column | Type | Null | Default | Key / constraint | Description |
|---|---|---|---|---|---|---|
| BusinessExpense | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| BusinessExpense | category | TEXT | no |  |  | Expense category, e.g. Rent, Electricity, Transport. |
| BusinessExpense | description | TEXT | yes |  |  | Free-text note for the expense. |
| BusinessExpense | amount | DECIMAL(12,2) | no |  |  | Amount in rupees. |
| BusinessExpense | expenseDate | TIMESTAMP(3) | no |  |  | Date the expense was incurred. Used for period reporting. |
| BusinessExpense | createdAt | TIMESTAMP(3) | no | CURRENT_TIMESTAMP |  | When the record was created. |
| Customer | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| Customer | name | TEXT | no |  |  | Name of the material or customer. |
| Customer | phone | TEXT | yes |  |  | Mobile number, unique. Used to recognise repeat customers. |
| Customer | createdAt | TIMESTAMP(3) | no | CURRENT_TIMESTAMP |  | When the record was created. |
| InventoryItem | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| InventoryItem | name | TEXT | no |  |  | Name of the material or customer. |
| InventoryItem | unit | TEXT | no |  |  | Unit of measure (meters, kg, units, sheets). |
| InventoryItem | currentStock | DECIMAL(12,2) | no | 0 |  | Quantity on hand. Reduced by completed orders. |
| InventoryItem | reorderLevel | DECIMAL(12,2) | no | 0 |  | Stock level at which a low-stock alert is raised. |
| InventoryItem | unitCost | DECIMAL(12,2) | no | 0 |  | Purchase cost per unit (₹). |
| InventoryTransaction | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| InventoryTransaction | inventoryItemId | INTEGER | no |  | FK → InventoryItem | Foreign key to InventoryItem affected by the movement. |
| InventoryTransaction | type | InventoryTxType | no |  |  | IN (stock added) or OUT (stock used or adjusted down). |
| InventoryTransaction | quantity | DECIMAL(12,2) | no |  |  | Amount moved (in the inventory item unit). |
| InventoryTransaction | reason | TEXT | no |  |  | Why the movement happened: Order consumption, Opening stock, Manual stock adjustment. |
| InventoryTransaction | orderId | INTEGER | yes |  | FK → Order | Foreign key to the Order that caused the movement (NULL for manual changes). |
| InventoryTransaction | createdAt | TIMESTAMP(3) | no | CURRENT_TIMESTAMP |  | When the record was created. |
| MaterialGrade | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| MaterialGrade | productId | INTEGER | no |  | FK → Product | Foreign key to Product. |
| MaterialGrade | name | TEXT | no |  |  | Name of the material or customer. |
| MaterialGrade | priceMultiplier | DECIMAL(6,3) | no | 1 |  | Multiplier applied to sellingPrice for this grade. |
| MaterialGrade | costMultiplier | DECIMAL(6,3) | no | 1 |  | Multiplier applied to raw material cost for this grade. |
| MaterialGrade | isDefault | BOOLEAN | no | false |  | Grade used when the customer does not choose one. |
| Order | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| Order | orderCode | CHAR(4) | no |  |  | 4-digit code the customer quotes at the workshop. Unique. |
| Order | quotationId | INTEGER | no |  | FK → Quotation | Foreign key to Quotation. |
| Order | status | OrderStatus | no | 'QUOTED'::"OrderStatus" |  | QUOTED, IN_PROGRESS, COMPLETED or CANCELLED. |
| Order | paymentMode | PaymentMode | yes |  |  | CASH, UPI or UDHAAR (credit). NULL until completed. |
| Order | paymentStatus | PaymentStatus | no | 'PENDING'::"PaymentStatus" |  | PENDING or PAID. Udhaar starts as PENDING. |
| Order | amountPaid | DECIMAL(12,2) | no | 0 |  | Amount received (₹). Set to the subtotal when paid. |
| Order | completedAt | TIMESTAMP(3) | yes |  |  | When the job was completed. Revenue is counted on this date. |
| Order | createdAt | TIMESTAMP(3) | no | CURRENT_TIMESTAMP |  | When the record was created. |
| Order | updatedAt | TIMESTAMP(3) | no |  |  | When the record last changed (set by Prisma). |
| Product | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| Product | sku | TEXT | no |  |  | Stock keeping unit: unique product code (e.g. DEMO-SC-001). |
| Product | categoryId | INTEGER | no |  | FK → ProductCategory | Foreign key to the category of this record. |
| Product | nameEn | TEXT | no |  |  | Name in English. |
| Product | nameMr | TEXT | no |  |  | Name in Marathi (Devanagari). |
| Product | description | TEXT | yes |  |  | Free-text note for the expense. |
| Product | imagePath | TEXT | yes |  |  | Public path of the stored photo (e.g. /uploads/products/...). The file itself is on disk. |
| Product | pricingTier | PricingTier | no | 'FIXED'::"PricingTier" |  | FIXED, MATERIAL_TIERED or CUSTOM_ESTIMATE. CUSTOM_ESTIMATE is never priced online. |
| Product | sellingPrice | DECIMAL(12,2) | yes |  |  | Customer price before grade multiplier. NULL means no fixed price (estimate). |
| Product | rawMaterialCost | DECIMAL(12,2) | no | 0 |  | Raw material cost per unit at standard grade (₹). |
| Product | labourCost | DECIMAL(12,2) | no | 0 |  | Labour cost for the whole line (₹). |
| Product | wastagePct | DECIMAL(5,2) | no | 0 |  | Material wastage buffer in percent (e.g. 8 = 8%). |
| Product | isInStock | BOOLEAN | no | true |  | Availability flag shown to customers. |
| Product | isActive | BOOLEAN | no | true |  | false hides the record from customers without deleting history. |
| Product | createdAt | TIMESTAMP(3) | no | CURRENT_TIMESTAMP |  | When the record was created. |
| Product | updatedAt | TIMESTAMP(3) | no |  |  | When the record last changed (set by Prisma). |
| ProductCategory | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| ProductCategory | code | TEXT | no |  |  | Short business code, unique (e.g. UPHOLSTERY, 2W). |
| ProductCategory | nameEn | TEXT | no |  |  | Name in English. |
| ProductCategory | nameMr | TEXT | no |  |  | Name in Marathi (Devanagari). |
| ProductMaterial | productId | INTEGER | no |  | FK → Product, PK | Foreign key to Product. |
| ProductMaterial | inventoryItemId | INTEGER | no |  | FK → InventoryItem, PK | Foreign key to InventoryItem affected by the movement. |
| ProductMaterial | quantityPerUnit | DECIMAL(10,3) | no |  |  | Amount of this material used per unit of product. |
| ProductVehicle | productId | INTEGER | no |  | FK → Product, PK | Foreign key to Product. |
| ProductVehicle | vehicleId | INTEGER | no |  | FK → Vehicle, PK | Foreign key to Vehicle. |
| Quotation | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| Quotation | customerId | INTEGER | yes |  | FK → Customer | Optional foreign key to Customer. |
| Quotation | customerName | TEXT | no |  |  | Customer name as entered on the quotation (kept as a snapshot). |
| Quotation | customerPhone | TEXT | yes |  |  | Customer mobile as entered on the quotation. |
| Quotation | vehicleId | INTEGER | no |  | FK → Vehicle | Foreign key to Vehicle. |
| Quotation | notes | TEXT | yes |  |  | Free-text remarks from the customer or owner. |
| Quotation | subtotal | DECIMAL(12,2) | no | 0 |  | Sum of fixed-price line totals (₹). Estimate lines are excluded. This is the revenue figure. |
| Quotation | hasEstimateItems | BOOLEAN | no | false |  | true if any line needs inspection before the final price. |
| Quotation | createdAt | TIMESTAMP(3) | no | CURRENT_TIMESTAMP |  | When the record was created. |
| QuotationItem | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| QuotationItem | quotationId | INTEGER | no |  | FK → Quotation | Foreign key to Quotation. |
| QuotationItem | productId | INTEGER | no |  | FK → Product | Foreign key to Product. |
| QuotationItem | gradeId | INTEGER | yes |  | FK → MaterialGrade | Foreign key to MaterialGrade chosen for this line (NULL if none). |
| QuotationItem | quantity | INTEGER | no |  |  | Amount moved (in the inventory item unit). |
| QuotationItem | unitPrice | DECIMAL(12,2) | no | 0 |  | Price per unit at quote time (₹), stored so later price changes do not alter history. |
| QuotationItem | lineTotal | DECIMAL(12,2) | no | 0 |  | unitPrice × quantity (₹). |
| QuotationItem | materialCost | DECIMAL(12,2) | no | 0 |  | Material cost for the whole line, including wastage (₹). |
| QuotationItem | labourCost | DECIMAL(12,2) | no | 0 |  | Labour cost for the whole line (₹). |
| QuotationItem | isEstimate | BOOLEAN | no | false |  | true if the line has no fixed price. Excluded from revenue and profit. |
| SiteSetting | key | TEXT | no |  | PK | Setting name (primary key). |
| SiteSetting | value | TEXT | no |  |  | Setting value, stored as text. |
| SiteSetting | updatedAt | TIMESTAMP(3) | no |  |  | When the record last changed (set by Prisma). |
| User | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| User | email | TEXT | no |  |  | Login email, unique. |
| User | passwordHash | TEXT | no |  |  | bcrypt hash of the password. Never the plain password. |
| User | name | TEXT | no |  |  | Name of the material or customer. |
| User | role | Role | no | 'ADMIN'::"Role" |  | ADMIN or STAFF. Only ADMIN can use owner endpoints today. |
| User | createdAt | TIMESTAMP(3) | no | CURRENT_TIMESTAMP |  | When the record was created. |
| Vehicle | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| Vehicle | categoryId | INTEGER | no |  | FK → VehicleCategory | Foreign key to the category of this record. |
| Vehicle | slug | TEXT | no |  |  | URL-friendly unique identifier, e.g. tvs-jupiter. |
| Vehicle | nameEn | TEXT | no |  |  | Name in English. |
| Vehicle | nameMr | TEXT | no |  |  | Name in Marathi (Devanagari). |
| Vehicle | description | TEXT | yes |  |  | Free-text note for the expense. |
| Vehicle | imagePath | TEXT | yes |  |  | Public path of the stored photo (e.g. /uploads/products/...). The file itself is on disk. |
| Vehicle | isActive | BOOLEAN | no | true |  | false hides the record from customers without deleting history. |
| Vehicle | createdAt | TIMESTAMP(3) | no | CURRENT_TIMESTAMP |  | When the record was created. |
| VehicleCategory | id | INTEGER | no | autoincrement | PK | Primary key (auto-increment). |
| VehicleCategory | code | TEXT | no |  |  | Short business code, unique (e.g. UPHOLSTERY, 2W). |
| VehicleCategory | nameEn | TEXT | no |  |  | Name in English. |
| VehicleCategory | nameMr | TEXT | no |  |  | Name in Marathi (Devanagari). |
| VehicleCategory | sortOrder | INTEGER | no | 0 |  | Display order in menus. |

## 6. Keys, relationships and indexes

- **Primary keys:** `id` (auto-increment) on every table, except `SiteSetting` (keyed by `key`) and the junction tables `ProductVehicle` and `ProductMaterial` (composite keys).
- **Unique constraints:** `User.email`, `VehicleCategory.code`, `ProductCategory.code`, `Vehicle.slug`, `Product.sku`, `InventoryItem.name`, `Customer.phone`, `Order.orderCode`, `Order.quotationId` (one order per quotation), `MaterialGrade(productId, name)`.
- **Foreign keys with deliberate delete rules:**
  - `Quotation.vehicleId`, `QuotationItem.productId`, `Product.categoryId`: RESTRICT. A vehicle or product that has been quoted cannot be hard-deleted. The API disables it instead.
  - `QuotationItem.quotationId`, `Order.quotationId`, `ProductVehicle`, `MaterialGrade`, `ProductMaterial` (product side): CASCADE. Deleting a quotation removes its lines and order.
  - `QuotationItem.gradeId`: SET NULL. If a grade is removed, the historic line keeps its price snapshot.
  - `Quotation.customerId`: SET NULL.
  - `InventoryTransaction.orderId`: SET NULL, so the stock ledger survives.
- **Indexes:** foreign-key columns used in joins (`Vehicle.categoryId`, `Product.categoryId`, `Quotation.customerId`, `Quotation.vehicleId`, `QuotationItem.quotationId`, `InventoryTransaction.inventoryItemId`), plus `Order.status` (filtered constantly by the POS) and `BusinessExpense.expenseDate` (period reports).

## 7. Data types and why

- **Money and quantities are `DECIMAL`, never floating point.** `0.1 + 0.2` is not exactly `0.3` in binary floating point, and a rounding error in a price or stock figure compounds across thousands of rows. `DECIMAL(12,2)` stores exact rupee-and-paise values.
- **Multipliers use `DECIMAL(6,3)`**, enough for 1.250 and 1.400.
- **Wastage uses `DECIMAL(5,2)`**, so 12.50% is representable.
- **Order codes are `CHAR(4)`**, so codes always have four characters.
- **Timestamps are `TIMESTAMP(3)`**, millisecond precision, stored without a timezone. The business is in one timezone, and reports bucket by the date part.

## 8. Normalisation

The core tables are in **third normal form (3NF)**: each non-key column depends on the key, the whole key, and nothing but the key.

- `Product` holds product facts only. Vehicle fit lives in `ProductVehicle`, so a product can fit many vehicles without repeating its name.
- `Product` → `ProductMaterial` → `InventoryItem` is a bill of materials. Changing a material's cost does not require editing every product.
- Categories are separate tables, so a category name is stored once.

### Deliberate denormalisations (and why they are correct here)

A quotation stores **snapshots**: `QuotationItem.unitPrice`, `lineTotal`, `materialCost` and `labourCost`, plus `Quotation.subtotal` and `customerName`. These repeat data already held in `Product`. That is intentional:

- A product's price can change next month. A quotation from last month must still show the price the customer was given, or revenue and profit history would silently change.
- `Quotation.subtotal` is a stored total, so revenue reports do not re-add every line each time. The API recalculates it only when the quote is created.

The trade-off: if a snapshot were wrong, it would stay wrong. The pricing rules are therefore kept in one server module (`pricing.service.ts`), and the 40-test suite checks the arithmetic.

## 9. Business rules enforced in the database or by the API

| Rule | Where enforced |
|---|---|
| A vehicle and a product must be compatible before quoting | API (`quotations.controller.ts`), via `ProductVehicle` |
| Order codes are unique 4-digit codes | Database unique constraint on `Order.orderCode`, plus retry logic in `orderCode.service.ts` |
| One order per quotation | Database unique constraint on `Order.quotationId` |
| Completing needs a payment mode | API validation |
| A completed or cancelled order cannot change status | API transaction check |
| Stock never goes negative from a completion | API check inside the transaction, rolled back on failure |
| Wastage is counted once, in material cost | Pricing service formula, checked by test |
| Public prices hidden until the owner enables them | API (`pricesVisible` setting) |
| Products and vehicles with history are disabled, not deleted | API (`isActive` flag) |

## 10. Analytical queries

The 15 queries in `database/analytical-queries.sql` answer the owner's questions. Each was run against the live database. Business definitions match the API's analytics service exactly, so the SQL and the dashboard agree.

| # | Question | Key tables |
|---|---|---|
| Q01 | Monthly revenue and completed-order count | Order, Quotation |
| Q02 | Monthly gross profit and margin | Order, QuotationItem |
| Q03 | Best-selling products | QuotationItem, Product |
| Q04 | Highest-revenue vehicle category | Quotation, Vehicle, VehicleCategory |
| Q05 | Most profitable work category | QuotationItem, Product, ProductCategory |
| Q06 | Pending customer payments (Udhaar), oldest first | Order, Quotation |
| Q07 | Low-stock materials | InventoryItem |
| Q08 | Average and median order value | Order, Quotation |
| Q09 | Customer purchase frequency and repeat rate | Order, Quotation |
| Q10 | Month-on-month revenue growth | Order, Quotation |
| Q11 | Quote-to-order conversion | Order, Quotation |
| Q12 | Payment-method mix | Order, Quotation |
| Q13 | Wastage cost by product | QuotationItem, Product |
| Q14 | Inventory consumption by material | InventoryTransaction, InventoryItem |
| Q15 | Monthly net profit (gross profit less expenses) | Order, QuotationItem, BusinessExpense |

### Cross-check with the API

The SQL and the API were checked against the same database. For all completed orders:

| Measure | SQL (Q01/Q02) | API `/analytics/overview` |
|---|---|---|
| Revenue | 35,600.00 | 35,600 |
| Gross profit | 13,328.00 | 13,328 |
| Expenses | 4,000.00 | 4,000 |
| Net profit | 9,328.00 | 9,328 |

### Example findings from the sample data

The sample data is a test dataset of eight completed jobs, not real trading. The findings show what the queries reveal:

- **Electrical work earns the highest margin** (42%), while upholstery earns the most revenue. An owner might promote LED work.
- **Waterproof roof hoods carry the most wastage cost** (₹720, about 11% of their material cost). A tighter wastage buffer or better fabric yield would recover money.
- **Waterproof Fabric and MS Pipe are below their reorder level**, so the owner should reorder before the next job.
- **Half of completed jobs were paid on Udhaar credit (4 of 8).** In the test data the credits were settled afterwards, so Q06 shows nothing owed. With live data, Q06 lists each unpaid account and how many days it has been outstanding.

## 11. Known limitations

- **Expenses are a single flat list.** There is no expense category budget or recurring-expense schedule.
- **Customers are identified by phone number only.** Two people sharing a number are treated as one customer.
- **Quotation and Order are separate tables.** This keeps the price history separate from the job, but it means two rows per customer request.
- **No historical snapshot of product descriptions or images.** Only prices and costs are frozen per quote.
- **Timezone:** timestamps are stored without a timezone. This is fine for a single-site business, but it would need changing for multiple branches.

## 12. Files

| File | What it is |
|---|---|
| `backend/prisma/schema.prisma` | Source of truth for the schema |
| `backend/prisma/migrations/0001_init/migration.sql` | SQL that creates the schema |
| `database/schema.sql` | Schema dump from the live database (`pg_dump --schema-only`) |
| `database/analytical-queries.sql` | The 15 analytical queries, runnable as one file |
| `docs/database-design.md` | This document |
