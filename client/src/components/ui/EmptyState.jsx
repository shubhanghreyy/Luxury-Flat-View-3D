import { SearchX } from 'lucide-react';

export default function EmptyState({ title, children, icon: Icon = SearchX }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Icon className="text-line" size={36} aria-hidden />
      <h3 className="text-lg">{title}</h3>
      {children && <div className="max-w-md text-sm text-slate-400">{children}</div>}
    </div>
  );
}
