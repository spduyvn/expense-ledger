import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      '@app-entry': fileURLToPath(new URL(mode === 'android' ? './src/mobile/main.js' : './src/web-entry.js', import.meta.url))
    }
  },
  build: {
    // Bản đóng gói cho APK nằm riêng để không lẫn với bản web.
    outDir: mode === 'android' ? 'dist-android' : 'dist'
  },
  server: {
    port: 3000,
    strictPort: true
  },
  plugins: [
    vue(),
    VitePWA({
      // APK đã chứa sẵn giao diện; service worker chỉ làm giữ lại bản cũ sau khi cập nhật.
      disable: mode === 'android',
      registerType: 'autoUpdate',
      // Font đóng gói sẵn cũng phải có trong cache để dùng được khi mất mạng.
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'] },
      manifest: {
        name: 'DMoney',
        short_name: 'DMoney',
        description: 'Ghi chép thu chi hàng ngày',
        theme_color: '#f5f1e6',
        background_color: '#f5f1e6',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
}))
