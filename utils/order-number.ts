/**
 * Generates a unique, human-readable order number in the format:
 * ORD-YYYYMMDD-USER_ORDER_COUNT-DAILY_ORDER_COUNT
 *
 * USER_ORDER_COUNT  = এই customer এর কততম order (all-time)
 * DAILY_ORDER_COUNT = ওই তারিখে overall কততম order (all customers মিলিয়ে)
 *
 * e.g. ORD-20250614-7-023
 */
export function generateOrderNumber(
  userOrderCount: number,
  dailyOrderCount: number,
  date: Date = new Date(),
): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  const formattedDate = `${year}${month}${day}`;

  // 3-digit padded sequence, e.g. 1 -> 001, 23 -> 023, 150 -> 150
  const dailySequence = String(dailyOrderCount).padStart(3, '0');

  return `ORD-${formattedDate}-${userOrderCount}-${dailySequence}`;
}

/**
 * Returns the start and end (00:00:00 - 23:59:59.999) of the given date.
 * Useful for querying "orders created today" style filters.
 */
export function getDayBoundaries(date: Date = new Date()): {
  startOfDay: Date;
  endOfDay: Date;
} {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  return { startOfDay, endOfDay };
}
