import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Footer } from './components/Footer';
import { LoadingScreen } from './components/LoadingScreen';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './hooks/useAuth';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const ReportLostPage = lazy(() =>
  import('./pages/ReportLostPage').then((m) => ({ default: m.ReportLostPage }))
);
const ReportFoundPage = lazy(() =>
  import('./pages/ReportFoundPage').then((m) => ({ default: m.ReportFoundPage }))
);
const InvestigationRoomPage = lazy(() =>
  import('./pages/InvestigationRoomPage').then((m) => ({ default: m.InvestigationRoomPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const DemoPage = lazy(() =>
  import('./pages/DemoPage').then((m) => ({ default: m.DemoPage }))
);

function AppShell() {
  const { loading, health } = useAuth();

  if (loading) {
    return (
      <LoadingScreen
        statusText={
          health
            ? `Connected • ${health.geminiMode === 'gemini' ? 'Gemini AI Active' : 'Simulation Engine Ready'}`
            : 'Initializing Investigation Engine...'
        }
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#060B18] text-[#F8FAFC]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#00D9FF] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#060B18]"
      >
        Skip to main content
      </a>

      <Navbar />

      <main id="main-content" className="flex-1">
        <Suspense
          fallback={
            <div className="py-20 text-center font-mono text-xs text-[#00D9FF]">
              Loading module...
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/demo" element={<DemoPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/investigations/:id" element={<InvestigationRoomPage />} />
            <Route
              path="/report-lost"
              element={
                <ProtectedRoute>
                  <ReportLostPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/report-found"
              element={
                <ProtectedRoute>
                  <ReportFoundPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<LandingPage />} />
          </Routes>
        </Suspense>
      </main>

      <Footer />
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}

export default App;
