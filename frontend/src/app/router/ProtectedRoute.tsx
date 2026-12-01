import type {ReactNode} from 'react';
import {Navigate, useLocation} from 'react-router-dom';
import {useCurrentUser} from '@/src/features/auth/useAuth';
import {ForbiddenView} from '@/src/shared/ui/StateViews';
import {SkeletonBlock} from '@/src/shared/ui/Skeleton';
import type {UserRole} from '@/src/shared/types/api';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
}

export function ProtectedRoute({children, requiredRole}: ProtectedRouteProps) {
  const {data: user, isLoading} = useCurrentUser();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="space-y-4 py-4">
        <SkeletonBlock className="h-10 w-56" />
        <SkeletonBlock className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{from: `${location.pathname}${location.search}`}}
      />
    );
  }

  if (requiredRole && user.role !== requiredRole) {
    return <ForbiddenView />;
  }

  return <>{children}</>;
}
