import { defineManifest } from '@crxjs/vite-plugin';
import { loadEnv } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default function createManifest(mode: string) {
  const env = loadEnv(mode, __dirname, 'VITE_');
  const webAppUrl = env.VITE_WEB_APP_URL;

  if (!webAppUrl) {
    throw new Error('VITE_WEB_APP_URL environment variable is missing.');
  }

  return defineManifest({
    manifest_version: 3,
    name: 'SocNet Extension',
    version: '1.0.0',
    description: 'A Chrome extension built with TypeScript and React',
    permissions: ['storage', 'activeTab', 'tabs', 'cookies', 'scripting'],
    host_permissions: [`${webAppUrl}/*`, 'https://www.threads.com/*'],
    action: {
      default_popup: 'src/popup/popup.html',
      default_icon: {
        '16': 'icon-16.png',
        '48': 'icon-48.png',
        '128': 'icon-128.png',
      },
    },
    background: {
      service_worker: 'src/background/background.ts',
      type: 'module',
    },
    icons: {
      '16': 'icon-16.png',
      '48': 'icon-48.png',
      '128': 'icon-128.png',
    },
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'self'",
    },
  });
}
