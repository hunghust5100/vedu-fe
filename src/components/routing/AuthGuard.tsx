import { useCallback, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { authApi } from '@/api/auth.api';
import { Button } from '@/components/ui/Button';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { toAppApiError } from '@/lib/http';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/store/authStore';

export function AuthGuard() {
  const location = useLocation();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [checking, setChecking] = useState(() => Boolean(accessToken && !user));
  const [authError, setAuthError] = useState<string | null>(null);

  const fetchMe = useCallback(() => {
    if (!accessToken) {
      setChecking(false);
      setAuthError(null);
      return () => {};
    }

    let cancelled = false;
    setAuthError(null);
    if (!useAuthStore.getState().user) {
      setChecking(true);
    }

    authApi
      .getMe()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          setAuthError(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const state = useAuthStore.getState();
        if (!state.accessToken) {
          clearSession();
          queryClient.clear();
          return;
        }
        if (!state.user) {
          setAuthError(toAppApiError(err).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, clearSession, setUser]);

  useEffect(() => fetchMe(), [fetchMe]);

  if (!accessToken) {
    return (
      <Navigate
        to="/login"
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
        replace
      />
    );
  }

  if (checking && !user) {
    return (
      <div className="h-screen flex items-center justify-center bg-white p-6">
        <div className="w-64 space-y-2.5">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
    );
  }

  if (authError && !user) {
    return (
      <div className="h-screen flex items-center justify-center bg-white p-6">
        <div className="max-w-[440px] w-full rounded-[8px] border border-[#DADCE0] bg-white p-4 space-y-3">
          <QueryErrorState
            message={authError}
            onRetry={() => {
              fetchMe();
            }}
            compact
          />
          <div className="flex justify-center">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                clearSession();
                queryClient.clear();
              }}
            >
              Đăng xuất
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
