export default function Spinner({ full, label = 'Loading' }) {
  return (
    <div
      className={`flex items-center justify-center gap-3 text-slate-400 ${full ? 'min-h-[50vh]' : 'py-10'}`}
      role="status"
    >
      <span
        className="h-6 w-6 animate-spin rounded-full border-2 border-line/40 border-t-gold"
        aria-hidden
      />
      <span className="text-sm">{label}</span>
    </div>
  );
}
