import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Boxes,
  IndianRupee,
  TrendingUp,
  AlertTriangle,
  ShoppingBag,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../api/axios';
import DashboardLayout from '../components/layout/DashboardLayout';
import Loader from '../components/common/Loader';
import Button from '../components/common/Button';
import { formatINR } from '../utils/currency';

const MOVEMENT_BADGE = {
  in: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  sale: 'bg-blue-50 text-blue-700 border-blue-200',
  adjustment: 'bg-amber-50 text-amber-700 border-amber-200',
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/stats');
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading) {
    return (
      <DashboardLayout title="Dashboard">
        <Loader message="Loading shop overview..." />
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout title="Dashboard">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <Button variant="secondary" onClick={fetchStats} className="mt-4">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const { stats, lowStockProducts, recentMovements, categoryBreakdown, sevenDayWindow } = data;

  const statCards = [
    {
      label: 'Total Products',
      value: stats.totalProducts,
      icon: Package,
      accent: 'bg-slate-100 text-navy-800',
    },
    {
      label: 'Units in Stock',
      value: stats.totalUnitsInStock,
      icon: Boxes,
      accent: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Stock Value',
      value: formatINR(stats.totalStockValue),
      icon: IndianRupee,
      accent: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Total Profit',
      value: formatINR(stats.totalProfit),
      icon: TrendingUp,
      accent: stats.totalProfit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700',
    },
    {
      label: 'Low Stock Items',
      value: stats.lowStockCount,
      icon: AlertTriangle,
      accent: stats.lowStockCount > 0 ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-600',
      highlightDanger: stats.lowStockCount > 0,
    },
    {
      label: 'Units Sold (Last 7 Days)',
      value: stats.unitsSoldLast7Days,
      sublabel: `${sevenDayWindow.startIstDate} to ${sevenDayWindow.endIstDate} IST`,
      icon: ShoppingBag,
      accent: 'bg-amber-50 text-amber-700',
    },
  ];

  const chartData = categoryBreakdown.map((item) => ({
    category: item.category,
    stockValueRupees: Number((item.stockValue / 100).toFixed(2)),
    units: item.units,
  }));

  return (
    <DashboardLayout title="Dashboard">
      {/* 6 Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {card.label}
                  </p>
                  <p
                    className={`mt-2 truncate text-2xl font-bold ${
                      card.highlightDanger ? 'text-red-600' : 'text-navy-900'
                    }`}
                  >
                    {card.value}
                  </p>
                  {card.sublabel && (
                    <p className="mt-1 text-xs text-slate-400">{card.sublabel}</p>
                  )}
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Category Stock Value Overview + Low Stock Alerts */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Inventory by Category */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-navy-900">Inventory by Category</h2>
              <p className="text-xs text-slate-500">Current stock value across categories</p>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1 text-xs font-medium text-navy-700 hover:underline"
            >
              View Products
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {chartData.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
              Add products and record stock to see category breakdown.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#475569' }}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <Tooltip
                    formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Stock Value']}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="stockValueRupees" fill="#102a43" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Low Stock Products */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-navy-900">Low Stock Products</h2>
              <p className="text-xs text-slate-500">Products with quantity below threshold</p>
            </div>
            <Link
              to="/products?lowStock=true"
              className="inline-flex items-center gap-1 text-xs font-medium text-navy-700 hover:underline"
            >
              Filter Low Stock
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
              All products are above their low-stock thresholds.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockProducts.slice(0, 6).map((item) => (
                <Link
                  key={item._id}
                  to={`/products/${item._id}`}
                  className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy-900">{item.name}</p>
                    <p className="font-mono text-xs text-slate-500">
                      {item.sku} · Threshold: {item.lowStockThreshold}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                    {item.quantity} left
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Stock Movements */}
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-navy-900">Recent Stock Movements</h2>
            <p className="text-xs text-slate-500">Latest stock ins, sales, and adjustments (IST)</p>
          </div>
          <Link
            to="/sales"
            className="inline-flex items-center gap-1 text-xs font-medium text-navy-700 hover:underline"
          >
            Sales Report
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentMovements.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            No stock movements recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Time (IST)</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Amount / Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recentMovements.map((m) => (
                  <tr key={m._id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {m.istDateTime}
                    </td>
                    <td className="px-4 py-3">
                      {m.productId ? (
                        <Link
                          to={`/products/${m.productId}`}
                          className="font-medium text-navy-900 hover:underline"
                        >
                          {m.productName}
                        </Link>
                      ) : (
                        <span className="text-slate-500">{m.productName}</span>
                      )}
                      <span className="ml-2 font-mono text-xs text-slate-400">{m.sku}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${
                          MOVEMENT_BADGE[m.type] || ''
                        }`}
                      >
                        {m.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-navy-900">
                      {m.type === 'in' || (m.type === 'adjustment' && m.quantity > 0)
                        ? `+${m.quantity}`
                        : m.type === 'sale'
                          ? `-${m.quantity}`
                          : m.quantity}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-600">
                      {m.type === 'in' && m.unitCost !== undefined
                        ? `Cost: ${formatINR(m.unitCost)}/unit`
                        : m.type === 'sale'
                          ? `Profit: ${formatINR(m.profit || 0)}`
                          : m.note || 'Stock adjustment'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
