import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import type { UserRole } from '../types/api';

export function ProtectedRoute({
  children,
  requiredRole
}: {
  children: React.ReactNode;
  requiredRole?: UserRole;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-400">
        Verifying investigator credentials...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="glass-panel rounded-2xl p-8">
          <h1 className="font-display text-xl font-bold text-rose-400">Access Restricted</h1>
          <p className="mt-2 text-sm text-slate-300">
            This view requires <span className="font-mono text-[#00D9FF]">{requiredRole}</span> authorization.
            Your current role is <span className="font-mono">{user.role}</span>.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
