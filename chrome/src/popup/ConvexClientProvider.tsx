import { ReactNode, useState, useEffect, useCallback } from 'react';
import { ConvexReactClient } from 'convex/react';
import { ConvexProviderWithAuth } from 'convex/react';

const WEB_APP_URL = import.meta.env.VITE_WEB_APP_URL;
if (!WEB_APP_URL) {
  throw new Error('VITE_WEB_APP_URL is not set');
}

interface AuthStatus {
  isAuthenticated: boolean;
  user: { id: string; email: string } | null;
  accessToken: string | null;
}

interface ChromeMessageResponse {
  success: boolean;
  data?: AuthStatus;
  error?: string;
}

// Module-level cache to prevent multiple concurrent fetches
let authStatusPromise: Promise<AuthStatus> | null = null;
let cachedAuthStatus: AuthStatus | null = null;
let lastTokenFetchTime: number = 0;
const TOKEN_REFRESH_COOLDOWN = 5000; // Don't refresh more than once per 5 seconds

const DEBUG = import.meta.env.DEV;
const log = DEBUG ? console.log : () => {};

async function fetchAuthStatusOnce(): Promise<AuthStatus> {
  // Return cached value if available
  if (cachedAuthStatus !== null) {
    return cachedAuthStatus;
  }

  // Return existing promise if fetch is already in progress
  if (authStatusPromise) {
    return authStatusPromise;
  }

  // Create new fetch promise
  authStatusPromise = (async () => {
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'FETCH_AUTH_STATUS',
        url: `${WEB_APP_URL}/api/auth-status`,
      })) as ChromeMessageResponse | undefined;

      if (response?.success && response.data) {
        cachedAuthStatus = response.data;
        return response.data;
      } else {
        const status: AuthStatus = {
          isAuthenticated: false,
          user: null,
          accessToken: null,
        };
        cachedAuthStatus = status;
        return status;
      }
    } catch (error) {
      console.error('[useAuth] Failed to fetch auth status:', error);
      const status: AuthStatus = {
        isAuthenticated: false,
        user: null,
        accessToken: null,
      };
      cachedAuthStatus = status;
      return status;
    } finally {
      // Clear promise after completion
      authStatusPromise = null;
    }
  })();

  return authStatusPromise;
}

// Hook to fetch auth status from the web app
function useAuth() {
  // Initialize state with cached value if available
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(cachedAuthStatus);
  
  // isLoading is simply whether we don't have auth status yet
  const isLoading = authStatus === null;

  useEffect(() => {
    // If we already have auth status (from cache), no need to fetch
    if (authStatus !== null) {
      return;
    }

    let cancelled = false;

    fetchAuthStatusOnce().then((status) => {
      if (!cancelled) {
        log('[useAuth] Auth status fetched:', status.isAuthenticated ? 'authenticated' : 'unauthenticated');
        setAuthStatus(status);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  const fetchAccessToken = useCallback(
    async ({ forceRefreshToken }: { forceRefreshToken?: boolean } = {}): Promise<string | null> => {
      if (!authStatus?.isAuthenticated || !authStatus.accessToken) {
        return null;
      }

      if (forceRefreshToken) {
        // Throttle token refreshes to prevent excessive API calls
        const now = Date.now();
        if (now - lastTokenFetchTime < TOKEN_REFRESH_COOLDOWN) {
          log('[useAuth] fetchAccessToken throttled, returning cached token');
          return authStatus.accessToken;
        }

        log('[useAuth] fetchAccessToken called with forceRefreshToken=true');
        lastTokenFetchTime = now;

        try {
          const response = (await chrome.runtime.sendMessage({
            type: 'FETCH_AUTH_STATUS',
            url: `${WEB_APP_URL}/api/auth-status`,
          })) as ChromeMessageResponse | undefined;

          if (response?.success && response.data) {
            // Update cache and state
            cachedAuthStatus = response.data;
            setAuthStatus(response.data);
            return response.data.accessToken;
          }
        } catch (error) {
          console.error('[useAuth] Failed to refresh access token:', error);
        }
      }

      return authStatus.accessToken;
    },
    [authStatus],
  );

  return {
    isLoading,
    isAuthenticated: authStatus?.isAuthenticated ?? false,
    fetchAccessToken,
  };
}

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const [convex] = useState(() => {
    const convexUrl = import.meta.env.VITE_CONVEX_URL;
    if (!convexUrl) {
      throw new Error('VITE_CONVEX_URL is not set');
    }
    return new ConvexReactClient(convexUrl);
  });

  return (
    <ConvexProviderWithAuth client={convex} useAuth={useAuth}>
      {children}
    </ConvexProviderWithAuth>
  );
}
