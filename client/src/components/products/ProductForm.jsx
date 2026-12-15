import { useState, useEffect } from 'react';
import Input from '../common/Input';
import Button from '../common/Button';
import {
  CATEGORIES,
  CATEGORY_SKU_META,
  validateSkuClient,
} from '../../utils/validation';
import { paiseToRupeesInput, rupeesToPaise } from '../../utils/currency';

export default function ProductForm({ initialProduct = null, onSubmit, onCancel, loading }) {
  const isEdit = Boolean(initialProduct);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [sku, setSku] = useState('');
  const [sellingPriceRupees, setSellingPriceRupees] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (initialProduct) {
      setName(initialProduct.name || '');
      setCategory(initialProduct.category || 'Electronics');
      setSku(initialProduct.sku || '');
      setSellingPriceRupees(paiseToRupeesInput(initialProduct.sellingPrice));
      setLowStockThreshold(String(initialProduct.lowStockThreshold ?? 5));
    } else {
      setName('');
      setCategory('Electronics');
      setSku('');
      setSellingPriceRupees('');
      setLowStockThreshold('5');
    }
    setErrors({});
    setServerError('');
  }, [initialProduct]);

  const validate = () => {
    const nextErrors = {};

    if (!name.trim()) {
      nextErrors.name = 'Product name is required';
    }

    const skuError = validateSkuClient(sku, category);
    if (skuError) {
      nextErrors.sku = skuError;
    }

    const paise = rupeesToPaise(sellingPriceRupees);
    if (paise === null || paise < 0) {
      nextErrors.sellingPrice = 'Enter a valid non-negative price (up to 2 decimal places)';
    }

    if (!/^\d+$/.test(String(lowStockThreshold).trim())) {
      nextErrors.lowStockThreshold = 'Threshold must be a non-negative whole number';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    const payload = {
      name: name.trim(),
      category,
      sku,
      sellingPrice: rupeesToPaise(sellingPriceRupees),
      lowStockThreshold: Number(lowStockThreshold),
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save product';
      const field = err.response?.data?.field;
      if (field === 'sku') {
        setErrors((prev) => ({ ...prev, sku: msg }));
      } else {
        setServerError(msg);
      }
    }
  };

  const meta = CATEGORY_SKU_META[category];

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {serverError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {serverError}
        </div>
      )}

      <Input
        label="Product Name"
        name="name"
        placeholder="e.g. Wireless Keyboard"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
        }}
        error={errors.name}
        required
      />

      <div>
        <label htmlFor="product-category" className="mb-1.5 block text-sm font-medium text-navy-900">
          Category <span className="text-red-600">*</span>
        </label>
        <select
          id="product-category"
          value={category}
          onChange={(e) => {
            const nextCat = e.target.value;
            setCategory(nextCat);
            if (sku) {
              const skuErr = validateSkuClient(sku, nextCat);
              setErrors((prev) => ({ ...prev, sku: skuErr }));
            }
          }}
          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat} (Prefix: {CATEGORY_SKU_META[cat].prefix} · GST: {CATEGORY_SKU_META[cat].gst}%)
            </option>
          ))}
        </select>
      </div>

      <Input
        label="SKU"
        name="sku"
        placeholder={`e.g. ${meta.prefix}-0042-3`}
        value={sku}
        onChange={(e) => {
          const val = e.target.value;
          setSku(val);
          if (errors.sku) {
            setErrors((prev) => ({ ...prev, sku: validateSkuClient(val, category) }));
          }
        }}
        onBlur={() => {
          if (sku) {
            setErrors((prev) => ({ ...prev, sku: validateSkuClient(sku, category) }));
          }
        }}
        error={errors.sku}
        helperText={`Uppercase ${meta.prefix}-NNNN-C with mod-11 check char (0-9 or X).`}
        required
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Selling Price (₹, incl. GST)"
          name="sellingPrice"
          type="number"
          step="0.01"
          min="0"
          placeholder="e.g. 150.00"
          value={sellingPriceRupees}
          onChange={(e) => {
            setSellingPriceRupees(e.target.value);
            if (errors.sellingPrice) setErrors((prev) => ({ ...prev, sellingPrice: '' }));
          }}
          error={errors.sellingPrice}
          helperText={`Includes ${meta.gst}% GST`}
          required
        />

        <Input
          label="Low-Stock Threshold"
          name="lowStockThreshold"
          type="number"
          step="1"
          min="0"
          placeholder="5"
          value={lowStockThreshold}
          onChange={(e) => {
            setLowStockThreshold(e.target.value);
            if (errors.lowStockThreshold) {
              setErrors((prev) => ({ ...prev, lowStockThreshold: '' }));
            }
          }}
          error={errors.lowStockThreshold}
          helperText="Alert when qty < threshold"
          required
        />
      </div>

      {!isEdit && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          New products start with <strong>0 quantity</strong> and <strong>₹0.00 stock value</strong>.
          Record a Stock In movement on the product details page after creation.
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          {isEdit ? 'Save Changes' : 'Create Product'}
        </Button>
      </div>
    </form>
  );
}
