import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/coffee-pos-web/',
  plugins: [vue(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/coffee-pos-web/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/coffee-pos-web\/api/, '/api'),
      },
      '/coffee-pos-web/socket.io': {
        target: 'http://localhost:5000',
        ws: true,
        rewrite: (path) => path.replace(/^\/coffee-pos-web/, ''),
      },
    },
  },
})
