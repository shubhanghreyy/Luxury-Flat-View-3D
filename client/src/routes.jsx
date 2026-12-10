import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './store/auth';
import SocietyList from './pages/SocietyList';
import SocietyDetail from './pages/SocietyDetail';
import Compare from './pages/Compare';
import Shortlist from './pages/Shortlist';
import Credits from './pages/Credits';
import NotFound from './pages/NotFound';

// Three.js-heavy routes are lazy-loaded so the list pages stay fast
const Home = lazy(() => import('./pages/Home'));
const BuildingView = lazy(() => import('./pages/BuildingView'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const Login = lazy(() => import('./pages/admin/Login'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminSocieties = lazy(() => import('./pages/admin/Societies'));
const AdminBuildings = lazy(() => import('./pages/admin/Buildings'));
const AdminFloors = lazy(() => import('./pages/admin/Floors'));
const AdminFlats = lazy(() => import('./pages/admin/Flats'));
const AdminEnquiries = lazy(() => import('./pages/admin/Enquiries'));

function Protected({ children }) {
  const token = useAuth((s) => s.token);
  return token ? children : <Navigate to="/admin/login" replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/societies" element={<SocietyList />} />
      <Route path="/societies/:slug" element={<SocietyDetail />} />
      <Route path="/societies/:slug/buildings/:buildingSlug" element={<BuildingView />} />
      <Route path="/compare" element={<Compare />} />
      <Route path="/shortlist" element={<Shortlist />} />
      <Route path="/credits" element={<Credits />} />
      <Route path="/admin/login" element={<Login />} />
      <Route
        path="/admin"
        element={
          <Protected>
            <AdminLayout />
          </Protected>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="societies" element={<AdminSocieties />} />
        <Route path="buildings" element={<AdminBuildings />} />
        <Route path="floors" element={<AdminFloors />} />
        <Route path="flats" element={<AdminFlats />} />
        <Route path="enquiries" element={<AdminEnquiries />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
