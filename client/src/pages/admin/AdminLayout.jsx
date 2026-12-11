import { useEffect } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import { Building, Building2, Home, Inbox, LayoutDashboard, Layers, LogOut } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../store/auth';

const LINKS = [
  ['/admin', 'Dashboard', LayoutDashboard, true],
  ['/admin/societies', 'Societies', Building2],
  ['/admin/buildings', 'Buildings', Building],
  ['/admin/floors', 'Floors & SVGs', Layers],
  ['/admin/flats', 'Flats', Home],
  ['/admin/enquiries', 'Enquiries', Inbox],
];

export default function AdminLayout() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    api
      .get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => {});
  }, [setUser]);
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-line/20 bg-navy-950 md:w-60 md:border-b-0 md:border-r">
        <div className="p-5">
          <Link to="/" className="font-display text-lg font-bold text-white">
            Floor<span className="text-gold">Explorer</span>
          </Link>
          <p className="text-xs text-slate-500">Admin console</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col" aria-label="Admin">
          {LINKS.map(([to, label, Icon, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-gold/15 text-gold' : 'text-slate-300 hover:bg-navy-800'}`
              }
            >
              <Icon size={16} aria-hidden /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden p-4 text-xs text-slate-400 md:block">
          {user?.email}
          <button
            className="btn-ghost mt-2 w-full"
            onClick={() => {
              logout();
              navigate('/admin/login');
            }}
          >
            <LogOut size={14} aria-hidden /> Log out
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1 p-4 md:p-8">
        <Outlet />
      </div>
    </div>
  );
}
