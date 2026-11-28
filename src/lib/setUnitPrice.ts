/** Presentatie uit de actuele Shopify-setprijs, zonder eigen kortingsregels. */
export function setUnitPrice(price: number | null, lamps: number): number | null {
  if (price == null || !Number.isFinite(price) || price < 0 || !Number.isInteger(lamps) || lamps <= 1) return null;
  return Math.round((price / lamps + Number.EPSILON) * 100) / 100;
}