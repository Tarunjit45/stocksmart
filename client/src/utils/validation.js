export const CATEGORIES = ['Electronics', 'Stationery', 'Accessories', 'Other'];

export const CATEGORY_SKU_META = {
  Electronics: { prefix: 'ELE', k: 1, gst: 18 },
  Stationery: { prefix: 'STA', k: 2, gst: 12 },
  Accessories: { prefix: 'ACC', k: 3, gst: 18 },
  Other: { prefix: 'OTH', k: 4, gst: 5 },
};

const PREFIX_TO_K = {
  ELE: 1,
  STA: 2,
  ACC: 3,
  OTH: 4,
};

const SKU_REGEX = /^(ELE|STA|ACC|OTH)-(\d{4})-([0-9X])$/;

export function computeSkuCheckChar(prefix, digits) {
  const k = PREFIX_TO_K[prefix];
  if (!k || !/^\d{4}$/.test(digits)) return '';
  const sum =
    1 * Number(digits[0]) +
    2 * Number(digits[1]) +
    3 * Number(digits[2]) +
    4 * Number(digits[3]) +
    5 * k;
  const mod = sum % 11;
  return mod === 10 ? 'X' : String(mod);
}

export function validateSkuClient(sku, category) {
  if (!sku || typeof sku !== 'string') {
    return 'SKU is required';
  }
  const match = SKU_REGEX.exec(sku);
  if (!match) {
    return 'SKU must match uppercase format CAT-NNNN-C (e.g. ELE-0042-3)';
  }
  const [, prefix, digits, check] = match;
  if (category && CATEGORY_SKU_META[category]) {
    const expectedPrefix = CATEGORY_SKU_META[category].prefix;
    if (prefix !== expectedPrefix) {
      return `SKU prefix must be ${expectedPrefix} for ${category}`;
    }
  }
  const expectedCheck = computeSkuCheckChar(prefix, digits);
  if (check !== expectedCheck) {
    return `Invalid SKU check character (expected ${expectedCheck}, got ${check})`;
  }
  return '';
}

export function isValidEmail(email) {
  return /^\S+@\S+\.\S+$/.test(String(email || '').trim());
}
