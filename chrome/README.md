# Chrome Extension

A Chrome extension built with TypeScript, React, and Vite following modern best practices.

## Structure

```
chrome/
├── src/
│   ├── popup/          # Popup UI components
│   │   ├── popup.html  # Popup HTML entry point
│   │   ├── popup.tsx   # React component
│   │   └── popup.css   # Styles
│   └── background/     # Background service worker
│       └── background.ts
├── dist/               # Build output (generated, gitignored)
├── manifest.json       # Extension manifest (Manifest V3)
├── vite.config.ts      # Build configuration
└── tsconfig.json       # TypeScript configuration
```

## Getting Started

### 1. Install Dependencies

```bash
cd chrome
npm install
```

### 2. Add Icons (Optional but Recommended)

Place PNG icons in `chrome/public/`:
- `icon-16.png` (16x16 pixels)
- `icon-48.png` (48x48 pixels)
- `icon-128.png` (128x128 pixels)

If icons are missing, the extension will still work but may show default icons.

### 3. Build the Extension

```bash
npm run build
```

This creates a `dist/` directory with the compiled extension.

### 4. Load in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `chrome/dist` directory

### 5. Test the Extension

Click the extension icon in Chrome's toolbar to see the "Hello World" popup.

## Development

### Watch Mode

For development with auto-rebuild on changes:

```bash
npm run dev
```

After making changes:
1. The extension will rebuild automatically
2. Go to `chrome://extensions/`
3. Click the refresh icon on your extension card
4. Test your changes

## Manifest V3

This extension uses Manifest V3, the latest Chrome extension standard, which:
- Uses service workers instead of background pages
- Implements stricter Content Security Policy
- Provides better security and performance
- Better resource management

## Features

- ✅ TypeScript for type safety
- ✅ React 19 for UI components
- ✅ Vite for fast builds and hot module replacement
- ✅ Manifest V3 compliance
- ✅ Modern ES modules
- ✅ CSS support
- ✅ Path aliases (`@/` points to `src/`)

## Next Steps

- Add content scripts in `src/content/`
- Add options page in `src/options/`
- Configure permissions in `manifest.json`
- Add more React components in `src/components/`
