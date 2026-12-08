import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

/*
 * vite.config.ts: how the app is built (npm run build) and served while developing (npm run dev).
 * Runs on your computer and on Vercel only; none of this ships to the phone.
 * Docs: https://vite.dev/config/ and https://vite-pwa-org.netlify.app/
 */

// `npm run dev:phone` serves over https on your network so a phone can use the camera.
export default defineConfig({
  plugins: [
    react(),
    ...(process.env.HTTPS === '1' ? [basicSsl()] : []),
    // PWA: makes the app installable (the manifest below) and offline (the service worker).
    // If people don't get updates: autoUpdate swaps in the new version on their next visit or two.
    VitePWA({
      registerType: 'autoUpdate',
      // Extra files to keep offline. Add new images in public/ here too.
      includeAssets: ['favicon.png', 'logo.webp', 'logo-dark.webp', 'mark.webp', 'mark-dark.webp', 'mark-sm.webp', 'icons/apple-touch-icon.png'],
      // What the phone uses when installed: name under the icon, icons, colors.
      manifest: {
        name: "Where's That Tote",
        short_name: 'That Tote',
        description: 'Label your bins, list what’s inside, scan to find it.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FFFFFF',
        theme_color: '#FFFFFF',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the whole app, scanner included, so it works offline from the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,webp}'],
        // Any address (like /b/WT-004) opens the app offline, then React Router shows the right screen.
        navigateFallback: '/index.html',
      },
    }),
  ],
})
