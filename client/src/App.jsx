import { Suspense } from 'react';
import { Toaster } from 'react-hot-toast';
import { useLocation } from 'react-router-dom';
import Navbar from './components/ui/Navbar';
import Footer from './components/ui/Footer';
import Spinner from './components/ui/Spinner';
import ErrorBoundary from './components/ui/ErrorBoundary';
import AppRoutes from './routes';

export default function App() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith('/admin');
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 btn-gold"
      >
        Skip to content
      </a>
      {!isAdmin && <Navbar />}
      <main id="main" className="flex-1">
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<Spinner full label="Loading…" />}>
            <AppRoutes />
          </Suspense>
        </ErrorBoundary>
      </main>
      {!isAdmin && <Footer />}
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: { background: '#1e3048', color: '#fff', border: '1px solid rgba(91,140,196,.5)' },
        }}
      />
    </div>
  );
}
