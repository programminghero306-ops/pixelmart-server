// Hidden promotional coupon — never exposed in public API responses or UI copy.
export const HIDDEN_COUPON_CODE = 'TASIN6969';
export const HIDDEN_COUPON_DISCOUNT_PERCENT = 69;

export function normalizeCouponCode(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().toUpperCase();
}
