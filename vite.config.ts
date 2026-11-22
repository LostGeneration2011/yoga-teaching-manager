
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
  strategies: 'injectManifest',
  srcDir: 'src',
  filename: 'sw.ts',
  registerType: 'autoUpdate',
  manifest: false,

  devOptions: {
    enabled: true,
    type: 'module',
  },

  includeAssets: [
    'favicon.svg',
    'icons.svg',
    'app-icon.svg',
  ],

  injectManifest: {
    globPatterns: [
      '**/*.{js,css,html,ico,png,svg,woff2,webmanifest}',
    ],
    maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
  },
}),
  ],
})
