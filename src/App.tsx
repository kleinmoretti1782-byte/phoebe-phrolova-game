import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LoadedAssets } from './engine/AssetLoader';
import { getDailySeed } from './engine/SeededRNG';
import { GameEngine } from './game/GameEngine';
import { ACHIEVEMENTS, evaluateNewAchievements } from './game/GachaDataBank';
import { META_UPGRADE_DEFS, claimV31Gift, getUpgradeCost, loadMetaSave, loadSettings, saveMetaSave } from './game/MetaStorage';
import type { BiomeStage, CharacterId, DifficultyId, EmoteIndex, GameMode, GameSettings, HudSnapshot, MetaSave, MetaUpgrades, SkinId, UpgradeMetaphorId, WeaponId } from './game/types';
import { ArmoryModal } from './ui/ArmoryModal';
import { EchoLoadoutModal } from './ui/EchoLoadoutModal';
import { EmoteGalleryModal } from './ui/EmoteGalleryModal';
import { GachaModal } from './ui/GachaModal';
import { GameHUD } from './ui/GameHUD';
import { GameOverModal } from './ui/GameOverModal';
import { GuideModal } from './ui/GuideModal';
import { HologramPrepModal } from './ui/HologramPrepModal';
import { LevelUpModal } from './ui/LevelUpModal';
import { MainMenu } from './ui/MainMenu';
import { MetaShopModal } from './ui/MetaShopModal';
import { PauseModal } from './ui/PauseModal';
import { SettingsModal } from './ui/SettingsModal';
import { SharePosterModal } from './ui/SharePosterModal';
import { TrainingPanel } from './ui/TrainingPanel';

