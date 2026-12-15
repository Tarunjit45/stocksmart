import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Boxes,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Calculator,
  Clock,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Sparkles,
  Layers,
  Menu,
  X,
} from 'lucide-react';
import { CATEGORY_SKU_META, computeSkuCheckChar } from '../utils/validation';
import { formatINR } from '../utils/currency';

const FEATURES = [
  {
    icon: Calculator,
    title: 'Weighted Average Costing',
    desc: 'Every Stock In updates inventory valuation in exact integer paise—eliminating floating-point rounding drift.',
    accent: 'bg-emerald-50 text-emerald-700',
  },
  {
    icon: TrendingUp,
    title: 'GST-Inclusive Profit Engine',
    desc: 'Extracts 18%, 12%, or 5% GST automatically per category and logs exact taxable sales, COGS, and profit.',
    accent: 'bg-blue-50 text-blue-700',
  },
  {
    icon: Lock,
    title: 'Atomic Concurrency Lock',
    desc: 'MongoDB ACID transactions and conditional updates prevent overselling even during simultaneous checkouts.',
    accent: 'bg-navy-50 text-navy-800',
  },
  {
    icon: ShieldCheck,
    title: 'Mod-11 SKU Checksums',
    desc: 'Enforces uppercase CAT-NNNN-C codes (ELE, STA, ACC, OTH) with a weighted modulo-11 check character.',
    accent: 'bg-purple-50 text-purple-700',
  },
  {
    icon: AlertTriangle,
    title: 'Smart Low-Stock Alerts',
    desc: 'Flags products strictly below your custom threshold so fast-moving stock never runs out unnoticed.',
    accent: 'bg-red-50 text-red-600',
  },
  {
    icon: Clock,
    title: 'IST Sales & 7-Day Reports',
    desc: 'Built around Asia/Kolkata calendar boundaries so late-night sales always land on the right business day.',
    accent: 'bg-amber-50 text-amber-700',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Create Your Shop & Catalog',
    desc: 'Register your independent shop account and add electronics, stationery, or accessories with validated SKUs.',
  },
  {
    num: '02',
    title: 'Log Stock Ins, Sales & Adjustments',
    desc: 'Record incoming supplier batches, customer sales, and stock audits with full movement history.',
  },
  {
    num: '03',
    title: 'Track GST, Profit & Low Stock',
    desc: 'Inspect real-time inventory value, 7-day units sold, and IST sales reports with Indian rupee formatting.',
  },
];

