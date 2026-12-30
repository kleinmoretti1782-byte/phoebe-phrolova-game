import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LoadedAssets } from './engine/AssetLoader';
import { getDailySeed } from './engine/SeededRNG';
import { GameEngine } from './game/GameEngine';
import { META_UPGRADE_DEFS, getUpgradeCost, loadMetaSave, loadSettings, saveMetaSave } from './game/MetaStorage';
import type { BiomeStage, DifficultyId, EmoteIndex, GameMode, GameSettings, HudSnapshot, MetaSave, MetaUpgrades } from './game/types';
import { EchoLoadoutModal } from './ui/EchoLoadoutModal';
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
    const st = Number(p.get('stage') ?? '1');
    const initialStage: BiomeStage = st === 2 ? 2 : st === 3 ? 3 : 1;
    return { initialSeed: seed || getDailySeed(), isChallenge, initialStage };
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
  const [lastModeUsed, setLastModeUsed] = useState<GameMode>(urlParams.isChallenge ? 'challenge' : 'standard');
  const [lastDifficulty, setLastDifficulty] = useState<DifficultyId>('inferno');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(
      canvas,
      (snap) => {
        setHud(snap);
        if (engineRef.current) setMetaSave(engineRef.current.metaSave);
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

  const handleStart = (seed: string, mode: GameMode, difficulty: DifficultyId) => {
    const clean = seed.trim().toUpperCase() || getDailySeed();
    setLastSeedUsed(clean);
    setLastModeUsed(mode);
    setLastDifficulty(difficulty);
    setShowShop(false);
    setShowGallery(false);
    setShowPoster(false);
    engineRef.current?.startRun(clean, mode, difficulty, urlParams.initialStage);
  };

  const handleBuyMetaUpgrade = (key: keyof MetaUpgrades) => {
    const def = META_UPGRADE_DEFS.find((d) => d.key === key);
    if (!def) return;
    const rank = metaSave.upgrades[key];
    if (rank >= def.maxRank) return;
    const cost = getUpgradeCost(def, rank);
    if (metaSave.tickets < cost) return;
    const next: MetaSave = { ...metaSave, tickets: metaSave.tickets - cost, upgrades: { ...metaSave.upgrades, [key]: rank + 1 } };
    saveMetaSave(next);
    setMetaSave(next);
    engineRef.current?.setMetaSave(next);
  };

  const phase = hud?.phase ?? 'menu';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#a6d482] font-storybook text-ink">
      <canvas ref={canvasRef} className="block h-full w-full cursor-crosshair" />

      {phase === 'menu' && (
        <MainMenu
          initialSeed={urlParams.initialSeed}
          initialIsChallenge={urlParams.isChallenge}
          metaTickets={metaSave.tickets}
          bestSurvivalSec={metaSave.bestSurvivalSec}
          totalRuns={metaSave.totalRuns}
          hologramClears={metaSave.hologramClears}
          redMobKills={metaSave.redMobKills}
          onStart={handleStart}
          onOpenShop={() => setShowShop(true)}
          onOpenGallery={() => setShowGallery(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {hud && (phase === 'playing' || phase === 'paused' || phase === 'levelup' || phase === 'loadout') && (
        <GameHUD
          hud={hud}
          onPause={() => engineRef.current?.togglePause()}
          onOpenSettings={() => setShowSettings(true)}
          onOpenLoadout={() => engineRef.current?.toggleLoadout()}
          onSwitchLeader={(to) => engineRef.current?.getInput().triggerSwitch(to)}
          onTriggerSkill={() => engineRef.current?.getInput().triggerSkill()}
          onTriggerLib={() => engineRef.current?.getInput().triggerLiberation()}
          onTriggerEcho={() => engineRef.current?.getInput().triggerEcho()}
          onTriggerAbsorb={() => engineRef.current?.getInput().triggerAbsorb()}
          onTriggerParry={() => engineRef.current?.getInput().triggerParry()}
          onTriggerEmote={(idx: EmoteIndex) => engineRef.current?.triggerEmoteHotkey(idx)}
        />
      )}

      {hud && phase === 'loadout' && (
        <EchoLoadoutModal
          equipped={hud.equippedEchoes}
          inventory={hud.echoInventory}
          costUsed={hud.echoCostUsed}
          costMax={hud.echoCostMax}
          activeSonatas={hud.activeSonatas}
          onAutoEquip={() => engineRef.current?.autoEquipOptimal()}
          onToggleEquip={(uid) => engineRef.current?.toggleEquipEcho(uid)}
          onPromoteMain={(uid) => engineRef.current?.promoteMainEcho(uid)}
          onClose={() => engineRef.current?.toggleLoadout()}
        />
      )}

      {hud && phase === 'levelup' && (
        <LevelUpModal
          level={hud.level}
          choices={hud.upgradeChoices}
          onSelect={(id) => engineRef.current?.selectUpgrade(id)}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => handleStart(lastSeedUsed, lastModeUsed, lastDifficulty)}
          onOpenSettings={() => setShowSettings(true)}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {hud && hud.summary && (phase === 'victory' || phase === 'gameover') && (
        <GameOverModal
          summary={hud.summary}
          onOpenPoster={() => setShowPoster(true)}
          onContinueEndless={() => engineRef.current?.continueEndless()}
          onRestart={() => handleStart(lastSeedUsed, lastModeUsed, lastDifficulty)}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {showPoster && hud?.summary && (
        <SharePosterModal summary={hud.summary} assets={assets} onClose={() => setShowPoster(false)} />
      )}

      {showShop && (
        <MetaShopModal save={metaSave} onBuyUpgrade={handleBuyMetaUpgrade} onClose={() => setShowShop(false)} />
      )}

      {showGallery && <EmoteGalleryModal onClose={() => setShowGallery(false)} />}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={(next) => { setSettings(next); engineRef.current?.updateSettings(next); }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
