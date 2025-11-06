import { ReactNode, useState } from 'react';
import { ConvexReactClient } from 'convex/react';
import { ConvexProvider } from 'convex/react';

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const [convex] = useState(() => {
    const convexUrl = import.meta.env.VITE_CONVEX_URL;
    if (!convexUrl) {
      throw new Error('VITE_CONVEX_URL is not set');
    }
    return new ConvexReactClient(convexUrl);
  });

  return <ConvexProvider client={convex}>{children}</ConvexProvider>;
}
