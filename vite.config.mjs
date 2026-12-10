import { resolve } from 'node:path';
import { loadEnv } from 'vite';
import { createCampusApiMiddleware } from './server/campus-api.mjs';

export default ({ mode }) => {
  const root = process.cwd();
  const apiMiddleware = createCampusApiMiddleware(loadEnv(mode, root, ['SUPABASE_', 'BCC_']));
  return {
    server: {
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**', '**/server/**'],
      },
    },
    build: {
      rollupOptions: {
        input: {
          main: resolve(root, 'index.html'),
          admin: resolve(root, 'admin.html'),
        },
      },
    },
    plugins: [
      {
        name: 'campus-api',
        configureServer(server) {
          server.middlewares.use(apiMiddleware);
        },
        configurePreviewServer(server) {
          server.middlewares.use(apiMiddleware);
        },
      },
    ],
  };
};
