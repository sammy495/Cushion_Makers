import { Prisma } from '@prisma/client';
import { AppError } from '../utils/AppError';

/**
 * Server-side pricing engine. The browser never supplies prices.
 *
 *   unitPrice        = sellingPrice × grade.priceMultiplier          (rounded to the rupee)
 *   materialPerUnit  = rawMaterialCost × grade.costMultiplier × (1 + wastagePct/100)
 *   labourPerUnit    = labourCost
 *   lineTotal        = unitPrice × quantity
 *   Estimate lines (no price set, or CUSTOM_ESTIMATE) contribute 0 to the fixed subtotal.
 */

const D = (v: Prisma.Decimal | number | string | null | undefined) => new Prisma.Decimal(v ?? 0);

export interface PriceableProduct {
  sellingPrice: Prisma.Decimal | null;
  pricingTier: 'FIXED' | 'MATERIAL_TIERED' | 'CUSTOM_ESTIMATE';
  rawMaterialCost: Prisma.Decimal;
  labourCost: Prisma.Decimal;
  wastagePct: Prisma.Decimal;
}

export interface GradeRule {
  id: number;
  priceMultiplier: Prisma.Decimal;
  costMultiplier: Prisma.Decimal;
}

export interface PricedLine {
  unitPrice: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
  materialCost: Prisma.Decimal;
  labourCost: Prisma.Decimal;
  isEstimate: boolean;
}

export function priceLine(product: PriceableProduct, grade: GradeRule | null, quantity: number): PricedLine {
  const priceMult = grade ? D(grade.priceMultiplier) : D(1);
  const costMult = grade ? D(grade.costMultiplier) : D(1);
  const qty = D(quantity);
  const isEstimate = product.sellingPrice === null || product.pricingTier === 'CUSTOM_ESTIMATE';

  const unitPrice = isEstimate
    ? D(0)
    : D(product.sellingPrice).mul(priceMult).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);

  const materialPerUnit = D(product.rawMaterialCost)
    .mul(costMult)
    .mul(D(1).plus(D(product.wastagePct).div(100)))
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  const labourPerUnit = D(product.labourCost);

  return {
    unitPrice,
    lineTotal: unitPrice.mul(qty),
    materialCost: materialPerUnit.mul(qty),
    labourCost: labourPerUnit.mul(qty),
    isEstimate,
  };
}

/** Picks the requested grade (must belong to the product) or the product's default grade. */
export function resolveGrade(
  grades: (GradeRule & { isDefault: boolean; name: string })[],
  requestedGradeId: number | null | undefined,
  sku: string,
): GradeRule | null {
  if (requestedGradeId != null) {
    const found = grades.find((g) => g.id === requestedGradeId);
    if (!found) throw new AppError(422, `Grade ${requestedGradeId} does not belong to product ${sku}`);
    return found;
  }
  return grades.find((g) => g.isDefault) ?? null;
}
