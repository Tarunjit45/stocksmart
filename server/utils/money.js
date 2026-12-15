/**
 * Exact integer half-up division: roundHalfUp(numerator, denominator).
 * Avoids floating-point rounding inaccuracies for monetary calculations in paise.
 * @param {number} numerator - Safe integer
 * @param {number} denominator - Positive safe integer
 * @returns {number} Rounded integer in paise
 */
function roundHalfUp(numerator, denominator) {
  if (!Number.isInteger(numerator)) {
    throw new Error('Numerator must be an integer');
  }
  if (!Number.isInteger(denominator) || denominator <= 0) {
    throw new Error('Denominator must be a positive integer');
  }
  const num = BigInt(numerator);
  const den = BigInt(denominator);
  if (num >= 0n) {
    return Number((num * 2n + den) / (2n * den));
  }
  return -Number(((-num) * 2n + den) / (2n * den));
}

/**
 * Formats integer paise to INR string with Indian digit grouping (e.g., ₹12,34,567.50).
 * @param {number} paise
 * @returns {string}
 */
function formatINR(paise) {
  if (!Number.isInteger(paise)) {
    return '₹0.00';
  }
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Compute weighted average unit cost in integer paise (rounded half-up for display/reference).
 * @param {number} stockValuePaise
 * @param {number} quantity
 * @returns {number}
 */
function getAverageCostPaise(stockValuePaise, quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return 0;
  }
  return roundHalfUp(stockValuePaise, quantity);
}

module.exports = {
  roundHalfUp,
  formatINR,
  getAverageCostPaise,
};
