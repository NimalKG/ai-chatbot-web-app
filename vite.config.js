import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Vite plugin that serves /api/chat in local development (`npm run dev`)
 * using the exact same Vercel serverless handler in api/chat.js.
 */
function localApiPlugin() {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      server.middlewares.use('/api/chat', async (req, res, next) => {
        try {
          await import('dotenv/config');
          const { default: chatHandler } = await server.ssrLoadModule('/api/chat.js');
          await chatHandler(req, res);
        } catch (err) {
          console.error('[local-api] Failed to handle /api/chat:', err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Internal server error in local API dev middleware.' }));
          } else {
            next(err);
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          markdown: ['react-markdown', 'remark-gfm', 'rehype-highlight', 'highlight.js'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    globals: true,
    css: false,
  },
});
