const CATEGORY_MAP = {
  Electronics: { prefix: 'ELE', k: 1 },
  Stationery: { prefix: 'STA', k: 2 },
  Accessories: { prefix: 'ACC', k: 3 },
  Other: { prefix: 'OTH', k: 4 },
};

const PREFIX_TO_K = {
  ELE: 1,
  STA: 2,
  ACC: 3,
  OTH: 4,
};

const PREFIX_TO_CATEGORY = {
  ELE: 'Electronics',
  STA: 'Stationery',
  ACC: 'Accessories',
  OTH: 'Other',
};

const SKU_REGEX = /^(ELE|STA|ACC|OTH)-(\d{4})-([0-9X])$/;

function computeSkuCheckChar(prefix, digits) {
  const k = PREFIX_TO_K[prefix];
  if (!k) {
    throw new Error(`Unsupported SKU prefix: ${prefix}`);
  }
  if (!/^\d{4}$/.test(digits)) {
    throw new Error(`SKU digits must be exactly 4 numeric digits: ${digits}`);
  }
  const d1 = Number(digits[0]);
  const d2 = Number(digits[1]);
  const d3 = Number(digits[2]);
  const d4 = Number(digits[3]);

  const sum = 1 * d1 + 2 * d2 + 3 * d3 + 4 * d4 + 5 * k;
  const check = sum % 11;
  return check === 10 ? 'X' : String(check);
}

/**
 * Validates SKU format, case consistency, category prefix match (when category is given),
 * and weighted mod-11 check character.
 * @param {string} sku
 * @param {string} [category]
 * @returns {{ valid: boolean, error?: string, prefix?: string, digits?: string, checkChar?: string, inferredCategory?: string }}
 */
function validateSku(sku, category) {
  if (typeof sku !== 'string' || sku.length === 0) {
    return { valid: false, error: 'SKU is required' };
  }

  // Case consistency and exact format check (no leading/trailing whitespace or lowercase)
  const match = SKU_REGEX.exec(sku);
  if (!match) {
    return {
      valid: false,
      error: 'SKU must match uppercase format CAT-NNNN-C (e.g. ELE-0042-3)',
    };
  }

  const [, prefix, digits, providedCheck] = match;
  const inferredCategory = PREFIX_TO_CATEGORY[prefix];

  if (category && CATEGORY_MAP[category]) {
    const expectedPrefix = CATEGORY_MAP[category].prefix;
    if (prefix !== expectedPrefix) {
      return {
        valid: false,
        error: `SKU prefix ${prefix} does not match category ${category} (expected ${expectedPrefix})`,
      };
    }
  }

  const expectedCheck = computeSkuCheckChar(prefix, digits);
  if (providedCheck !== expectedCheck) {
    return {
      valid: false,
      error: `Invalid SKU check character: expected ${expectedCheck}, got ${providedCheck}`,
    };
  }

  return {
    valid: true,
    prefix,
    digits,
    checkChar: providedCheck,
    inferredCategory,
  };
}

module.exports = {
  CATEGORY_MAP,
  PREFIX_TO_K,
  PREFIX_TO_CATEGORY,
  SKU_REGEX,
  computeSkuCheckChar,
  validateSku,
};
