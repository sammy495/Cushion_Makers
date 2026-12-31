import { z } from 'zod';

const id = z.coerce.number().int().positive();
const money = z.coerce.number().min(0).max(10_000_000);
const pricingTier = z.enum(['FIXED', 'MATERIAL_TIERED', 'CUSTOM_ESTIMATE']);
const paymentMode = z.enum(['CASH', 'UPI', 'UDHAAR']);

export const idParams = z.object({ id });
export const orderCodeParams = z.object({ code: z.string().regex(/^\d{4}$/, 'Order code must be 4 digits') });
export const scopeQuery = z.object({ scope: z.enum(['public', 'admin']).default('public') });

export const loginBody = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// ---- Vehicles ----
export const vehicleBody = z.object({
  categoryId: id,
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers and hyphens'),
  nameEn: z.string().min(2).max(120),
  nameMr: z.string().min(1).max(120),
  description: z.string().max(2000).nullable().optional(),
  imagePath: z.string().max(255).nullable().optional(),
  isActive: z.boolean().optional(),
});
export const vehicleUpdate = vehicleBody.partial();

// ---- Products ----
export const productGrade = z.object({
  name: z.string().min(1).max(60),
  priceMultiplier: z.coerce.number().min(0).max(10).default(1),
  costMultiplier: z.coerce.number().min(0).max(10).default(1),
  isDefault: z.boolean().default(false),
});
export const productMaterial = z.object({
  inventoryItemId: id,
  quantityPerUnit: z.coerce.number().min(0).max(100_000),
});
export const productBody = z.object({
  sku: z.string().min(2).max(40).regex(/^[A-Za-z0-9-]+$/, 'SKU may contain letters, numbers and hyphens only'),
  categoryId: id,
  nameEn: z.string().min(2).max(160),
  nameMr: z.string().min(1).max(160),
  description: z.string().max(4000).nullable().optional(),
  imagePath: z.string().max(255).nullable().optional(),
  pricingTier: pricingTier.optional(),
  sellingPrice: money.nullable().optional(),
  rawMaterialCost: money.optional(),
  labourCost: money.optional(),
  wastagePct: z.coerce.number().min(0).max(100).optional(),
  isInStock: z.boolean().optional(),
  isActive: z.boolean().optional(),
  vehicleIds: z.array(id).optional(),
  grades: z.array(productGrade).optional(),
  materials: z.array(productMaterial).optional(),
});
export const productUpdate = productBody.partial();

export const productQuery = z.object({
  q: z.string().max(100).optional(),
  categoryCode: z.string().max(40).optional(),
  vehicleId: id.optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'newest', 'name']).default('newest'),
  scope: z.enum(['public', 'admin']).default('public'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});

// ---- Quotations (public) ----
export const quotationBody = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,13}$/, 'Enter a valid mobile number')
    .optional()
    .nullable(),
  vehicleId: id,
  notes: z.string().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: id,
        gradeId: id.nullable().optional(),
        quantity: z.coerce.number().int().min(1).max(100),
      }),
    )
    .min(1)
    .max(50),
});

// ---- Orders (admin) ----
export const orderListQuery = z.object({
  status: z.enum(['QUOTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  paymentStatus: z.enum(['PENDING', 'PAID']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export const orderStatusBody = z.object({
  status: z.enum(['IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  paymentMode: paymentMode.optional(),
});
export const paymentBody = z.object({
  paymentStatus: z.enum(['PENDING', 'PAID']),
  paymentMode: paymentMode.optional(),
});

// ---- Inventory ----
export const inventoryBody = z.object({
  name: z.string().min(2).max(120),
  unit: z.string().min(1).max(20),
  currentStock: money,
  reorderLevel: money,
  unitCost: money,
});
export const inventoryUpdate = inventoryBody.partial();

// ---- Settings, expenses, analytics ----
export const settingsBody = z.record(z.string().max(60), z.string().max(4000));
export const expenseBody = z.object({
  category: z.string().min(2).max(60),
  description: z.string().max(300).optional().nullable(),
  amount: z.coerce.number().positive().max(10_000_000),
  expenseDate: z.coerce.date(),
});
export const rangeQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  groupBy: z.enum(['day', 'month']).default('day'),
});

export type VehicleBody = z.infer<typeof vehicleBody>;
export type VehicleUpdate = z.infer<typeof vehicleUpdate>;
export type ProductBody = z.infer<typeof productBody>;
export type ProductUpdate = z.infer<typeof productUpdate>;
export type ProductQuery = z.infer<typeof productQuery>;
export type QuotationBody = z.infer<typeof quotationBody>;
export type OrderStatusBody = z.infer<typeof orderStatusBody>;
export type PaymentBody = z.infer<typeof paymentBody>;
export type InventoryBody = z.infer<typeof inventoryBody>;
export type InventoryUpdate = z.infer<typeof inventoryUpdate>;
export type ExpenseBody = z.infer<typeof expenseBody>;
export type RangeQuery = z.infer<typeof rangeQuery>;
