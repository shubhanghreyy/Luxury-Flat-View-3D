import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_PROXY_TARGET || 'http://localhost:5050';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: { '/api': target, '/uploads': target },
    },
    build: {
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: { manualChunks: { three: ['three', '@react-three/fiber', '@react-three/drei'] } },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.js',
      css: false,
    },
  };
});
