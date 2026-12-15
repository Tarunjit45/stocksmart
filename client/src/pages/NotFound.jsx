import { Link } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import Button from '../components/common/Button';

export default function NotFound() {
  return (
    <DashboardLayout title="Page Not Found">
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-slate-400">404</p>
        <h2 className="mt-2 text-2xl font-bold text-navy-900">Page not found</h2>
        <p className="mt-2 max-w-md text-sm text-slate-500">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link to="/" className="mt-6">
          <Button>Back to Dashboard</Button>
        </Link>
      </div>
    </DashboardLayout>
  );
}
