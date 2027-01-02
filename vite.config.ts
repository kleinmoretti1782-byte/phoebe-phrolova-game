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
          systems: [
            './src/game/CosmeticsCatalog.ts',
            './src/systems/ResonanceChain.ts',
            './src/systems/EchoSonata.ts',
            './src/systems/Achievements.ts',
          ],
          engine: [
            './src/engine/VFXEngine.ts',
            './src/engine/StaticMapCache.ts',
            './src/engine/ParticleSystem.ts',
            './src/engine/AudioBeatEngine.ts',
            './src/audio/BeatAnalyzer.ts',
            './src/input/GamepadManager.ts',
            './src/modes/CustomStageWorkshop.ts',
            './src/modes/GhostReplay.ts',
            './src/engine/ActionSpriteManager.ts',
            './src/engine/CameraDirector.ts',
            './src/game/Renderer.ts',
          ],
          coop: [
            './src/net/WssRelayTransport.ts',
            './src/net/CoopNetwork.ts',
            './src/net/CoopSyncManager.ts',
          ],
          modals: [
            './src/ui/CoopLobbyModal.tsx',
            './src/ui/CoopDisconnectModal.tsx',
            './src/game/PosterGenerator.ts',
            './src/ui/IllusiveMapModal.tsx',
            './src/ui/IllusiveEventModal.tsx',
            './src/ui/IllusiveShopCampModal.tsx',
            './src/ui/GachaModal.tsx',
            './src/ui/ArmoryModal.tsx',
            './src/ui/AchievementHallModal.tsx',
            './src/ui/MetaShopModal.tsx',
            './src/ui/EmoteGalleryModal.tsx',
            './src/ui/HologramPrepModal.tsx',
            './src/ui/WorkshopModal.tsx',
            './src/ui/EchoLoadoutModal.tsx',
            './src/ui/GameOverModal.tsx',
            './src/ui/GuideModal.tsx',
            './src/ui/SettingsModal.tsx',
          ],
        },
      },
    },
  },
});
