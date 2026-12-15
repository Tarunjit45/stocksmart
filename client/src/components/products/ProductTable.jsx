import { Link } from 'react-router-dom';
import { Pencil, Trash2, ArrowUpRight, AlertCircle } from 'lucide-react';
import { formatINR } from '../../utils/currency';

const CATEGORY_BADGES = {
  Electronics: 'bg-blue-50 text-blue-700 border-blue-200',
  Stationery: 'bg-amber-50 text-amber-700 border-amber-200',
  Accessories: 'bg-purple-50 text-purple-700 border-purple-200',
  Other: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function ProductTable({ products, onEdit, onDelete }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3.5">Product</th>
              <th className="px-4 py-3.5">Category</th>
              <th className="px-4 py-3.5 text-right">Selling Price</th>
              <th className="px-4 py-3.5 text-right">Quantity</th>
              <th className="px-4 py-3.5 text-right">Stock Value</th>
              <th className="px-4 py-3.5 text-right">Avg Cost</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {products.map((product) => {
              const isLow = product.quantity < product.lowStockThreshold;
              return (
                <tr key={product._id} className="transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <Link
                      to={`/products/${product._id}`}
                      className="group inline-flex items-center gap-1 font-semibold text-navy-900 hover:text-navy-700"
                    >
                      <span>{product.name}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">{product.sku}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        CATEGORY_BADGES[product.category] || CATEGORY_BADGES.Other
                      }`}
                    >
                      {product.category}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium text-navy-900">
                    {formatINR(product.sellingPrice)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <span
                        className={`font-semibold ${isLow ? 'text-red-600' : 'text-navy-900'}`}
                      >
                        {product.quantity}
                      </span>
                      {isLow && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700"
                          title={`Below threshold (${product.lowStockThreshold})`}
                        >
                          <AlertCircle className="h-3 w-3" />
                          Low
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium text-navy-900">
                    {formatINR(product.stockValue)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right text-slate-600">
                    {product.quantity > 0 ? formatINR(product.averageCost) : '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Link
                        to={`/products/${product._id}`}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-navy-700 hover:bg-navy-50"
                      >
                        Stock
                      </Link>
                      <button
                        type="button"
                        onClick={() => onEdit(product)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                        aria-label={`Edit ${product.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(product)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete ${product.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
