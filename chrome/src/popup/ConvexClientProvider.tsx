import { ReactNode, useState, useCallback, useContext, createContext, useEffect, useRef } from 'react';
import { ConvexReactClient } from 'convex/react';
import { ConvexProviderWithAuth } from 'convex/react';

interface AuthStatus {
  isAuthenticated: boolean;
  user: { id: string; email: string } | null;
  accessToken: string | null;
}

interface AuthContextValue {
  isLoading: boolean;
  isAuthenticated: boolean;
  user: { id: string; email: string } | null;
  fetchAccessToken: (options?: { forceRefreshToken?: boolean }) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Module-level promise cache to prevent concurrent fetches
let fetchPromise: Promise<AuthStatus> | null = null;
let cachedResult: AuthStatus | null = null;
let cacheTimestamp: number = 0;
let lastTokenFetchTime: number = 0;
const TOKEN_REFRESH_COOLDOWN = 5000;
const RESULT_CACHE_MS = 500; // Cache result for 500ms to handle rapid remounts

function fetchAuthStatus(): Promise<AuthStatus> {
  const now = Date.now();
  
  // If there's already a fetch in progress, return it
  if (fetchPromise) {
    return fetchPromise;
  }

  // If we have a recent cached result, return it immediately
  if (cachedResult && now - cacheTimestamp < RESULT_CACHE_MS) {
    return Promise.resolve(cachedResult);
  }

  // Create promise first, then assign atomically
  const promise = (async () => {
    if (!import.meta.env.VITE_WEB_APP_URL) {
      throw new Error('VITE_WEB_APP_URL environment variable is missing.');
    }
    try {
      const response = await fetch(`${import.meta.env.VITE_WEB_APP_URL}/api/auth-status`, {
        method: 'GET',
        credentials: 'include', // Include cookies automatically
      });

      let result: AuthStatus;
      if (response.ok) {
        const data = await response.json();
        result = {
          isAuthenticated: data.isAuthenticated ?? false,
          user: data.user ?? null,
          accessToken: data.accessToken ?? null,
        };
      } else {
        result = {
          isAuthenticated: false,
          user: null,
          accessToken: null,
        };
      }

      // Cache the result
      cachedResult = result;
      cacheTimestamp = Date.now();

      return result;
    } catch (error) {
      console.error('[AuthProvider] Failed to fetch auth status:', error);
      const result: AuthStatus = {
        isAuthenticated: false,
        user: null,
        accessToken: null,
      };
      cachedResult = result;
      cacheTimestamp = Date.now();
      return result;
    } finally {
      // Clear the promise after it resolves
      fetchPromise = null;
    }
  })();

  // Assign synchronously
  fetchPromise = promise;
  
  return promise;
}

function AuthProvider({ children }: { children: ReactNode }) {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  // Use ref to track latest authStatus without causing fetchAccessToken to change
  const authStatusRef = useRef<AuthStatus | null>(null);
  // Track if this component instance has initiated a fetch
  const hasInitiatedFetch = useRef(false);

  // Keep ref in sync with state
  useEffect(() => {
    authStatusRef.current = authStatus;
  }, [authStatus]);

  // Fetch auth status on mount - only once per component instance
  useEffect(() => {
    // Prevent this effect from running twice (React StrictMode)
    if (hasInitiatedFetch.current) {
      return;
    }
    hasInitiatedFetch.current = true;

    // Always use fetchAuthStatus - it handles deduplication internally
    fetchAuthStatus()
      .then(setAuthStatus)
      .catch(() => {
        setAuthStatus({
          isAuthenticated: false,
          user: null,
          accessToken: null,
        });
      });
  }, []);

  const fetchAccessToken = useCallback(
    async ({ forceRefreshToken }: { forceRefreshToken?: boolean } = {}): Promise<string | null> => {
      // Read from ref to get latest value without depending on state
      const currentStatus = authStatusRef.current;
      if (!currentStatus?.isAuthenticated || !currentStatus.accessToken) {
        return null;
      }

      if (forceRefreshToken) {
        // Throttle token refreshes
        const now = Date.now();
        if (now - lastTokenFetchTime < TOKEN_REFRESH_COOLDOWN) {
          return currentStatus.accessToken;
        }

        lastTokenFetchTime = now;

        // Use the shared fetch function which handles deduplication
        const status = await fetchAuthStatus();
        setAuthStatus(status);
        return status.accessToken;
      }

      return currentStatus.accessToken;
    },
    [], // Empty deps - read from ref to keep callback stable
  );

  const value: AuthContextValue = {
    isLoading: authStatus === null,
    isAuthenticated: authStatus?.isAuthenticated ?? false,
    user: authStatus?.user ?? null,
    fetchAccessToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const [convex] = useState(() => {
    if (!import.meta.env.VITE_CONVEX_URL) {
      throw new Error('VITE_CONVEX_URL is not set');
    }
    return new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);
  });

  return (
    <AuthProvider>
      <ConvexProviderWithAuth client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithAuth>
    </AuthProvider>
  );
}
