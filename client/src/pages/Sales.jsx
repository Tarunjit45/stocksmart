import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, Calendar, RotateCcw } from 'lucide-react';
import api from '../api/axios';
import DashboardLayout from '../components/layout/DashboardLayout';
import Button from '../components/common/Button';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import { formatINR } from '../utils/currency';

export default function Sales() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState({
    sales: [],
    totals: {
      totalUnitsSold: 0,
      totalTaxable: 0,
      totalGst: 0,
      totalProfit: 0,
    },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSales = useCallback(async (fromDate, toDate) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;
      const res = await api.get('/sales', { params });
      setReport(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load sales report');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSales(from, to);
  }, [fetchSales, from, to]);

  const handleReset = () => {
    setFrom('');
    setTo('');
  };

  const { sales, totals } = report;

  return (
    <DashboardLayout title="Sales Report">
      {/* IST Date Filters */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div>
            <label htmlFor="from-date" className="mb-1 block text-xs font-medium text-slate-600">
              From Date (IST)
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="from-date"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-navy-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="to-date" className="mb-1 block text-xs font-medium text-slate-600">
              To Date (IST)
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="to-date"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-navy-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
              />
            </div>
          </div>

          {(from || to) && (
            <Button variant="secondary" size="md" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
              Clear Dates
            </Button>
          )}
        </div>

        <p className="text-xs text-slate-500">All dates are displayed in IST (Asia/Kolkata)</p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary Totals */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Total Units Sold
          </p>
          <p className="mt-1.5 text-2xl font-bold text-navy-900">{totals.totalUnitsSold}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Total Taxable Sales
          </p>
          <p className="mt-1.5 text-2xl font-bold text-navy-900">
            {formatINR(totals.totalTaxable)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total GST</p>
          <p className="mt-1.5 text-2xl font-bold text-navy-900">{formatINR(totals.totalGst)}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total Profit</p>
          <p
            className={`mt-1.5 text-2xl font-bold ${
              totals.totalProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatINR(totals.totalProfit)}
          </p>
        </div>
      </div>

      {/* Sales Table */}
      {loading ? (
        <Loader message="Loading sales report..." />
      ) : sales.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No sales recorded"
          description={
            from || to
              ? 'No sales match the selected IST date range.'
              : 'Record a sale from any product details page to see GST and profit breakdowns.'
          }
          action={
            from || to ? (
              <Button variant="secondary" onClick={handleReset}>
                Show All Sales
              </Button>
            ) : (
              <Link to="/products">
                <Button>Go to Products</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Date (IST)</th>
                  <th className="px-4 py-3.5">Product</th>
                  <th className="px-4 py-3.5 text-right">Qty</th>
                  <th className="px-4 py-3.5 text-right">Taxable Value</th>
                  <th className="px-4 py-3.5 text-right">GST</th>
                  <th className="px-4 py-3.5 text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sales.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                      {row.istDate}
                    </td>
                    <td className="px-4 py-3.5">
                      {row.productId ? (
                        <Link
                          to={`/products/${row.productId}`}
                          className="font-semibold text-navy-900 hover:underline"
                        >
                          {row.productName}
                        </Link>
                      ) : (
                        <span className="font-medium text-slate-500">{row.productName}</span>
                      )}
                      <p className="font-mono text-xs text-slate-500">{row.sku}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium text-navy-900">
                      {row.quantity}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right text-navy-900">
                      {formatINR(row.taxable)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right text-slate-600">
                      {formatINR(row.gst)}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3.5 text-right font-semibold ${
                        row.profit >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {formatINR(row.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