export default function Landing() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Interactive landing demo state (real formulas from validation & GST rules)
  const [demoCategory, setDemoCategory] = useState('Electronics');
  const [demoDigits, setDemoDigits] = useState('0042');
  const [demoPriceRupees, setDemoPriceRupees] = useState(150);
  const [demoQty, setDemoQty] = useState(6);

  useEffect(() => {
    const els = document.querySelectorAll('.reveal-on-scroll');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const meta = CATEGORY_SKU_META[demoCategory];
  const cleanDigits = demoDigits.replace(/\D/g, '').padStart(4, '0').slice(0, 4);
  const checkChar = computeSkuCheckChar(meta.prefix, cleanDigits);
  const generatedSku = `${meta.prefix}-${cleanDigits}-${checkChar}`;

  const lineTotalPaise = Math.max(1, demoQty) * Math.max(1, demoPriceRupees) * 100;
  const gstDen = 100 + meta.gst;
  const taxablePaise = Math.floor((lineTotalPaise * 100 * 2 + gstDen) / (2 * gstDen));
  const gstPaise = lineTotalPaise - taxablePaise;

  return (
    <div className="min-h-screen bg-slate-50 text-navy-900">
      {/* Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-emerald-400 shadow-sm">
              <Boxes className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-navy-900">StockSmart</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="transition-colors hover:text-navy-900">
              Features
            </a>
            <a href="#calculator" className="transition-colors hover:text-navy-900">
              Live Calculator
            </a>
            <a href="#workflow" className="transition-colors hover:text-navy-900">
              How It Works
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-navy-800 transition-colors hover:bg-slate-100"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-navy-800"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((p) => !p)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-navy-900 md:hidden"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-50"
              >
                Features
              </a>
              <a
                href="#calculator"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-50"
              >
                Live Calculator
              </a>
              <a
                href="#workflow"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-50"
              >
                How It Works
              </a>
              <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3">
                <Link
                  to="/login"
                  className="flex items-center justify-center rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-semibold text-navy-900"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="flex items-center justify-center rounded-lg bg-navy-900 px-3 py-2.5 text-sm font-semibold text-white"
                >
                  Get Started
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-emerald-100/50 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-0 h-80 w-80 rounded-full bg-navy-100/60 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-6">
            <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Built for Electronics &amp; Stationery Retailers</span>
            </div>

            <h1 className="animate-fade-up-delay-1 mt-5 text-3xl font-bold tracking-tight text-navy-900 sm:text-5xl sm:leading-[1.12]">
              Inventory precision.{' '}
              <span className="text-emerald-600">Zero rounding drift.</span>
            </h1>

            <p className="animate-fade-up-delay-2 mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              StockSmart gives independent shop owners real-time stock tracking, weighted-average
              costing in integer paise, automatic GST extraction, and atomic oversell protection.
            </p>

            <div className="animate-fade-up-delay-3 mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to="/register"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-navy-800"
              >
                <span>Create Shop Account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-navy-900 transition-colors hover:bg-slate-50"
              >
                <span>Sign In to Dashboard</span>
              </Link>
            </div>

            <div className="animate-fade-up-delay-3 mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Multi-owner isolation
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Asia/Kolkata IST reports
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Mod-11 SKU verification
              </span>
            </div>
          </div>

          {/* Animated Hero UI Preview Card */}
          <div className="relative lg:col-span-6">
            <div className="animate-float-slow rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Sample Movement Ledger
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-navy-900">
                    Wireless Keyboard · <span className="font-mono text-xs text-slate-500">ELE-0042-3</span>
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  18% GST
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">Stock On Hand</p>
                  <p className="mt-1 text-xl font-bold text-navy-900">9 units</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">Stock Value</p>
                  <p className="mt-1 text-xl font-bold text-navy-900">₹990.00</p>
                </div>
                <div className="col-span-2 rounded-xl bg-emerald-50 p-3 sm:col-span-1">
                  <p className="text-[11px] font-medium text-emerald-700">Sale Profit</p>
                  <p className="mt-1 text-xl font-bold text-emerald-700">+₹102.71</p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-blue-100 px-2 py-0.5 font-semibold text-blue-700">
                      SALE
                    </span>
                    <span className="font-medium text-navy-900">6 units @ ₹150.00</span>
                  </div>
                  <span className="font-semibold text-navy-900">Taxable ₹762.71 · GST ₹137.29</span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                      IN
                    </span>
                    <span className="font-medium text-navy-900">5 units @ ₹130.00</span>
                  </div>
                  <span className="text-slate-600">Avg Cost → ₹110.00</span>
                </div>
              </div>
            </div>

            {/* Floating accent pill */}
            <div className="animate-float-reverse mt-3 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-md sm:absolute sm:-bottom-5 sm:-left-4 sm:mt-0">
              <Lock className="h-4 w-4 text-emerald-600" />
              <span className="text-xs font-semibold text-navy-900">
                Atomic Lock: Zero Overselling Guaranteed
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="reveal-on-scroll mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Engineered for Reliability
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
            Everything a retail shop needs—nothing bloated
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            Every calculation runs on the backend with integer paise arithmetic and strict owner
            boundaries.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                style={{ transitionDelay: `${idx * 60}ms` }}
                className="reveal-on-scroll group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-navy-700/30 hover:shadow-md"
              >
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${feat.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-navy-900">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive SKU & GST Live Calculator */}
      <section id="calculator" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:items-center">
          <div className="reveal-on-scroll lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-800">
              <Layers className="h-3.5 w-3.5" />
              <span>Interactive Preview</span>
            </div>
            <h2 className="mt-3 text-2xl font-bold text-navy-900 sm:text-3xl">
              Try StockSmart&apos;s SKU &amp; GST engine live
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Pick a category and 4-digit product code to see the real Mod-11 check character and
              how GST-inclusive retail prices split into taxable revenue and GST.
            </p>
          </div>

          <div className="reveal-on-scroll rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-sm sm:p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-navy-900">Category</label>
                <select
                  value={demoCategory}
                  onChange={(e) => setDemoCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
                >
                  {Object.keys(CATEGORY_SKU_META).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat} ({CATEGORY_SKU_META[cat].gst}% GST)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-navy-900">
                  4-Digit Code
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={demoDigits}
                  onChange={(e) => setDemoDigits(e.target.value)}
                  placeholder="0042"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-navy-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-navy-900">
                  Selling Price (₹ incl. GST)
                </label>
                <input
                  type="number"
                  min="1"
                  value={demoPriceRupees}
                  onChange={(e) => setDemoPriceRupees(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-navy-900">
                  Sale Quantity
                </label>
                <input
                  type="number"
                  min="1"
                  value={demoQty}
                  onChange={(e) => setDemoQty(Number(e.target.value) || 1)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
                />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Valid SKU
                </p>
                <p className="mt-1 font-mono text-base font-bold text-emerald-700">
                  {generatedSku}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Taxable Value
                </p>
                <p className="mt-1 text-base font-bold text-navy-900">
                  {formatINR(taxablePaise)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  GST ({meta.gst}%)
                </p>
                <p className="mt-1 text-base font-bold text-navy-900">{formatINR(gstPaise)}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Steps */}
      <section id="workflow" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="reveal-on-scroll mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Simple Workflow
          </p>
          <h2 className="mt-2 text-2xl font-bold text-navy-900 sm:text-3xl">
            Up and running in three steps
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {STEPS.map((step, idx) => (
            <div
              key={step.num}
              style={{ transitionDelay: `${idx * 80}ms` }}
              className="reveal-on-scroll rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-xs font-bold text-emerald-400">
                {step.num}
              </span>
              <h3 className="mt-4 text-base font-semibold text-navy-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="reveal-on-scroll rounded-2xl bg-navy-900 px-6 py-12 text-center text-white shadow-lg sm:px-12">
          <h2 className="text-2xl font-bold sm:text-3xl">
            Ready to take control of your shop inventory?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300 sm:text-base">
            Register your shop owner account in seconds and start tracking stock, GST, and profit
            with full accuracy.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/register"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-navy-900 transition-all hover:-translate-y-0.5 hover:bg-emerald-400"
            >
              <span>Create Free Account</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-white/25 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-navy-900">
            <Boxes className="h-4 w-4 text-emerald-600" />
            <span>StockSmart</span>
          </div>
          <p>Inventory &amp; GST Sales Management for Electronics and Stationery Shops.</p>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-navy-900">
              Login
            </Link>
            <Link to="/register" className="hover:text-navy-900">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
