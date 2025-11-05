import React from 'react';
import { createRoot } from 'react-dom/client';
import './popup.css';

const Popup: React.FC = () => {
  return (
    <div className="p-5 text-center">
      <h1 className="text-2xl mb-3 text-gray-800">Hello World!</h1>
      <p className="text-sm text-gray-600 mb-2">Welcome to your Chrome Extension</p>
      <p className="text-sm text-gray-600 mb-2">Built with TypeScript + React</p>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Popup />);
}
