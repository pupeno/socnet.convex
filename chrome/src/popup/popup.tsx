import React from 'react';
import { createRoot } from 'react-dom/client';
import './popup.css';
import { ConvexClientProvider } from './ConvexClientProvider';
import { useQuery, Authenticated, Unauthenticated, useConvexAuth } from 'convex/react';
import { api } from '../../../convex/_generated/api';

const WEB_APP_URL = import.meta.env.VITE_WEB_APP_URL;
if (!WEB_APP_URL) {
  throw new Error('VITE_WEB_APP_URL is not set');
}

const Popup: React.FC = () => {
  const openWebApp = (path: string) => {
    chrome.tabs.create({ url: `${WEB_APP_URL}${path}` });
  };

  const auth = useConvexAuth();
  const { isLoading, isAuthenticated } = auth;

  // Debug logging - log the entire auth object to see what's happening
  React.useEffect(() => {
    console.log('[Popup] Render - isLoading:', isLoading, 'isAuthenticated:', isAuthenticated, 'full auth object:', auth);
  }, [isLoading, isAuthenticated, auth]);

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
  // Test the Convex connection by querying data
  const data = useQuery(api.myFunctions.listNumbers, { count: 10 });

  return (
    <>
      <p className="text-sm text-gray-600 mb-2">Built with TypeScript + React</p>

      <div className="mt-4 p-3 bg-gray-100 rounded">
        <h2 className="text-lg font-semibold mb-2">Convex Connection Test</h2>
        {data === undefined ? (
          <p className="text-sm text-gray-600">Loading...</p>
        ) : data ? (
          <div className="text-left">
            <p className="text-sm text-gray-700 mb-1">
              <strong>Status:</strong> <span className="text-green-600">Connected ✓</span>
            </p>
            <p className="text-sm text-gray-700 mb-1">
              <strong>Viewer:</strong> {data.viewer ?? 'Anonymous'}
            </p>
            <p className="text-sm text-gray-700">
              <strong>Numbers:</strong> {data.numbers.length === 0 ? 'None yet' : data.numbers.join(', ')}
            </p>
          </div>
        ) : (
          <p className="text-sm text-red-600">Failed to connect</p>
        )}
      </div>
    </>
  );
};

const SignInForm: React.FC<{ onSignIn: () => void; onSignUp: () => void }> = ({ onSignIn, onSignUp }) => {
  return (
    <div className="flex flex-col gap-4 mt-4">
      <p className="text-sm text-gray-600">Log in to see the numbers</p>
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
