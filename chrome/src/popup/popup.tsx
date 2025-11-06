import React from 'react';
import { createRoot } from 'react-dom/client';
import './popup.css';
import { ConvexClientProvider } from './ConvexClientProvider';
import { useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';

const Popup: React.FC = () => {
  // Test the Convex connection by querying data
  const data = useQuery(api.myFunctions.listNumbers, { count: 10 });

  return (
    <div className="p-5 text-center">
      <h1 className="text-2xl mb-3 text-gray-800">Hello World!</h1>
      <p className="text-sm text-gray-600 mb-2">Welcome to your Chrome Extension</p>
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
