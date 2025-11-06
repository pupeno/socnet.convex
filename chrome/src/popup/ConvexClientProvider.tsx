import { ReactNode, useState, useEffect, useCallback, useRef, useMemo } from 'react';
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

// Module-level cache to prevent multiple fetches
let authStatusPromise: Promise<AuthStatus> | null = null;
let cachedAuthStatus: AuthStatus | null = null;
let lastTokenFetchTime: number = 0;
const TOKEN_REFRESH_COOLDOWN = 5000; // Don't refresh more than once per 5 seconds

async function fetchAuthStatusOnce(): Promise<AuthStatus> {
  if (cachedAuthStatus !== null) {
    return cachedAuthStatus;
  }

  if (authStatusPromise) {
    return authStatusPromise;
  }

  authStatusPromise = (async () => {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'FETCH_AUTH_STATUS',
        url: `${WEB_APP_URL}/api/auth-status`,
      });

      if (response?.success) {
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
    }
  })();

  return authStatusPromise;
}

// Hook to fetch auth status from the web app
function useAuth() {
  console.log('[useAuth] Hook called, cachedAuthStatus:', cachedAuthStatus !== null ? 'exists' : 'null');
  
  // If we have cached status, use it synchronously without state
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(() => {
    console.log('[useAuth] useState initializer, cachedAuthStatus:', cachedAuthStatus !== null ? 'exists' : 'null');
    return cachedAuthStatus;
  });
  // isLoading state is only used internally - the actual isLoading returned is computed from authStatus
  // We keep this state to track if we're fetching, but the return value uses authStatus presence
  const [isLoading, setIsLoading] = useState(() => {
    const initialLoading = cachedAuthStatus === null;
    console.log('[useAuth] isLoading initializer:', initialLoading, 'cachedAuthStatus exists:', cachedAuthStatus !== null);
    return initialLoading;
  });
  const hasInitializedRef = useRef(cachedAuthStatus !== null);
  
  console.log('[useAuth] Current state - authStatus:', authStatus !== null ? 'exists' : 'null', 'isLoading:', isLoading, 'hasInitialized:', hasInitializedRef.current);

  useEffect(() => {
    console.log('[useAuth] useEffect running');
    // Skip if already initialized with cached data
    if (hasInitializedRef.current) {
      console.log('[useAuth] Skipping effect - already initialized');
      return;
    }
    hasInitializedRef.current = true;
    console.log('[useAuth] Effect running, cachedAuthStatus:', cachedAuthStatus !== null ? 'exists' : 'null');

    // If cache was populated between hook creation and effect run, use it
    if (cachedAuthStatus !== null) {
      console.log('[useAuth] Using cached status');
      setAuthStatus(cachedAuthStatus);
      setIsLoading(false);
      return;
    }

    // Fetch if we don't have cached status
    console.log('[useAuth] Fetching auth status');
    let cancelled = false;

    fetchAuthStatusOnce().then((status) => {
      if (!cancelled) {
        console.log('[useAuth] Auth status fetched:', status.isAuthenticated ? 'authenticated' : 'unauthenticated');
        // Update both cache and state atomically in a single batch
        // Use React's automatic batching (React 18+) to ensure both updates happen together
        cachedAuthStatus = status;
        // Update state together - React will batch these
        setAuthStatus(status);
        setIsLoading(false); // Once we have data, never loading again
        console.log('[useAuth] State updated - authStatus set, isLoading=false');
      } else {
        console.log('[useAuth] Effect cancelled, ignoring result');
      }
    });

    return () => {
      console.log('[useAuth] Effect cleanup');
      cancelled = true;
    };
  }, []);

  // Return cached values synchronously if available to prevent flickering
  // Use memoization to ensure stable return values
  // isLoading should be true ONLY when we don't have auth status data yet
  // Initialize ref with loading state if no cache exists - this ensures loading shows immediately
  const lastReturnValueRef = useRef<{ isLoading: boolean; isAuthenticated: boolean } | null>(
    cachedAuthStatus === null ? { isLoading: true, isAuthenticated: false } : null
  );
  
  const returnValue = useMemo(() => {
    // Use cache first, then state
    // IMPORTANT: Check cache synchronously on every render to ensure we always have the latest value
    const currentAuthStatus = cachedAuthStatus ?? authStatus;
    
    // isLoading is true ONLY if we have NO auth status data at all
    // Once we have data (even if unauthenticated), isLoading is false
    // This ensures loading state is shown immediately on first render when cache is empty
    const hasAuthData = currentAuthStatus !== null;
    const currentIsLoading = !hasAuthData;
    const isAuthenticated = currentAuthStatus?.isAuthenticated ?? false;
    
    console.log('[useAuth] useMemo - cachedAuthStatus:', cachedAuthStatus !== null ? 'exists' : 'null', 'authStatus:', authStatus !== null ? 'exists' : 'null', 'currentAuthStatus:', currentAuthStatus !== null ? (currentAuthStatus.isAuthenticated ? 'authenticated' : 'unauthenticated') : 'null', 'hasAuthData:', hasAuthData, 'currentIsLoading:', currentIsLoading, 'isAuthenticated:', isAuthenticated);
    
    const newValue = {
      isLoading: currentIsLoading,
      isAuthenticated,
    };
    
    // Only return a new object if values actually changed
    if (lastReturnValueRef.current &&
        lastReturnValueRef.current.isLoading === newValue.isLoading &&
        lastReturnValueRef.current.isAuthenticated === newValue.isAuthenticated) {
      console.log('[useAuth] useMemo - values unchanged, returning cached object');
      return lastReturnValueRef.current;
    }
    
    console.log('[useAuth] useMemo - values changed, returning new object');
    lastReturnValueRef.current = newValue;
    return newValue;
  }, [authStatus]); // Only depend on authStatus - when it's set, we have data and isLoading becomes false
  
  // Ensure we always have a valid return value - use the ref's initial value if useMemo hasn't computed yet
  // This prevents any blank state on the very first render
  const finalReturnValue = returnValue ?? lastReturnValueRef.current ?? { isLoading: true, isAuthenticated: false };

  const fetchAccessToken = useCallback(
    async ({ forceRefreshToken }: { forceRefreshToken?: boolean } = {}): Promise<string | null> => {
      // Use state value consistently
      const status = authStatus;
      if (!status?.isAuthenticated || !status.accessToken) {
        return null;
      }

      if (forceRefreshToken) {
        // Throttle token refreshes to prevent excessive API calls
        const now = Date.now();
        if (now - lastTokenFetchTime < TOKEN_REFRESH_COOLDOWN) {
          console.log('[useAuth] fetchAccessToken throttled, returning cached token');
          return status.accessToken;
        }
        
        console.log('[useAuth] fetchAccessToken called with forceRefreshToken=true');
        lastTokenFetchTime = now;
        
        try {
          // Don't clear cache until we have new data - fetch first, then update
          const response = await chrome.runtime.sendMessage({
            type: 'FETCH_AUTH_STATUS',
            url: `${WEB_APP_URL}/api/auth-status`,
          });

          if (response?.success) {
            // Update cache and state atomically
            cachedAuthStatus = response.data;
            authStatusPromise = null; // Reset promise so future calls use new cache
            setAuthStatus(response.data);
            return response.data.accessToken;
          }
        } catch (error) {
          console.error('Failed to refresh access token:', error);
        }
      }

      return status.accessToken;
    },
    [authStatus],
  );

  // Ensure we always return a stable object - use the memoized returnValue
  // and ensure fetchAccessToken reference is stable
  const stableReturn = useMemo(() => {
    console.log('[useAuth] Creating stable return object');
    return {
      isLoading: finalReturnValue.isLoading,
      isAuthenticated: finalReturnValue.isAuthenticated,
      fetchAccessToken,
    };
  }, [finalReturnValue.isLoading, finalReturnValue.isAuthenticated, fetchAccessToken]);

  console.log('[useAuth] Returning:', stableReturn);
  return stableReturn;
}

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  console.log('[ConvexClientProvider] Rendering');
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
