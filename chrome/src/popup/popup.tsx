import React from 'react';
import { createRoot } from 'react-dom/client';
import './popup.css';
import { ConvexClientProvider } from './ConvexClientProvider';
import { Authenticated, Unauthenticated, useConvexAuth, useQuery } from 'convex/react';
import { useAuth } from './ConvexClientProvider';
import { api } from '../../../convex/_generated/api';

const WEB_APP_URL = import.meta.env.VITE_WEB_APP_URL;
if (!WEB_APP_URL) {
  throw new Error('VITE_WEB_APP_URL environment variable is missing.');
}

const Popup: React.FC = () => {
  const openWebApp = (path: string) => {
    chrome.tabs.create({ url: `${WEB_APP_URL}${path}` });
  };

  const auth = useConvexAuth();
  const { isLoading, isAuthenticated } = auth;

  return (
    <div className="p-5 text-center">
      <h1 className="text-2xl mb-3 text-gray-800">Hello World!</h1>
      <p className="text-sm text-gray-600 mb-2">Welcome to your Chrome Extension</p>

      {isLoading ? (
        <div className="mt-4">
          <p className="text-sm text-gray-600">Loading...</p>
        </div>
      ) : (
        <>
          <Authenticated>
            <AuthenticatedContent />
          </Authenticated>

          <Unauthenticated>
            <SignInForm onSignIn={() => openWebApp('/sign-in')} onSignUp={() => openWebApp('/sign-up')} />
          </Unauthenticated>
        </>
      )}
    </div>
  );
};

const AuthenticatedContent: React.FC = () => {
  const { user } = useAuth();
  const channels = useQuery(api.channels.list);
  const [isRunning, setIsRunning] = React.useState(false);
  const [nextAction, setNextAction] = React.useState<string | null>(null);
  const [nextTickTimestamp, setNextTickTimestamp] = React.useState<number | null>(null);
  const [countdown, setCountdown] = React.useState<number | null>(null);

  // Update countdown every second
  React.useEffect(() => {
    if (!isRunning || !nextTickTimestamp) {
      setCountdown(null);
      return;
    }

    const updateCountdown = () => {
      const now = Date.now();
      const remaining = Math.max(0, Math.floor((nextTickTimestamp - now) / 1000));
      setCountdown(remaining);
    };

    // Update immediately
    updateCountdown();

    // Update every second
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [isRunning, nextTickTimestamp]);

  React.useEffect(() => {
    // Check initial status
    chrome.runtime.sendMessage({ action: 'getStatus' }, (response) => {
      if (response?.running !== undefined) {
        setIsRunning(response.running);
      }
      if (response?.nextTickTimestamp) {
        setNextTickTimestamp(response.nextTickTimestamp);
      }
    });

    // Load initial navigation state
    chrome.storage.local.get('navigationState', (result) => {
      if (result.navigationState) {
        setIsRunning(result.navigationState.isRunning);
        setNextAction(result.navigationState.nextAction);
        setNextTickTimestamp(result.navigationState.nextTickTimestamp || null);
      }
    });

    // Listen for storage changes
    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes.navigationState) {
        const state = changes.navigationState.newValue;
        if (state) {
          setIsRunning(state.isRunning);
          setNextAction(state.nextAction);
          setNextTickTimestamp(state.nextTickTimestamp || null);
        } else {
          // Storage was cleared (stopped)
          setIsRunning(false);
          setNextAction(null);
          setNextTickTimestamp(null);
        }
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  const handleStart = () => {
    chrome.runtime.sendMessage({ action: 'start' }, (response) => {
      if (response?.success) {
        setIsRunning(true);
      }
    });
  };

  const handleStop = () => {
    chrome.runtime.sendMessage({ action: 'stop' }, (response) => {
      if (response?.success) {
        setIsRunning(false);
        setNextAction(null);
        setNextTickTimestamp(null);
        setCountdown(null);
      }
    });
  };

  const getProfileUrl = (platform: 'threads', handle: string): string => {
    if (platform === 'threads') {
      return `https://www.threads.com/@${handle}`;
    } else {
      throw new Error(`Unsupported platform: ${platform} for ${handle}`);
    }
  };

  const openChannel = (platform: 'threads', handle: string) => {
    chrome.tabs.create({ url: getProfileUrl(platform, handle) });
  };

  return (
    <>
      <p className="text-sm text-gray-600 mb-2">Built with TypeScript + React</p>

      {user && (
        <div className="mt-4 p-3 bg-gray-100 rounded">
          <p className="text-sm text-gray-700">
            <strong>Signed in as:</strong> {user.email}
          </p>
        </div>
      )}

      {/* Channels List */}
      <div className="mt-4">
        <h2 className="text-lg font-semibold text-gray-800 mb-2">Channels</h2>
        {channels === undefined ? (
          <p className="text-sm text-gray-600">Loading channels...</p>
        ) : channels.length === 0 ? (
          <p className="text-sm text-gray-600">No channels found. Add channels in the web app.</p>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {channels.map((channel) => (
              <div
                key={channel._id}
                onClick={() => openChannel(channel.platform, channel.handle)}
                className="p-2 bg-gray-50 rounded border border-gray-200 hover:bg-gray-100 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase text-gray-500">
                    Threads
                  </span>
                  <span className="text-sm text-gray-700">@{channel.handle}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isRunning && nextAction && countdown !== null && (
        <div className="mt-4 p-3 bg-blue-50 rounded border border-blue-200">
          <p className="text-sm text-gray-700 mb-1">
            <strong>Next:</strong> {nextAction}
          </p>
          <p className="text-lg font-semibold text-blue-600">
            {countdown > 0 ? `${countdown}s` : 'Executing...'}
          </p>
        </div>
      )}

      <div className="mt-4">
        {isRunning ? (
          <button
            onClick={handleStop}
            className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 transition-colors w-full"
          >
            Stop
          </button>
        ) : (
          <button
            onClick={handleStart}
            className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors w-full"
          >
            Start
          </button>
        )}
      </div>
    </>
  );
};

const SignInForm: React.FC<{ onSignIn: () => void; onSignUp: () => void }> = ({ onSignIn, onSignUp }) => {
  return (
    <div className="flex flex-col gap-4 mt-4">
      <p className="text-sm text-gray-600">Log in to continue</p>
      <button
        onClick={onSignIn}
        className="bg-gray-800 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition-colors"
      >
        Sign in
      </button>
      <button
        onClick={onSignUp}
        className="bg-gray-800 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition-colors"
      >
        Sign up
      </button>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <ConvexClientProvider>
      <Popup />
    </ConvexClientProvider>
  );
}
