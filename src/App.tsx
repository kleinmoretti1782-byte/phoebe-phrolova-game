import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LoadedAssets } from './engine/AssetLoader';
import { getDailySeed } from './engine/SeededRNG';
import { GameEngine } from './game/GameEngine';
import { ACHIEVEMENTS, evaluateNewAchievements } from './game/GachaDataBank';
import { META_UPGRADE_DEFS, claimV31Gift, getUpgradeCost, loadMetaSave, loadSettings, saveMetaSave } from './game/MetaStorage';
import type { BiomeStage, CharacterId, DifficultyId, EmoteIndex, GameMode, GameSettings, HudSnapshot, MetaSave, MetaUpgrades, SkinId, UpgradeMetaphorId, WeaponId } from './game/types';
import { ArmoryModal } from './ui/ArmoryModal';
import { CoopDisconnectModal } from './ui/CoopDisconnectModal';
import { CoopLobbyModal } from './ui/CoopLobbyModal';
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
import { MobileControls } from './ui/MobileControls';
import { PauseModal } from './ui/PauseModal';
import { PortraitOverlay } from './ui/PortraitOverlay';
import { SettingsModal } from './ui/SettingsModal';
import { SharePosterModal } from './ui/SharePosterModal';
import { TrainingPanel } from './ui/TrainingPanel';
import { isPortraitViewport, resolveTouchMode } from './utils/device';
import { clearRoomUrlParam, normalizeRoomCode, type CoopPlayerProfile } from './net/CoopNetwork';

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
    const inviteRoomCode = normalizeRoomCode(p.get('room') ?? '');
    return { initialSeed: seed || getDailySeed(), isChallenge, initialStage, forceMetamorph, richTune, startInRest, inviteRoomCode };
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
  const [showCoopLobby, setShowCoopLobby] = useState<boolean>(() => Boolean(urlParams.inviteRoomCode));
  const [coopInviteCode, setCoopInviteCode] = useState<string>(urlParams.inviteRoomCode);
  const [coopDisconnect, setCoopDisconnect] = useState<{ reason: string; canConvertSingle: boolean } | null>(null);
  const [coopLoadoutOpen, setCoopLoadoutOpen] = useState(false);
  const [isTouchMode, setIsTouchMode] = useState<boolean>(() => resolveTouchMode(loadSettings().controlMode ?? 'auto'));
  const [isPortrait, setIsPortrait] = useState<boolean>(() => isPortraitViewport());
  const [allowPortraitTemp, setAllowPortraitTemp] = useState(false);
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
    engine.setCoopObservers({
      onStatus: (status, role, roomCode, errorMsg, stageText, transportMode) => {
        window.dispatchEvent(
          new CustomEvent('ww-coop-status', { detail: { status, role, roomCode, errorMsg, stageText, transportMode } })
        );
      },
      onRtt: (rttMs) => {
        window.dispatchEvent(new CustomEvent('ww-coop-rtt', { detail: rttMs }));
      },
      onLobbyPacket: (pkt) => {
        window.dispatchEvent(new CustomEvent('ww-coop-pkt', { detail: pkt }));
      },
      onPeerDisconnected: (reason) => {
        // Still inside pre-game lobby: NEVER destroy the lobby modal!
        if (!engine.coopActive) {
          if (engine.coopNet.role === 'host') {
            engine.coopNet.resetHostToWaiting('P2 已离开大厅，房间码保持有效，可继续等待新队友连入');
          }
          return;
        }
        const canConvertSingle = Boolean(engine.coopActive && engine.coopRole === 'host');
        setShowCoopLobby(false);
        setCoopLoadoutOpen(false);
        setCoopDisconnect({ reason, canConvertSingle });
      },
    });
    const onCoopLoadout = () => setCoopLoadoutOpen((v) => !v);
    window.addEventListener('ww-coop-toggle-loadout', onCoopLoadout);
    void engine.init();
    return () => {
      window.removeEventListener('ww-coop-toggle-loadout', onCoopLoadout);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Re-evaluate device touch mode + portrait gate on resize/orientationchange & settings change
  useEffect(() => {
    const syncViewport = () => {
      setIsTouchMode(resolveTouchMode(settings.controlMode ?? 'auto'));
      setIsPortrait(isPortraitViewport());
      engineRef.current?.syncTouchAndMobilePerf();
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, [settings.controlMode]);

  // Unlock Web Audio Context on first mobile touchstart / pointerdown gesture!
  useEffect(() => {
    const unlockAudio = () => {
      engineRef.current?.audio.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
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
    setShowCoopLobby(false);
    setCoopDisconnect(null);
    engineRef.current?.startRun(clean, actualMode, difficulty, urlParams.initialStage, urlParams.forceMetamorph, {
      richTune: urlParams.richTune,
      startInRest: urlParams.startInRest,
      hologram,
    });
  };

  const handleStartCoopMatch = (
    role: 'host' | 'client',
    seed: string,
    mode: GameMode,
    difficulty: DifficultyId,
    p1: CoopPlayerProfile,
    p2: CoopPlayerProfile,
    crisisIds: string[] = []
  ) => {
    setLastSeedUsed(seed);
    setLastModeUsed(mode);
    setLastDifficulty(difficulty);
    setShowCoopLobby(false);
    setCoopLoadoutOpen(false);
    setCoopInviteCode('');
    setCoopDisconnect(null);
    engineRef.current?.startCoopMatch(role, seed, mode, difficulty, p1, p2, crisisIds);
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
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#a6d482] font-storybook text-ink"
      onContextMenu={(e) => e.preventDefault()}
    >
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
          onOpenCoopLobby={() => setShowCoopLobby(true)}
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

      {showCoopLobby && phase === 'menu' && hud && engineRef.current && (
        <CoopLobbyModal
          net={engineRef.current.coopNet}
          metaSave={metaSave}
          initialSeed={lastSeedUsed}
          initialInviteRoomCode={coopInviteCode}
          onStartCoopMatch={handleStartCoopMatch}
          onClose={() => {
            setShowCoopLobby(false);
            setCoopInviteCode('');
          }}
        />
      )}

      {coopDisconnect && (
        <CoopDisconnectModal
          reason={coopDisconnect.reason}
          canConvertSinglePlayer={coopDisconnect.canConvertSingle}
          onConvertSinglePlayer={() => {
            setCoopDisconnect(null);
            clearRoomUrlParam();
            engineRef.current?.convertCoopToSinglePlayer();
          }}
          onReturnToMenu={() => {
            setCoopDisconnect(null);
            clearRoomUrlParam();
            engineRef.current?.returnToMenu();
          }}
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
          isTouchMode={isTouchMode}
          onPause={() => engineRef.current?.togglePause()}
          onOpenSettings={() => setShowSettings(true)}
          onOpenLoadout={() => engineRef.current?.toggleLoadout()}
          onOpenGuide={() => engineRef.current?.toggleGuide()}
          onSkipTutorial={() => engineRef.current?.skipTutorial()}
          onSwitchLeader={(to) => engineRef.current?.getInput().triggerSwitch(to)}
          onTriggerSkill={() => engineRef.current?.getInput().triggerSkill()}
          onTriggerLib={() => engineRef.current?.getInput().triggerLiberation()}
          onTriggerEcho={() => engineRef.current?.getInput().triggerEcho()}
          onTriggerTactical={() => engineRef.current?.getInput().triggerTactical()}
          onTriggerDualUlt={() => engineRef.current?.triggerDualUltimate(false)}
          onTriggerGrapple={() => engineRef.current?.getInput().triggerGrapple()}
          onTriggerAbsorb={() => engineRef.current?.getInput().triggerAbsorb()}
          onTriggerParry={() => engineRef.current?.getInput().triggerParry()}
          onTriggerEmote={(idx: EmoteIndex) => engineRef.current?.triggerEmoteHotkey(idx)}
          onBuyRestSkewer={() => engineRef.current?.buyRestSkewer()}
          onBuyRestTuners={() => engineRef.current?.buyRestTuners()}
          onBuyRestRelic={() => engineRef.current?.buyRestRelic()}
          onBuyRestMetamorph={() => engineRef.current?.buyRestMetamorph()}
          onSkipIntermission={() => engineRef.current?.skipIntermission()}
          onToggleCoopRestReady={() => engineRef.current?.toggleCoopRestReady()}
          onChooseTowerDoor={(door) => (hud.coopActive ? engineRef.current?.voteCoopTowerDoor(door) : engineRef.current?.chooseTowerDoor(door))}
        />
      )}

      {hud && isTouchMode && phase === 'playing' && !hud.intermissionActive && !hud.towerChoosingDoor && !hud.coopLevelUp && engineRef.current && (
        <MobileControls
          hud={hud}
          input={engineRef.current.getInput()}
          onTriggerDualUlt={() => engineRef.current?.triggerDualUltimate(false)}
        />
      )}

      {isTouchMode && isPortrait && !allowPortraitTemp && (
        <PortraitOverlay onContinuePortrait={() => setAllowPortraitTemp(true)} />
      )}

      {hud && hud.mode === 'training' && phase === 'playing' && (
        <TrainingPanel
          isTouchMode={isTouchMode}
          readOnlyGuest={Boolean(hud.coopActive && hud.coopRole === 'client')}
          flags={hud.trainingFlags}
          dummyActive={hud.dummyActive}
          dummyDps3s={hud.dummyDps3s}
          dummyPeakDps={hud.dummyPeakDps}
          dummyTotalDmg={hud.dummyTotalDmg}
          coopTrainingDps={hud.coopTrainingDps}
          hecateDrillActive={hud.hecateDrillActive}
          drillParryStreak={hud.drillParryStreak}
          onToggleFlag={(k) => engineRef.current?.toggleTrainingFlag(k)}
          onToggleDummy={() => engineRef.current?.summonOrResetDummy()}
          onSpawnEcho={(id) => engineRef.current?.spawnTrainingEcho(id)}
          onStartHecateDrill={() => engineRef.current?.startHecateDrill()}
          onClearArena={() => engineRef.current?.clearTrainingArena()}
        />
      )}

      {hud && (phase === 'loadout' || (hud.coopActive && coopLoadoutOpen && phase === 'playing')) && (
        <div className={hud.coopActive ? 'pointer-events-auto absolute inset-0 z-30 opacity-92' : ''}>
          {hud.coopActive && !hud.intermissionActive && (
            <div className="pointer-events-none absolute left-1/2 top-2 z-50 -translate-x-1/2 rounded-full border-2 border-ink bg-[#fef08a] px-4 py-1 text-[11px] font-black text-ink">
              ⚡ 联机实战中不暂停！安心调谐建议等待幕间休整站（按 C 关闭）
            </div>
          )}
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
            onClose={() => {
              if (hud.coopActive) setCoopLoadoutOpen(false);
              else engineRef.current?.toggleLoadout();
            }}
          />
        </div>
      )}

      {hud && (phase === 'levelup' || Boolean(hud.coopLevelUp)) && (
        <LevelUpModal
          level={hud.coopLevelUp ? hud.coopLevelUp.level : hud.level}
          choices={hud.coopLevelUp ? hud.coopLevelUp.choices : hud.upgradeChoices}
          coopSync={hud.coopLevelUp ? { myPicked: hud.coopLevelUp.myPicked, matePicked: hud.coopLevelUp.matePicked, timerSec: hud.coopLevelUp.timerSec } : null}
          onSelect={(id) => (hud.coopActive ? engineRef.current?.selectCoopUpgrade(id) : engineRef.current?.selectUpgrade(id))}
        />
      )}

      {phase === 'guide' && (
        <GuideModal onClose={() => engineRef.current?.toggleGuide()} />
      )}

      {phase === 'paused' && !coopDisconnect && (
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
          onMenu={() => {
            setCoopLoadoutOpen(false);
            engineRef.current?.returnToMenu();
          }}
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
