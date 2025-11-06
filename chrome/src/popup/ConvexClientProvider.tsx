import { ReactNode, useState, useCallback, useContext, createContext, useEffect, useRef } from 'react';
import { ConvexReactClient } from 'convex/react';
import { ConvexProviderWithAuth } from 'convex/react';

const WEB_APP_URL = import.meta.env.VITE_WEB_APP_URL;
if (!WEB_APP_URL) {
  throw new Error('VITE_WEB_APP_URL environment variable is missing.');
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

interface AuthContextValue {
  isLoading: boolean;
  isAuthenticated: boolean;
  fetchAccessToken: (options?: { forceRefreshToken?: boolean }) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Module-level promise cache to prevent concurrent fetches
let fetchPromise: Promise<AuthStatus> | null = null;
let lastTokenFetchTime: number = 0;
const TOKEN_REFRESH_COOLDOWN = 5000;

async function fetchAuthStatus(): Promise<AuthStatus> {
  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'FETCH_AUTH_STATUS',
      url: `${WEB_APP_URL}/api/auth-status`,
    })) as ChromeMessageResponse | undefined;

    if (response?.success && response.data) {
      return response.data;
    }
  } catch (error) {
    console.error('[AuthProvider] Failed to fetch auth status:', error);
  }

  return {
    isAuthenticated: false,
    user: null,
    accessToken: null,
  };
}

function AuthProvider({ children }: { children: ReactNode }) {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  // Use ref to track latest authStatus without causing fetchAccessToken to change
  const authStatusRef = useRef<AuthStatus | null>(null);

  // Keep ref in sync with state
  useEffect(() => {
    authStatusRef.current = authStatus;
  }, [authStatus]);

  // Fetch auth status on mount
  useEffect(() => {
    // If there's already a fetch in progress, wait for it
    if (fetchPromise) {
      fetchPromise.then(setAuthStatus).catch(() => {
        setAuthStatus({
          isAuthenticated: false,
          user: null,
          accessToken: null,
        });
      });
      return;
    }

    // Start new fetch
    fetchPromise = fetchAuthStatus();
    fetchPromise
      .then((status) => {
        setAuthStatus(status);
        fetchPromise = null;
      })
      .catch(() => {
        setAuthStatus({
          isAuthenticated: false,
          user: null,
          accessToken: null,
        });
        fetchPromise = null;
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

        // If there's already a fetch in progress, wait for it
        if (fetchPromise) {
          const status = await fetchPromise;
          return status.accessToken;
        }

        // Start new fetch
        fetchPromise = fetchAuthStatus();
        try {
          const status = await fetchPromise;
          setAuthStatus(status);
          return status.accessToken;
        } finally {
          fetchPromise = null;
        }
      }

      return currentStatus.accessToken;
    },
    [], // Empty deps - read from ref to keep callback stable
  );

  const value: AuthContextValue = {
    isLoading: authStatus === null,
    isAuthenticated: authStatus?.isAuthenticated ?? false,
    fetchAccessToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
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
    <AuthProvider>
      <ConvexProviderWithAuth client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithAuth>
    </AuthProvider>
  );
}
