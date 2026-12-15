import { Loader2 } from 'lucide-react';

export default function Loader({ message = 'Loading...', fullScreen = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 ${
        fullScreen ? 'min-h-screen bg-slate-50' : 'py-12'
      }`}
    >
      <Loader2 className="h-7 w-7 animate-spin text-navy-800" />
      <p className="text-sm font-medium text-slate-500">{message}</p>
    </div>
  );
}
