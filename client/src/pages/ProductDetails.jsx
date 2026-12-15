import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Pencil, AlertCircle, History } from 'lucide-react';
import api from '../api/axios';
import DashboardLayout from '../components/layout/DashboardLayout';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import ProductForm from '../components/products/ProductForm';
import StockMovementForm from '../components/products/StockMovementForm';
import { formatINR } from '../utils/currency';
import { formatIstDateTime } from '../utils/date';
import { CATEGORY_SKU_META } from '../utils/validation';

const MOVEMENT_BADGE = {
  in: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  sale: 'bg-blue-50 text-blue-700 border-blue-200',
  adjustment: 'bg-amber-50 text-amber-700 border-amber-200',
};

export default function ProductDetails() {
  const { id } = useParams();

  const [product, setProduct] = useState(null);
  const [movements, setMovements] = useState([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [error, setError] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [submittingMovement, setSubmittingMovement] = useState(false);

  const fetchProduct = useCallback(async () => {
    const res = await api.get(`/products/${id}`);
    setProduct(res.data.data);
  }, [id]);

  const fetchMovements = useCallback(
    async (filterType = typeFilter) => {
      setMovementsLoading(true);
      try {
        const params = filterType !== 'all' ? { type: filterType } : {};
        const res = await api.get(`/products/${id}/movements`, { params });
        setMovements(res.data.data);
      } finally {
        setMovementsLoading(false);
      }
    },
    [id, typeFilter]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([fetchProduct(), fetchMovements('all')])
      .catch((err) => {
        if (active) {
          setError(err.response?.data?.message || 'Unable to load product details');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, fetchProduct]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFilterChange = async (nextType) => {
    setTypeFilter(nextType);
    await fetchMovements(nextType);
  };

  const handleUpdateProduct = async (payload) => {
    setSavingProduct(true);
    try {
      const res = await api.put(`/products/${id}`, payload);
      setProduct(res.data.data);
      setEditOpen(false);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleCreateMovement = async (payload) => {
    setSubmittingMovement(true);
    try {
      const res = await api.post(`/products/${id}/movements`, payload);
      setProduct(res.data.data.product);
      await fetchMovements(typeFilter);
    } finally {
      setSubmittingMovement(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Product Details">
        <Loader message="Loading product details..." />
      </DashboardLayout>
    );
  }

  if (error || !product) {
    return (
      <DashboardLayout title="Product Details">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-medium text-red-700">{error || 'Product not found'}</p>
          <Link to="/products" className="mt-4 inline-block">
            <Button variant="secondary">Back to Products</Button>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const isLowStock = product.quantity < product.lowStockThreshold;
  const gstRate = CATEGORY_SKU_META[product.category]?.gst ?? 18;

  return (
    <DashboardLayout title={product.name}>
      {/* Top navigation & edit action */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </Link>
        <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
          <Pencil className="h-4 w-4" />
          Edit Product
        </Button>
      </div>

      {/* Product Overview Cards */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-navy-900">{product.name}</h2>
              {isLowStock && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Low Stock
                </span>
              )}
            </div>
            <p className="mt-1 font-mono text-sm text-slate-500">
              {product.sku} · {product.category} (GST {gstRate}%)
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Low-Stock Threshold
            </p>
            <p className="text-base font-semibold text-navy-900">
              {product.lowStockThreshold} units
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-lg bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Current Quantity</p>
            <p
              className={`mt-1 text-xl font-bold ${
                isLowStock ? 'text-red-600' : 'text-navy-900'
              }`}
            >
              {product.quantity}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Stock Value</p>
            <p className="mt-1 text-xl font-bold text-navy-900">
              {formatINR(product.stockValue)}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Weighted Avg Cost</p>
            <p className="mt-1 text-xl font-bold text-navy-900">
              {product.quantity > 0 ? formatINR(product.averageCost) : '—'}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Selling Price</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {formatINR(product.sellingPrice)}
            </p>
          </div>
        </div>
      </div>

      {/* Stock Movement Form + History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h3 className="mb-4 text-base font-semibold text-navy-900">Record Stock Movement</h3>
          <StockMovementForm
            product={product}
            onSubmit={handleCreateMovement}
            loading={submittingMovement}
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-navy-900">Movement History</h3>
            <div className="flex flex-wrap gap-1.5">
              {[
                { value: 'all', label: 'All' },
                { value: 'in', label: 'Stock In' },
                { value: 'sale', label: 'Sales' },
                { value: 'adjustment', label: 'Adjustments' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleFilterChange(opt.value)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    typeFilter === opt.value
                      ? 'bg-navy-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {movementsLoading ? (
            <Loader message="Loading movements..." />
          ) : movements.length === 0 ? (
            <EmptyState
              icon={History}
              title="No movements found"
              description="Stock ins, sales, and adjustments for this product will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-3">Date (IST)</th>
                    <th className="px-3 py-3">Type</th>
                    <th className="px-3 py-3 text-right">Qty</th>
                    <th className="px-3 py-3">Financial Details</th>
                    <th className="px-3 py-3">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {movements.map((m) => (
                    <tr key={m._id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
                        {formatIstDateTime(m.createdAt)}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${
                            MOVEMENT_BADGE[m.type] || ''
                          }`}
                        >
                          {m.type}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-navy-900">
                        {m.type === 'in' || (m.type === 'adjustment' && m.quantity > 0)
                          ? `+${m.quantity}`
                          : m.type === 'sale'
                            ? `-${m.quantity}`
                            : m.quantity}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700">
                        {m.type === 'in' && (
                          <div>
                            <span>Unit Cost: {formatINR(m.unitCost)}</span>
                            <span className="block text-slate-500">
                              Added: {formatINR(m.unitCost * m.quantity)}
                            </span>
                          </div>
                        )}
                        {m.type === 'sale' && (
                          <div className="space-y-0.5">
                            <div>
                              Taxable: {formatINR(m.taxable)} · GST: {formatINR(m.gst)}
                            </div>
                            <div className="text-slate-500">
                              COGS: {formatINR(m.costRemoved)} ·{' '}
                              <span
                                className={
                                  m.profit >= 0
                                    ? 'font-semibold text-emerald-700'
                                    : 'font-semibold text-red-600'
                                }
                              >
                                Profit: {formatINR(m.profit)}
                              </span>
                            </div>
                          </div>
                        )}
                        {m.type === 'adjustment' && (
                          <div className="text-slate-500">
                            {m.quantity < 0
                              ? `Cost removed: ${formatINR(m.costRemoved || 0)}`
                              : `Avg unit cost: ${formatINR(m.unitCost || 0)}`}
                          </div>
                        )}
                      </td>
                      <td className="max-w-[160px] truncate px-3 py-3 text-xs text-slate-500">
                        {m.note || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Edit Modal */}
      <Modal
        isOpen={editOpen}
        onClose={() => !savingProduct && setEditOpen(false)}
        title="Edit Product"
      >
        <ProductForm
          initialProduct={product}
          onSubmit={handleUpdateProduct}
          onCancel={() => setEditOpen(false)}
          loading={savingProduct}
        />
      </Modal>
    </DashboardLayout>
  );
}
