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

interface ChromeMessageResponse {
  success: boolean;
  data?: AuthStatus;
  error?: string;
}

// Module-level cache to prevent multiple concurrent fetches
let authStatusPromise: Promise<AuthStatus> | null = null;
let cachedAuthStatus: AuthStatus | null = null;
let lastTokenFetchTime: number = 0;
let fetchInitiatedGlobally: boolean = false;
let hookInstanceCounter = 0;
const TOKEN_REFRESH_COOLDOWN = 5000; // Don't refresh more than once per 5 seconds

// Helper function to create the auth status fetch promise atomically
// This function should ONLY be called when we're sure no promise exists
function createAuthStatusPromise(): Promise<AuthStatus> {
  // Double-check that no promise exists (defensive programming)
  if (authStatusPromise) {
    return authStatusPromise;
  }
  
  // Create and assign promise atomically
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
      fetchInitiatedGlobally = false;
    }
  })();
  
  return authStatusPromise;
}

async function fetchAuthStatusOnce(): Promise<AuthStatus> {
  // Return cached value if available
  if (cachedAuthStatus !== null) {
    return cachedAuthStatus;
  }

  // Return existing promise if fetch is already in progress
  if (authStatusPromise) {
    return authStatusPromise;
  }

  // Create new fetch promise atomically
  // Note: fetchInitiatedGlobally should already be set by the caller
  authStatusPromise = createAuthStatusPromise();
  return authStatusPromise;
}

// Hook to fetch auth status from the web app
function useAuth() {
  const instanceId = useRef(++hookInstanceCounter).current;

  // Initialize state with cached value if available
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(() => {
    return cachedAuthStatus;
  });

  // Use a ref to track if we've initiated the fetch to prevent multiple fetches
  const fetchInitiatedRef = useRef(false);

  // Sync state with cache whenever cache is updated (for cases where cache is updated externally)
  // Use a ref to track the last cached value we've seen
  const lastCachedStatusRef = useRef<AuthStatus | null>(cachedAuthStatus);

  // Wrapper for setAuthStatus that prevents setting to null if cache exists
  // Use ref to access latest cachedAuthStatus without recreating callback
  const cachedAuthStatusRef = useRef(cachedAuthStatus);
  cachedAuthStatusRef.current = cachedAuthStatus;

  const setAuthStatusSafe = useCallback((newStatus: AuthStatus | null) => {
    // Never set to null if cache exists - always use cache in that case
    if (newStatus === null && cachedAuthStatusRef.current !== null) {
      setAuthStatus(cachedAuthStatusRef.current);
    } else {
      setAuthStatus(newStatus);
    }
  }, []);

  // Sync state with cache whenever cache is updated
  useEffect(() => {
    const lastCache = lastCachedStatusRef.current;
    const currentCache = cachedAuthStatus;

    // Check if cache actually changed (value-wise, not just reference)
    const cacheChanged =
      (lastCache === null && currentCache !== null) ||
      (lastCache !== null && currentCache === null) ||
      (lastCache !== null && currentCache !== null &&
        (lastCache.isAuthenticated !== currentCache.isAuthenticated ||
          lastCache.accessToken !== currentCache.accessToken));

    if (cacheChanged) {
      lastCachedStatusRef.current = currentCache;
      if (currentCache !== null && authStatus !== currentCache) {
        setAuthStatusSafe(currentCache);
      }
    }
  });

  useEffect(() => {
    // Check current state and cache
    const currentStatus = authStatus ?? cachedAuthStatus;

    // If we already have auth status (from state or cache), update state if needed and skip fetch
    if (currentStatus !== null) {
      // If we have cached status but state is null, update state
      if (authStatus === null && cachedAuthStatus !== null) {
        setAuthStatusSafe(cachedAuthStatus);
      }
      return;
    }

    // If there's already a promise in progress, subscribe to it
    // Check authStatusPromise FIRST as it's the most reliable indicator
    if (authStatusPromise) {
      let cancelled = false;
      authStatusPromise.then((status) => {
        if (!cancelled) {
          setAuthStatusSafe(status);
        }
      }).catch(() => {
        // Ignore errors
      });
      return () => {
        cancelled = true;
      };
    }

    // If we've already initiated a fetch (globally or locally), wait for it
    if (fetchInitiatedRef.current || fetchInitiatedGlobally) {
      // The promise should be created soon, but we need to wait for it
      // This shouldn't happen if authStatusPromise check above works, but keep as fallback
      return;
    }

    // Always call createAuthStatusPromise - it will check internally if promise exists
    // This ensures atomic check-and-set inside the function
    fetchInitiatedRef.current = true;
    fetchInitiatedGlobally = true;
    const promise = createAuthStatusPromise();
    
    let cancelled = false;
    promise.then((status) => {
      if (!cancelled) {
        // Set state immediately - this will trigger a re-render and ConvexProviderWithAuth will re-call useAuth
        setAuthStatusSafe(status);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount - setAuthStatusSafe is stable

  // Use cache for fetchAccessToken to keep it stable - don't depend on authStatus
  // This prevents ConvexProviderWithAuth from re-running effects when state updates
  const fetchAccessToken = useCallback(
    async ({ forceRefreshToken }: { forceRefreshToken?: boolean } = {}): Promise<string | null> => {
      // Always read from cache - this is the source of truth
      const currentCache = cachedAuthStatus;
      if (!currentCache?.isAuthenticated || !currentCache.accessToken) {
        return null;
      }

      if (forceRefreshToken) {
        // Throttle token refreshes to prevent excessive API calls
        const now = Date.now();
        if (now - lastTokenFetchTime < TOKEN_REFRESH_COOLDOWN) {
          return currentCache.accessToken;
        }

        lastTokenFetchTime = now;

        // If there's already a promise in progress, wait for it instead of making a new request
        if (authStatusPromise) {
          const status = await authStatusPromise;
          return status.accessToken;
        }

        // Otherwise, use the shared fetch mechanism
        const status = await fetchAuthStatusOnce();
        return status.accessToken;
      }

      return currentCache.accessToken;
    },
    [], // Empty deps - always read from cache directly
  );

  // Always compute values directly from module-level cache every render
  // Don't use useMemo - compute directly to ensure we always see latest cache value
  // Reading from module-level variable is cheap, and this ensures no stale values
  const currentCache = cachedAuthStatus;
  const isAuthenticated = currentCache?.isAuthenticated ?? false;
  const isLoading = currentCache === null;

  // Return new object each render to ensure ConvexProviderWithAuth sees updates
  // fetchAccessToken is already memoized with useCallback
  return {
    isLoading,
    isAuthenticated,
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
