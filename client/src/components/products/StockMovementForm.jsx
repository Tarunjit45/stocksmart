import { useState } from 'react';
import Input from '../common/Input';
import Button from '../common/Button';
import { formatINR, rupeesToPaise } from '../../utils/currency';
import { CATEGORY_SKU_META } from '../../utils/validation';

const MOVEMENT_OPTIONS = [
  { value: 'in', label: 'Stock In' },
  { value: 'sale', label: 'Record Sale' },
  { value: 'adjustment', label: 'Adjustment' },
];

export default function StockMovementForm({ product, onSubmit, loading }) {
  const [type, setType] = useState('in');
  const [quantity, setQuantity] = useState('');
  const [unitCostRupees, setUnitCostRupees] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const gstRate = CATEGORY_SKU_META[product.category]?.gst ?? 18;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const qtyTrimmed = String(quantity).trim();
    if (!/^-?\d+$/.test(qtyTrimmed)) {
      setError('Quantity must be a whole integer');
      return;
    }

    const parsedQty = Number(qtyTrimmed);
    if (parsedQty === 0) {
      setError('Quantity cannot be zero');
      return;
    }

    if ((type === 'in' || type === 'sale') && parsedQty < 0) {
      setError(`Quantity must be positive for ${type === 'in' ? 'Stock In' : 'Sale'}`);
      return;
    }

    if (type === 'sale' && parsedQty > product.quantity) {
      setError(`Insufficient stock. Available quantity: ${product.quantity}`);
      return;
    }

    if (type === 'adjustment' && parsedQty < 0 && -parsedQty > product.quantity) {
      setError(`Insufficient stock. Available quantity: ${product.quantity}`);
      return;
    }

    const payload = {
      type,
      quantity: parsedQty,
      note: note.trim() || undefined,
    };

    if (type === 'in') {
      const unitCostPaise = rupeesToPaise(unitCostRupees);
      if (unitCostPaise === null || unitCostPaise < 0) {
        setError('Enter a valid non-negative unit cost in rupees (up to 2 decimals)');
        return;
      }
      payload.unitCost = unitCostPaise;
    }

    try {
      await onSubmit(payload);
      setQuantity('');
      setUnitCostRupees('');
      setNote('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record movement');
    }
  };

  const parsedPreviewQty = /^-?\d+$/.test(String(quantity).trim()) ? Number(quantity) : 0;
  const previewCostPaise = type === 'in' ? rupeesToPaise(unitCostRupees) : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-100 p-1">
        {MOVEMENT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => {
              setType(opt.value);
              setError('');
            }}
            className={`rounded-md px-2 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              type === opt.value
                ? 'bg-white text-navy-900 shadow-sm'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          role="alert"
        >
          {error}
        </div>
      )}

      <div className={`grid grid-cols-1 gap-4 ${type === 'in' ? 'sm:grid-cols-2' : ''}`}>
        <Input
          label={type === 'adjustment' ? 'Quantity Change (+ or -)' : 'Quantity'}
          name="quantity"
          type="number"
          step="1"
          placeholder={type === 'adjustment' ? 'e.g. -2 or 3' : 'e.g. 10'}
          value={quantity}
          onChange={(e) => {
            setQuantity(e.target.value);
            if (error) setError('');
          }}
          helperText={
            type === 'adjustment'
              ? `Current stock: ${product.quantity}. Negative values remove stock.`
              : type === 'sale'
                ? `Available stock: ${product.quantity} units`
                : 'Positive integer units received'
          }
          required
        />

        {type === 'in' && (
          <Input
            label="Unit Cost (₹)"
            name="unitCost"
            type="number"
            step="0.01"
            min="0"
            placeholder="e.g. 100.00"
            value={unitCostRupees}
            onChange={(e) => {
              setUnitCostRupees(e.target.value);
              if (error) setError('');
            }}
            helperText="Purchase cost per unit"
            required
          />
        )}
      </div>

      <Input
        label="Note (optional)"
        name="note"
        placeholder={
          type === 'in'
            ? 'e.g. Supplier invoice #1042'
            : type === 'sale'
              ? 'e.g. Walk-in customer'
              : 'e.g. Damaged units write-off / audit count'
        }
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      {/* Contextual summary */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
        {type === 'in' && (
          <p>
            Added inventory value:{' '}
            <strong className="text-navy-900">
              {parsedPreviewQty > 0 && previewCostPaise !== null
                ? formatINR(parsedPreviewQty * previewCostPaise)
                : '₹0.00'}
            </strong>
          </p>
        )}
        {type === 'sale' && (
          <p>
            Selling price: <strong className="text-navy-900">{formatINR(product.sellingPrice)}</strong>{' '}
            (incl. {gstRate}% GST) · Estimated total:{' '}
            <strong className="text-navy-900">
              {parsedPreviewQty > 0 ? formatINR(parsedPreviewQty * product.sellingPrice) : '₹0.00'}
            </strong>
          </p>
        )}
        {type === 'adjustment' && (
          <p>
            Valued at current weighted-average cost (
            <strong className="text-navy-900">
              {product.quantity > 0 ? formatINR(product.averageCost) : '₹0.00'}
            </strong>
            /unit).
          </p>
        )}
      </div>

      <Button
        type="submit"
        variant={type === 'sale' ? 'success' : 'primary'}
        loading={loading}
        className="w-full"
      >
        {type === 'in'
          ? 'Record Stock In'
          : type === 'sale'
            ? 'Record Sale'
            : 'Apply Stock Adjustment'}
      </Button>
    </form>
  );
}
