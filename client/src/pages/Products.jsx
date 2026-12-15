import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Package, AlertTriangle } from 'lucide-react';
import api from '../api/axios';
import DashboardLayout from '../components/layout/DashboardLayout';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import ProductForm from '../components/products/ProductForm';
import ProductTable from '../components/products/ProductTable';
import { CATEGORIES } from '../utils/validation';

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [category, setCategory] = useState(() => searchParams.get('category') || 'All');
  const [lowStockOnly, setLowStockOnly] = useState(() => searchParams.get('lowStock') === 'true');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deletingProduct, setDeletingProduct] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (category && category !== 'All') params.category = category;
      if (lowStockOnly) params.lowStock = 'true';
      if (search.trim()) params.search = search.trim();

      const res = await api.get('/products', { params });
      setProducts(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [category, lowStockOnly, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  const syncQueryParams = (nextSearch, nextCat, nextLow) => {
    const next = {};
    if (nextSearch.trim()) next.search = nextSearch.trim();
    if (nextCat && nextCat !== 'All') next.category = nextCat;
    if (nextLow) next.lowStock = 'true';
    setSearchParams(next, { replace: true });
  };

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (product) => {
    setEditingProduct(product);
    setFormModalOpen(true);
  };

  const handleSaveProduct = async (payload) => {
    setSaving(true);
    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct._id}`, payload);
      } else {
        await api.post('/products', payload);
      }
      setFormModalOpen(false);
      setEditingProduct(null);
      await fetchProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setDeleting(true);
    try {
      await api.delete(`/products/${deletingProduct._id}`);
      setDeletingProduct(null);
      await fetchProducts();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete product');
      setDeletingProduct(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout title="Products">
      {/* Toolbar */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                const val = e.target.value;
                setSearch(val);
                syncQueryParams(val, category, lowStockOnly);
              }}
              placeholder="Search by name or SKU..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-navy-900 placeholder-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              const val = e.target.value;
              setCategory(val);
              syncQueryParams(search, val, lowStockOnly);
            }}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              const nextLow = !lowStockOnly;
              setLowStockOnly(nextLow);
              syncQueryParams(search, category, nextLow);
            }}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              lowStockOnly
                ? 'border-red-300 bg-red-50 text-red-700'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Low Stock Only</span>
          </button>
        </div>

        <Button onClick={handleOpenAdd} className="shrink-0">
          <Plus className="h-4 w-4" />
          Add Product
        </Button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <Loader message="Loading inventory..." />
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title={search || category !== 'All' || lowStockOnly ? 'No matching products' : 'No products yet'}
          description={
            search || category !== 'All' || lowStockOnly
              ? 'Try clearing your search or filter criteria.'
              : 'Add your first electronics or stationery product to begin tracking stock.'
          }
          action={
            search || category !== 'All' || lowStockOnly ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setCategory('All');
                  setLowStockOnly(false);
                  syncQueryParams('', 'All', false);
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <Button onClick={handleOpenAdd}>
                <Plus className="h-4 w-4" />
                Add First Product
              </Button>
            )
          }
        />
      ) : (
        <ProductTable
          products={products}
          onEdit={handleOpenEdit}
          onDelete={(prod) => setDeletingProduct(prod)}
        />
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => {
          if (!saving) {
            setFormModalOpen(false);
            setEditingProduct(null);
          }
        }}
        title={editingProduct ? 'Edit Product' : 'Add New Product'}
      >
        <ProductForm
          initialProduct={editingProduct}
          onSubmit={handleSaveProduct}
          onCancel={() => {
            setFormModalOpen(false);
            setEditingProduct(null);
          }}
          loading={saving}
        />
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deletingProduct)}
        onClose={() => !deleting && setDeletingProduct(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Product"
        message={
          deletingProduct
            ? `Are you sure you want to delete "${deletingProduct.name}" (${deletingProduct.sku})? All stock movement history for this product will also be permanently deleted.`
            : ''
        }
        confirmLabel="Delete Product"
      />
    </DashboardLayout>
  );
}
