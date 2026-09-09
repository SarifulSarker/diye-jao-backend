// utils/menu-item-pricing.ts
import { DiscountType } from '@prisma/client';

export function calculateFinalPrice(
  price: number,
  discountType?: DiscountType | null,
  discountValue?: number | null,
): number {
  if (!discountType || discountValue == null) return price;

  if (discountType === DiscountType.FLAT) {
    return Math.max(price - discountValue, 0); // দাম ঋণাত্মক হতে দেওয়া যাবে না
  }

  // PERCENTAGE
  return price - (price * discountValue) / 100;
}