export function App(): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const urlParams = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    const seed = (p.get('seed') ?? '').trim().toUpperCase();
    const isChallenge = p.get('mode') === 'challenge' && Boolean(seed);
    const st = Number(p.get('stage') ?? '1');
    const initialStage: BiomeStage = st === 2 ? 2 : st === 3 ? 3 : 1;
    const forceMetamorph = p.get('metamorph') === '1';
    const richTune = p.get('tune') === '1';
    const startInRest = p.get('rest') === '1';
    return { initialSeed: seed || getDailySeed(), isChallenge, initialStage, forceMetamorph, richTune, startInRest };
  }, []);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [assets, setAssets] = useState<LoadedAssets | null>(null);
  const [metaSave, setMetaSave] = useState<MetaSave>(() => loadMetaSave());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());

  const [showShop, setShowShop] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPoster, setShowPoster] = useState(false);
  const [showHologramPrep, setShowHologramPrep] = useState(false);
  const [showGacha, setShowGacha] = useState(false);
  const [showArmory, setShowArmory] = useState(false);
  const [achToast, setAchToast] = useState<string | null>(null);
  const prevAchLenRef = useRef(0);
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

  const handleStart = (seed: string, mode: GameMode, difficulty: DifficultyId, hologram?: { crisisIds: string[]; metamorphIds: UpgradeMetaphorId[] }) => {
    const clean = seed.trim().toUpperCase() || getDailySeed();
    // Auto-route brand-new players into the zero-death 60s tutorial on first Mode 1 click!
    const actualMode: GameMode =
      (mode === 'standard' || mode === 'challenge') && !metaSave.hasCompletedTutorial && !urlParams.isChallenge
        ? 'tutorial'
        : mode;
    setLastSeedUsed(clean);
    setLastModeUsed(actualMode);
    setLastDifficulty(difficulty);
    setShowShop(false);
    setShowGallery(false);
    setShowPoster(false);
    setShowHologramPrep(false);
    engineRef.current?.startRun(clean, actualMode, difficulty, urlParams.initialStage, urlParams.forceMetamorph, {
      richTune: urlParams.richTune,
      startInRest: urlParams.startInRest,
      hologram,
    });
  };

  useEffect(() => {
    if (metaSave.unlockedAchievements.length > prevAchLenRef.current && prevAchLenRef.current > 0) {
      const latestId = metaSave.unlockedAchievements[metaSave.unlockedAchievements.length - 1];
      const def = ACHIEVEMENTS.find((a) => a.id === latestId);
      if (def) {
        setAchToast(`🏆 成就解锁：${def.icon} ${def.name}（可领 +${def.rewardAstrite}⭐）`);
        window.setTimeout(() => setAchToast(null), 3800);
      }
    }
    prevAchLenRef.current = metaSave.unlockedAchievements.length;
  }, [metaSave.unlockedAchievements]);

  const syncMeta = (rawNext: MetaSave) => {
    const newly = evaluateNewAchievements(rawNext);
    const next = newly.length > 0
      ? { ...rawNext, unlockedAchievements: Array.from(new Set([...rawNext.unlockedAchievements, ...newly])) }
      : rawNext;
    saveMetaSave(next);
    setMetaSave(next);
    engineRef.current?.setMetaSave(next);
  };

  const handleBuyMetaUpgrade = (key: keyof MetaUpgrades) => {
    const def = META_UPGRADE_DEFS.find((d) => d.key === key);
    if (!def) return;
    const rank = metaSave.upgrades[key];
    if (rank >= def.maxRank) return;
    const cost = getUpgradeCost(def, rank);
    if (metaSave.tickets < cost) return;
    syncMeta({ ...metaSave, tickets: metaSave.tickets - cost, upgrades: { ...metaSave.upgrades, [key]: rank + 1 } });
  };

  const handleClaimAchievement = (id: string) => {
    if (!metaSave.unlockedAchievements.includes(id) || metaSave.claimedAchievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    syncMeta({
      ...metaSave,
      astrite: metaSave.astrite + def.rewardAstrite,
      claimedAchievements: [...metaSave.claimedAchievements, id],
    });
  };

  const handleClaimAllAchievements = () => {
    const claimable = metaSave.unlockedAchievements.filter((id) => !metaSave.claimedAchievements.includes(id));
    if (claimable.length === 0) return;
    const total = claimable.reduce((acc, id) => acc + (ACHIEVEMENTS.find((a) => a.id === id)?.rewardAstrite ?? 0), 0);
    syncMeta({
      ...metaSave,
      astrite: metaSave.astrite + total,
      claimedAchievements: Array.from(new Set([...metaSave.claimedAchievements, ...claimable])),
    });
  };

  const handleEquipWeapon = (char: CharacterId, wid: WeaponId) => {
    syncMeta({ ...metaSave, equippedWeapons: { ...metaSave.equippedWeapons, [char]: wid } });
  };

  const handleEquipSkin = (char: CharacterId, sid: SkinId) => {
    syncMeta({ ...metaSave, equippedSkins: { ...metaSave.equippedSkins, [char]: sid } });
  };

  const phase = hud?.phase ?? 'menu';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#a6d482] font-storybook text-ink">
      <canvas ref={canvasRef} className="block h-full w-full cursor-crosshair" />

      {achToast && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-50 -translate-x-1/2 animate-pop-in rounded-full border-2 border-ink bg-gradient-to-r from-[#fef08a] to-[#fbcfe8] px-5 py-1.5 text-xs font-black text-ink shadow-card-sm">
          {achToast}
        </div>
      )}

      {phase === 'menu' && (
        <MainMenu
          initialSeed={urlParams.initialSeed}
          initialIsChallenge={urlParams.isChallenge}
          metaSave={metaSave}
          onStart={handleStart}
          onOpenHologramPrep={() => setShowHologramPrep(true)}
          onOpenGacha={() => setShowGacha(true)}
          onOpenArmory={() => setShowArmory(true)}
          onOpenShop={() => setShowShop(true)}
          onOpenGallery={() => setShowGallery(true)}
          onOpenSettings={() => setShowSettings(true)}
          onStartTutorial={() => handleStart(lastSeedUsed, 'tutorial', 'casual')}
          onMountResetCamera={() => engineRef.current?.resetCamera()}
        />
      )}

      {showGacha && (
        <GachaModal
          save={metaSave}
          onUpdateSave={syncMeta}
          onClaimGift={() => syncMeta(claimV31Gift(metaSave))}
          onClose={() => setShowGacha(false)}
        />
      )}

      {showArmory && (
        <ArmoryModal
          save={metaSave}
          onEquipWeapon={handleEquipWeapon}
          onEquipSkin={handleEquipSkin}
          onClose={() => setShowArmory(false)}
        />
      )}

      {showHologramPrep && phase === 'menu' && (
        <HologramPrepModal
          onLaunch={(crisisIds, metamorphIds) => handleStart(lastSeedUsed, 'hologram_rush', 'hologram', { crisisIds, metamorphIds })}
          onClose={() => setShowHologramPrep(false)}
        />
      )}

      {hud && (phase === 'playing' || phase === 'paused' || phase === 'levelup' || phase === 'loadout' || phase === 'guide') && (
        <GameHUD
          hud={hud}
          onPause={() => engineRef.current?.togglePause()}
          onOpenSettings={() => setShowSettings(true)}
          onOpenLoadout={() => engineRef.current?.toggleLoadout()}
          onOpenGuide={() => engineRef.current?.toggleGuide()}
          onSkipTutorial={() => engineRef.current?.skipTutorial()}
          onSwitchLeader={(to) => engineRef.current?.getInput().triggerSwitch(to)}
          onTriggerSkill={() => engineRef.current?.getInput().triggerSkill()}
          onTriggerLib={() => engineRef.current?.getInput().triggerLiberation()}
          onTriggerEcho={() => engineRef.current?.getInput().triggerEcho()}
          onTriggerGrapple={() => engineRef.current?.getInput().triggerGrapple()}
          onTriggerAbsorb={() => engineRef.current?.getInput().triggerAbsorb()}
          onTriggerParry={() => engineRef.current?.getInput().triggerParry()}
          onTriggerEmote={(idx: EmoteIndex) => engineRef.current?.triggerEmoteHotkey(idx)}
          onBuyRestSkewer={() => engineRef.current?.buyRestSkewer()}
          onBuyRestTuners={() => engineRef.current?.buyRestTuners()}
          onBuyRestRelic={() => engineRef.current?.buyRestRelic()}
          onBuyRestMetamorph={() => engineRef.current?.buyRestMetamorph()}
          onSkipIntermission={() => engineRef.current?.skipIntermission()}
          onChooseTowerDoor={(door) => engineRef.current?.chooseTowerDoor(door)}
        />
      )}

      {hud && hud.mode === 'training' && phase === 'playing' && (
        <TrainingPanel
          flags={hud.trainingFlags}
          dummyActive={hud.dummyActive}
          dummyDps3s={hud.dummyDps3s}
          dummyPeakDps={hud.dummyPeakDps}
          dummyTotalDmg={hud.dummyTotalDmg}
          hecateDrillActive={hud.hecateDrillActive}
          drillParryStreak={hud.drillParryStreak}
          onToggleFlag={(k) => engineRef.current?.toggleTrainingFlag(k)}
          onToggleDummy={() => engineRef.current?.summonOrResetDummy()}
          onSpawnEcho={(id) => engineRef.current?.spawnTrainingEcho(id)}
          onStartHecateDrill={() => engineRef.current?.startHecateDrill()}
          onClearArena={() => engineRef.current?.clearTrainingArena()}
        />
      )}

      {hud && phase === 'loadout' && (
        <EchoLoadoutModal
          equipped={hud.equippedEchoes}
          inventory={hud.echoInventory}
          costUsed={hud.echoCostUsed}
          costMax={hud.echoCostMax}
          tuners={hud.tuners}
          activeSonatas={hud.activeSonatas}
          heroStats={hud.heroStats}
          lastTuneFeedback={hud.lastTuneFeedback}
          onAutoEquip={() => engineRef.current?.autoEquipOptimal()}
          onToggleEquip={(uid) => engineRef.current?.toggleEquipEcho(uid)}
          onPromoteMain={(uid) => engineRef.current?.promoteMainEcho(uid)}
          onTuneEcho={(uid) => engineRef.current?.tuneEcho(uid) ?? null}
          onFuseEchoes={(uids) => engineRef.current?.fuseEchoes(uids) ?? null}
          onPlaySlotTick={() => engineRef.current?.audio.playSlotTick()}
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

      {phase === 'guide' && (
        <GuideModal onClose={() => engineRef.current?.toggleGuide()} />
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
        <MetaShopModal
          save={metaSave}
          onBuyUpgrade={handleBuyMetaUpgrade}
          onClaimAchievement={handleClaimAchievement}
          onClaimAllAchievements={handleClaimAllAchievements}
          onClose={() => setShowShop(false)}
        />
      )}

      {showGallery && <EmoteGalleryModal onClose={() => setShowGallery(false)} />}

      {showSettings && (
        <SettingsModal
          settings={settings}
          metaSave={metaSave}
          onImportSave={(next) => syncMeta(next)}
          onChange={(next) => { setSettings(next); engineRef.current?.updateSettings(next); }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
