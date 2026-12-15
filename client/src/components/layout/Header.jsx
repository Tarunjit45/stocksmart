import { Menu, Store, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Header({ title, onMenuClick }) {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-navy-900 hover:bg-slate-50 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="truncate text-lg font-semibold text-navy-900 sm:text-xl">{title}</h1>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 sm:flex">
            <Store className="h-4 w-4 text-navy-700" />
            <span className="max-w-[160px] truncate text-xs font-medium text-navy-900">
              {user?.shopName}
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-100 text-navy-800">
              <User className="h-3.5 w-3.5" />
            </div>
            <div className="hidden text-left md:block">
              <div className="flex items-center gap-1.5">
                <p className="max-w-[140px] truncate text-xs font-semibold leading-tight text-navy-900">
                  {user?.name}
                </p>
                {user?.role === 'admin' && (
                  <span className="rounded bg-navy-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                    Admin
                  </span>
                )}
              </div>
              <p className="max-w-[140px] truncate text-[11px] leading-tight text-slate-500">
                {user?.email}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
