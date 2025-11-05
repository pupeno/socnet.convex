import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

// Plugin to copy manifest.json and icons to dist, and move popup.html to root
function copyManifestAndIcons() {
  return {
    name: 'copy-manifest-and-icons',
    writeBundle() {
      const distDir = resolve(__dirname, 'dist');
      const publicDir = resolve(__dirname, 'public');
      
      // Copy manifest.json
      copyFileSync(
        resolve(__dirname, 'manifest.json'),
        resolve(distDir, 'manifest.json')
      );
      
      // Move popup.html from src/popup/ to root if it exists and fix paths
      const popupSrcPath = resolve(distDir, 'src/popup/popup.html');
      const popupDestPath = resolve(distDir, 'popup.html');
      if (existsSync(popupSrcPath)) {
        let popupContent = readFileSync(popupSrcPath, 'utf-8');
        // Fix paths: change /assets/ to assets/ and ../assets/ to assets/
        popupContent = popupContent.replace(/("|')\/(assets\/)/g, '$1$2');
        popupContent = popupContent.replace(/("|')(\.\.\/)+assets\//g, '$1assets/');
        writeFileSync(popupDestPath, popupContent);
      }
      
      // Copy icons if they exist
      if (existsSync(publicDir)) {
        const iconsDir = resolve(distDir, 'icons');
        if (!existsSync(iconsDir)) {
          mkdirSync(iconsDir, { recursive: true });
        }
        
        const iconSizes = [16, 48, 128];
        iconSizes.forEach(size => {
          const iconPath = resolve(publicDir, `icon-${size}.png`);
          if (existsSync(iconPath)) {
            copyFileSync(iconPath, resolve(iconsDir, `icon-${size}.png`));
          }
        });
      }
    }
  };
}

export default defineConfig({
  base: './', // Use relative paths for Chrome extension
  plugins: [react(), copyManifestAndIcons()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/popup.html'),
        background: resolve(__dirname, 'src/background/background.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          return chunkInfo.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          // Keep popup.html at root level
          if (assetInfo.name === 'popup.html') {
            return '[name][extname]';
          }
          if (assetInfo.name?.endsWith('.css')) {
            return 'assets/[name]-[hash][extname]';
          }
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
});
