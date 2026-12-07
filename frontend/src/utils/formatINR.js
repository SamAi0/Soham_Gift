/**
 * Format a number in Indian Rupee (en-IN) grouping, e.g. ₹1,23,456.00
 */
export function formatINR(amount, decimals = 2) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0.00';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
