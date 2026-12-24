import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';

// Lazy-loaded pages
const Dashboard = lazy(() => import('./pages/Dashboard'));
const FuelPage = lazy(() => import('./pages/FuelPage'));
const RidesPage = lazy(() => import('./pages/RidesPage'));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage'));
const MaintenancePage = lazy(() => import('./pages/MaintenancePage'));
const DocumentsPage = lazy(() => import('./pages/DocumentsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AiGaragePage = lazy(() => import('./pages/AiGaragePage'));
const BikeProfilePage = lazy(() => import('./pages/BikeProfilePage'));

const PageLoader = () => (
  <div className="space-y-4 animate-pulse">
    <div className="h-8 bg-bg-elevated rounded-lg w-48" />
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-24 bg-bg-panel rounded-xl border border-border" />
      ))}
    </div>
    <div className="h-64 bg-bg-panel rounded-xl border border-border" />
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="min-h-screen bg-bg-primary flex items-center justify-center"><div className="text-text-secondary">Loading Unicash...</div></div>}>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
            <Route path="fuel" element={<Suspense fallback={<PageLoader />}><FuelPage /></Suspense>} />
            <Route path="rides" element={<Suspense fallback={<PageLoader />}><RidesPage /></Suspense>} />
            <Route path="expenses" element={<Suspense fallback={<PageLoader />}><ExpensesPage /></Suspense>} />
            <Route path="maintenance" element={<Suspense fallback={<PageLoader />}><MaintenancePage /></Suspense>} />
            <Route path="documents" element={<Suspense fallback={<PageLoader />}><DocumentsPage /></Suspense>} />
            <Route path="reports" element={<Suspense fallback={<PageLoader />}><ReportsPage /></Suspense>} />
            <Route path="notifications" element={<Suspense fallback={<PageLoader />}><NotificationsPage /></Suspense>} />
            <Route path="settings" element={<Suspense fallback={<PageLoader />}><SettingsPage /></Suspense>} />
            <Route path="ai-garage" element={<Suspense fallback={<PageLoader />}><AiGaragePage /></Suspense>} />
            <Route path="bike-profile" element={<Suspense fallback={<PageLoader />}><BikeProfilePage /></Suspense>} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
