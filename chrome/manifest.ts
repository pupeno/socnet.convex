import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: 'SocNet Extension',
  version: '1.0.0',
  description: 'A Chrome extension built with TypeScript and React',
  permissions: ['storage', 'activeTab', 'tabs', 'cookies'],
  host_permissions: ['http://localhost:3000/*', 'https://*/*'],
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
