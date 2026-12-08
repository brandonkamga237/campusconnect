import react from '@vitejs/plugin-react';
import { defineConfig, type ProxyOptions } from 'vite';

// Le navigateur ne parle qu'au serveur du frontend ; /api est relayé à la gateway.
// Même origine pour tout : aucune configuration CORS n'est nécessaire côté services.
const gateway = process.env.GATEWAY_URL ?? 'http://localhost:8080';

const proxy: Record<string, ProxyOptions> = {
  '/api': {
    target: gateway,
    changeOrigin: true,
    configure: (server) => {
      server.on('error', (_err, _req, res) => {
        if (!('writeHead' in res) || res.headersSent) return;
        res.writeHead(502, { 'Content-Type': 'application/problem+json' });
        res.end(JSON.stringify({ title: 'Bad Gateway', status: 502, code: 'GATEWAY_UNREACHABLE' }));
      });
    },
  },
};

export default defineConfig({
  plugins: [react()],
  // 3000 : adresse utilisée par auth-service dans les liens envoyés par email (FRONTEND_URL).
  server: { port: 3000, strictPort: true, proxy },
  preview: { port: 3000, strictPort: true, proxy },
});
