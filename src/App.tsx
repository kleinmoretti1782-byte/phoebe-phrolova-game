import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LoadedAssets } from './engine/AssetLoader';
import { getDailySeed } from './engine/SeededRNG';
import { GameEngine } from './game/GameEngine';
import { META_UPGRADE_DEFS, getUpgradeCost, loadMetaSave, loadSettings, saveMetaSave } from './game/MetaStorage';
import type { EmoteIndex, GameMode, GameSettings, HudSnapshot, MetaSave, MetaUpgrades } from './game/types';
import { EmoteGalleryModal } from './ui/EmoteGalleryModal';
import { GameHUD } from './ui/GameHUD';
import { GameOverModal } from './ui/GameOverModal';
import { LevelUpModal } from './ui/LevelUpModal';
import { MainMenu } from './ui/MainMenu';
import { MetaShopModal } from './ui/MetaShopModal';
import { PauseModal } from './ui/PauseModal';
import { SettingsModal } from './ui/SettingsModal';
import { SharePosterModal } from './ui/SharePosterModal';

export function App(): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const urlParams = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    const seed = (p.get('seed') ?? '').trim().toUpperCase();
    const isChallenge = p.get('mode') === 'challenge' && Boolean(seed);
    return {
      initialSeed: seed || getDailySeed(),
      isChallenge,
    };
  }, []);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [assets, setAssets] = useState<LoadedAssets | null>(null);
  const [metaSave, setMetaSave] = useState<MetaSave>(() => loadMetaSave());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());

  const [showShop, setShowShop] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPoster, setShowPoster] = useState(false);
  const [lastSeedUsed, setLastSeedUsed] = useState(urlParams.initialSeed);
  const [lastModeUsed, setLastModeUsed] = useState<GameMode>(
    urlParams.isChallenge ? 'challenge' : 'standard'
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(
      canvas,
      (snap) => {
        setHud(snap);
        if (engineRef.current) {
          setMetaSave(engineRef.current.metaSave);
        }
      },
      (loaded) => setAssets(loaded)
    );
    engineRef.current = engine;
    void engine.init();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = (seed: string, mode: GameMode, isDaily: boolean) => {
    const clean = seed.trim().toUpperCase() || getDailySeed();
    setLastSeedUsed(clean);
    setLastModeUsed(mode);
    setShowShop(false);
    setShowGallery(false);
    setShowPoster(false);
    engineRef.current?.startRun(clean, mode, isDaily);
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const handleBuyMetaUpgrade = (key: keyof MetaUpgrades) => {
    const def = META_UPGRADE_DEFS.find((d) => d.key === key);
    if (!def) return;
    const rank = metaSave.upgrades[key];
    if (rank >= def.maxRank) return;
    const cost = getUpgradeCost(def, rank);
    if (metaSave.tickets < cost) return;
    const next: MetaSave = {
      ...metaSave,
      tickets: metaSave.tickets - cost,
      upgrades: { ...metaSave.upgrades, [key]: rank + 1 },
    };
    saveMetaSave(next);
    setMetaSave(next);
    engineRef.current?.setMetaSave(next);
  };

  const phase = hud?.phase ?? 'menu';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#a8d585] font-storybook text-ink">
      {/* Independent 60fps HTML5 Canvas 2D Game World */}
      <canvas ref={canvasRef} className="block h-full w-full cursor-crosshair" />

      {/* Main Menu */}
      {phase === 'menu' && (
        <MainMenu
          initialSeed={urlParams.initialSeed}
          initialIsChallenge={urlParams.isChallenge}
          metaTickets={metaSave.tickets}
          bestSurvivalSec={metaSave.bestSurvivalSec}
          totalRuns={metaSave.totalRuns}
          onStart={handleStart}
          onOpenShop={() => setShowShop(true)}
          onOpenGallery={() => setShowGallery(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && (phase === 'playing' || phase === 'paused' || phase === 'levelup') && (
        <GameHUD
          hud={hud}
          onPause={() => engineRef.current?.togglePause()}
          onOpenSettings={() => setShowSettings(true)}
          onTriggerBeat={() => engineRef.current?.getInput().triggerBeat()}
          onTriggerOverdrive={() => engineRef.current?.getInput().triggerOverdrive()}
          onTriggerEmote={(idx: EmoteIndex) => engineRef.current?.triggerEmoteHotkey(idx)}
        />
      )}

      {/* Level Up 3-Choice Draft */}
      {hud && phase === 'levelup' && (
        <LevelUpModal
          level={hud.level}
          choices={hud.upgradeChoices}
          rerollCost={hud.rerollCost}
          totalTickets={hud.totalMetaTickets}
          onSelect={(id) => engineRef.current?.selectUpgrade(id)}
          onToggleLock={(id) => engineRef.current?.toggleLockChoice(id)}
          onReroll={() => engineRef.current?.rerollChoices()}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => handleStart(lastSeedUsed, lastModeUsed, false)}
          onOpenSettings={() => setShowSettings(true)}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Victory / Game Over Modal */}
      {hud && hud.summary && (phase === 'victory' || phase === 'gameover') && (
        <GameOverModal
          summary={hud.summary}
          onOpenPoster={() => setShowPoster(true)}
          onContinueEndless={() => engineRef.current?.continueEndless()}
          onRestart={() => handleStart(lastSeedUsed, lastModeUsed, false)}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Share Poster Generator Modal */}
      {showPoster && hud?.summary && (
        <SharePosterModal
          summary={hud.summary}
          assets={assets}
          onClose={() => setShowPoster(false)}
        />
      )}

      {/* Meta Shop & Codex */}
      {showShop && (
        <MetaShopModal
          save={metaSave}
          onBuyUpgrade={handleBuyMetaUpgrade}
          onClose={() => setShowShop(false)}
        />
      )}

      {/* 12-Emote High-Res Gallery */}
      {showGallery && <EmoteGalleryModal onClose={() => setShowGallery(false)} />}

      {/* Audio / Beat Calibration Settings */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
