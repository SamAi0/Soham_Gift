/**
 * Category-keyed bulk pricing tiers.
 * Add real per-category tiers here; categories not listed show only single price + "Get a bulk quote".
 */
export const BULK_TIERS_BY_CATEGORY = {
  // Example:
  // 'Drinkware': [
  //   { label: '1–49', min: 1, max: 49, discountPercent: 0 },
  //   { label: '50–99', min: 50, max: 99, discountPercent: 0 },
  // ],
};

export function getBulkTiersForCategory(categoryName) {
  if (!categoryName) return null;
  const key = Object.keys(BULK_TIERS_BY_CATEGORY).find(
    (k) => k.toLowerCase() === String(categoryName).toLowerCase()
  );
  return key ? BULK_TIERS_BY_CATEGORY[key] : null;
}
