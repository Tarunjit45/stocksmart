const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(paise) {
  if (typeof paise !== 'number' || !Number.isFinite(paise)) {
    return '₹0.00';
  }
  return inrFormatter.format(paise / 100);
}

/**
 * Parses a rupees input string (up to 2 decimal places) into exact integer paise
 * without floating-point rounding drift.
 * Returns null if invalid or negative.
 */
export function rupeesToPaise(input) {
  if (input === '' || input === null || input === undefined) {
    return null;
  }
  const str = String(input).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return null;
  }
  const [whole, frac = ''] = str.split('.');
  const paddedFrac = frac.padEnd(2, '0');
  const paise = Number(whole) * 100 + Number(paddedFrac);
  return Number.isSafeInteger(paise) ? paise : null;
}

export function paiseToRupeesInput(paise) {
  if (typeof paise !== 'number' || !Number.isInteger(paise)) {
    return '';
  }
  return (paise / 100).toFixed(2);
}
