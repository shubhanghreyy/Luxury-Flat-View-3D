import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-line/20 bg-navy-950">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm text-slate-400 md:flex-row md:items-center md:justify-between">
        <p>
          <span className="font-display text-white">
            Luxury Society &amp; Floor Layout Explorer
          </span>{' '}
          · VTU Mini Project (BIS585) · Dept. of ISE, Sir MVIT · 2026-27
        </p>
        <div className="flex gap-4">
          <Link to="/credits" className="hover:text-gold">
            Data &amp; Asset Credits
          </Link>
          <Link to="/admin" className="hover:text-gold">
            Admin
          </Link>
        </div>
      </div>
    </footer>
  );
}
