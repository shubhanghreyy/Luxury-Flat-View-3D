import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Building2, Heart, GitCompare, Menu, X } from 'lucide-react';
import { useShortlist } from '../../store/shortlist';

const linkCls = ({ isActive }) =>
  `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'text-gold' : 'text-slate-300 hover:text-white'}`;

export default function Navbar() {
  const count = useShortlist((s) => s.items.length);
  const compareCount = useShortlist((s) => s.compare.length);
  const [open, setOpen] = useState(false);
  const links = (
    <>
      <NavLink to="/societies" className={linkCls} onClick={() => setOpen(false)}>
        <Building2 size={16} aria-hidden /> Societies
      </NavLink>
      <NavLink to="/compare" className={linkCls} onClick={() => setOpen(false)}>
        <GitCompare size={16} aria-hidden /> Compare
        {compareCount > 0 && (
          <span className="rounded-full bg-line/30 px-2 text-xs">{compareCount}</span>
        )}
      </NavLink>
      <NavLink
        to="/shortlist"
        className={linkCls}
        onClick={() => setOpen(false)}
        aria-label={`Shortlist, ${count} flats`}
      >
        <Heart size={16} aria-hidden /> Shortlist
        {count > 0 && (
          <span
            data-testid="shortlist-badge"
            className="rounded-full bg-gold px-2 text-xs font-bold text-navy-900"
          >
            {count}
          </span>
        )}
      </NavLink>
    </>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-line/20 bg-navy-900/85 backdrop-blur">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          <span className="font-display text-lg font-bold text-white">
            Floor<span className="text-gold">Explorer</span>
          </span>
        </Link>
        <div className="hidden items-center gap-1 md:flex">{links}</div>
        <button
          className="btn-ghost md:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </nav>
      {open && (
        <div className="flex flex-col border-t border-line/20 px-4 py-2 md:hidden">{links}</div>
      )}
    </header>
  );
}
