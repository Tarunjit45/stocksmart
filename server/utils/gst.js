const { roundHalfUp } = require('./money');

const GST_RATES = {
  Electronics: 18,
  Stationery: 12,
  Accessories: 18,
  Other: 5,
};

function getGstRate(category) {
  const rate = GST_RATES[category];
  if (rate === undefined) {
    throw new Error(`Unsupported category for GST calculation: ${category}`);
  }
  return rate;
}

/**
 * Computes GST breakdown from a GST-inclusive line total (in integer paise).
 * taxable = roundHalfUp(lineTotal * 100 / (100 + gstRate))
 * gst = lineTotal - taxable
 * @param {number} lineTotalPaise
 * @param {string} category
 * @returns {{ lineTotal: number, taxable: number, gst: number, gstRate: number }}
 */
function calculateGstBreakdown(lineTotalPaise, category) {
  if (!Number.isInteger(lineTotalPaise) || lineTotalPaise < 0) {
    throw new Error('lineTotalPaise must be a non-negative integer');
  }
  const gstRate = getGstRate(category);
  const taxable = roundHalfUp(lineTotalPaise * 100, 100 + gstRate);
  const gst = lineTotalPaise - taxable;
  return {
    lineTotal: lineTotalPaise,
    taxable,
    gst,
    gstRate,
  };
}

module.exports = {
  GST_RATES,
  getGstRate,
  calculateGstBreakdown,
};
