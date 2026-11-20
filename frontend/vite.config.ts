import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'strip-debug-logs',
      transform(code, id) {
        if (mode === 'production' && !id.includes('node_modules') && /\.[jt]sx?$/.test(id)) {
          return {
            code: code.replace(/console\.(debug|log)\([^)]*\);?/g, ''),
            map: null,
          };
        }
      },
    },
  ],
  server: {
    port: 5173,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
  },
}));
