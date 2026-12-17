export interface LineItem {
  readonly sku: string;
  readonly unitPriceCents: number;
  readonly quantity: number;
}

export interface InvoiceRequest {
  readonly items: readonly LineItem[];
  readonly region: string;
  readonly promoCode?: string;
}

export interface InvoiceResult {
  readonly subtotalCents: number;
  readonly discountCents: number;
  readonly taxCents: number;
  readonly totalCents: number;
}

const REGION_TAX_BPS: Record<string, number> = {
  US_CA: 825,
  US_NY: 887,
  EU_DE: 1900,
  IN_KA: 1800,
  DEFAULT: 500
};

export function roundCents(value: number): number {
  return Math.floor(value);
}

export function getTaxBasisPoints(region: string): number {
  return REGION_TAX_BPS[region] ?? REGION_TAX_BPS.DEFAULT;
}

export function applyPromoDiscount(subtotalCents: number, promoCode?: string): number {
  if (!promoCode || subtotalCents <= 0) {
    return 0;
  }
  const code = promoCode.trim().toUpperCase();
  if (code === "SAVE10") {
    return roundCents((subtotalCents * 10) / 100);
  }
  if (code === "FLAT500") {
    return Math.min(subtotalCents, 500);
  }
  if (code === "WELCOME20") {
    return roundCents((subtotalCents * 20) / 100);
  }
  return 0;
}

export function calculateInvoiceTotal(request: InvoiceRequest): InvoiceResult {
  const subtotalCents = request.items.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0
  );
  const discountCents = applyPromoDiscount(subtotalCents, request.promoCode);
  const taxableCents = Math.max(0, subtotalCents - discountCents);
  const taxBps = getTaxBasisPoints(request.region);
  const taxCents = roundCents((taxableCents * taxBps) / 10000);
  const totalCents = taxableCents + taxCents;

  return {
    subtotalCents,
    discountCents,
    taxCents,
    totalCents
  };
}
