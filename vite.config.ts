import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use relative base so builds work cleanly on both Vercel and GitHub Pages subpaths
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'lucide-react'],
          peerjs: ['peerjs'],
          coop: [
            './src/net/WssRelayTransport.ts',
            './src/net/CoopNetwork.ts',
            './src/net/CoopSyncManager.ts',
            './src/ui/CoopLobbyModal.tsx',
            './src/ui/CoopDisconnectModal.tsx',
            './src/game/PosterGenerator.ts',
          ],
        },
      },
    },
  },
});
