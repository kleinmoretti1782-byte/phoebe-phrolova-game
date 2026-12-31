import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Cloud, Copy, Crown, Flame, Link2, Loader2, LogOut, Play, RefreshCw, Settings2, ShieldCheck, Sparkles, Users, Wifi, X, Zap } from 'lucide-react';
import { getEchoUrl, getSkinUrl } from '../engine/AssetLoader';
import { generateRandomSeed, getDailySeed } from '../engine/SeededRNG';
import { ALL_WEAPON_IDS, SKIN_CATALOG, WEAPON_CATALOG } from '../game/CosmeticsCatalog';
import { ECHO_DEFS } from '../game/EchoSystem';
import { CRISIS_MODIFIERS, MAX_CRISIS_STARS, calcCrisisStars } from '../game/ModeController';
import { METAMORPHOSIS_IDS, METAPHOR_DEFS } from '../game/UpgradePool';
import { DIFFICULTY_DEFS, type CharacterId, type DifficultyId, type EchoId, type GameMode, type MetaSave, type SkinId, type UpgradeMetaphorId, type WeaponId } from '../game/types';
import {
  buildRoomInviteUrl,
  clearRoomUrlParam,
  getPingColor,
  loadCustomTurnConfig,
  normalizeRoomCode,
  saveCustomTurnConfig,
  type CoopConnectPreference,
  type CoopConnectionStatus,
  type CoopNetwork,
  type CoopPacket,
  type CoopPlayerProfile,
  type CoopRole,
  type CoopTransportMode,
  type CustomTurnConfig,
} from '../net/CoopNetwork';

interface CoopLobbyModalProps {
  net: CoopNetwork;
  metaSave: MetaSave;
  initialSeed: string;
  initialInviteRoomCode?: string;
  onStartCoopMatch: (
    role: 'host' | 'client',
    seed: string,
    mode: GameMode,
    difficulty: DifficultyId,
    p1: CoopPlayerProfile,
    p2: CoopPlayerProfile,
    crisisIds: string[]
  ) => void;
  onClose: () => void;
}

const MODE_OPTIONS: Array<{ id: GameMode; label: string; badge: string }> = [
  { id: 'standard', label: '拉古那声骸潮', badge: '6分钟主线' },
  { id: 'hologram_rush', label: '全息战略 · 六阶', badge: 'Boss连战' },
  { id: 'tower', label: '逆境深塔', badge: '无尽爬塔' },
  { id: 'training', label: '共鸣演练场', badge: '自由特训' },
];

const ALL_SKIN_IDS = Object.keys(SKIN_CATALOG) as SkinId[];
const QUICK_ECHOES: EchoId[] = ['diurnus_knight', 'nightmare_hecate', 'sentry_construct', 'dragon_of_dirge'];

function buildInitialProfile(slot: 'p1' | 'p2', char: CharacterId, save: MetaSave): CoopPlayerProfile {
  const skinId = save.equippedSkins[char] ?? (char === 'phoebe' ? 'phoebe_default' : 'phrolova_default');
  const eqW = save.equippedWeapons[char];
  const fallbackW: WeaponId = char === 'phoebe' ? 'oceans_gift' : 'augment';
  const weaponId = eqW ?? fallbackW;
  const weaponRefine = Math.max(1, save.weapons[weaponId] ?? 1);
  return {
    slot,
    name: slot === 'p1' ? 'P1 · 房主' : 'P2 · 客机',
    char,
    skinId,
    weaponId,
    weaponRefine,
    mainEchoId: char === 'phoebe' ? 'diurnus_knight' : 'nightmare_hecate',
    metamorphIds: char === 'phoebe'
      ? ['triple_prism', 'radiant_railgun', 'frazzle_detonation', 'strawhat_aegis']
      : ['trio_hecate', 'lily_chain', 'perpetual_tuner', 'blood_encore'],
  };
}

export const CoopLobbyModal: React.FC<CoopLobbyModalProps> = ({
  net,
  metaSave,
  initialSeed,
  initialInviteRoomCode,
  onStartCoopMatch,
  onClose,
}) => {
  const cleanInvite = initialInviteRoomCode ? normalizeRoomCode(initialInviteRoomCode) : '';
  const [tab, setTab] = useState<'host' | 'join'>(cleanInvite ? 'join' : 'host');
  const [joinCodeInput, setJoinCodeInput] = useState(cleanInvite);

  const [status, setStatus] = useState<CoopConnectionStatus>(net.status);
  const [role, setRole] = useState<CoopRole>(net.role);
  const [roomCode, setRoomCode] = useState(net.roomCode);
  const [errorMsg, setErrorMsg] = useState<string | undefined>(net.errorMessage || undefined);
  const [stageText, setStageText] = useState<string | undefined>(net.stageText || undefined);
  const [transportMode, setTransportMode] = useState<CoopTransportMode>(net.transportMode);
  const [connectPref, setConnectPref] = useState<CoopConnectPreference>('auto');
  const [showTurnConfig, setShowTurnConfig] = useState(false);
  const [turnCfg, setTurnCfg] = useState<CustomTurnConfig>(() => loadCustomTurnConfig());
  const [turnSavedHint, setTurnSavedHint] = useState(false);
  const [rttMs, setRttMs] = useState(net.rttMs);
  const onStartMatchRef = useRef(onStartCoopMatch);
  onStartMatchRef.current = onStartCoopMatch;

  const [myProfile, setMyProfile] = useState<CoopPlayerProfile>(() =>
    buildInitialProfile(cleanInvite ? 'p2' : 'p1', 'phoebe', metaSave)
  );
  const [peerProfile, setPeerProfile] = useState<CoopPlayerProfile | null>(null);
  const [clientReady, setClientReady] = useState(false);

  const [selectedMode, setSelectedMode] = useState<GameMode>('standard');
  const [selectedDiff, setSelectedDiff] = useState<DifficultyId>('inferno');
  const [seed, setSeed] = useState(initialSeed || getDailySeed());
  const [crisisIds, setCrisisIds] = useState<string[]>(['boss_hp_up', 'boss_aggro_up']);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Refs for latest state inside PeerJS packet listeners
  const stateRef = useRef({
    myProfile,
    peerProfile,
    clientReady,
    selectedMode,
    selectedDiff,
    seed,
    crisisIds,
    roomCode,
    role,
  });
  stateRef.current = {
    myProfile,
    peerProfile,
    clientReady,
    selectedMode,
    selectedDiff,
    seed,
    crisisIds,
    roomCode,
    role,
  };

  const broadcastHostLobby = (
    overrideClient?: CoopPlayerProfile | null,
    overrideReady?: boolean,
    overrideHost?: CoopPlayerProfile,
    overrideMode?: GameMode,
    overrideDiff?: DifficultyId,
    overrideSeed?: string,
    overrideCrisis?: string[]
  ) => {
    const st = stateRef.current;
    if (net.role !== 'host' || !net.isConnected()) return;
    net.send({
      t: 'LOBBY_STATE',
      roomCode: net.roomCode,
      host: overrideHost ?? st.myProfile,
      client: overrideClient !== undefined ? overrideClient : st.peerProfile,
      clientReady: overrideReady !== undefined ? overrideReady : st.clientReady,
      mode: overrideMode ?? st.selectedMode,
      difficulty: overrideDiff ?? st.selectedDiff,
      seed: overrideSeed ?? st.seed,
      crisisIds: overrideCrisis ?? st.crisisIds,
    });
  };

  // Subscribe to live network events while modal is open (stable ref so listeners never tear down)
  useEffect(() => {
    const handleStatus = (
      s: CoopConnectionStatus,
      r: CoopRole,
      code: string,
      err?: string,
      stage?: string,
      tMode?: CoopTransportMode
    ) => {
      setStatus(s);
      setRole(r);
      setRoomCode(code);
      setErrorMsg(err);
      setStageText(stage);
      if (tMode) setTransportMode(tMode);
      if (s === 'connected' && r === 'client') {
        const p2Prof: CoopPlayerProfile = { ...stateRef.current.myProfile, slot: 'p2', name: 'P2 · 客机' };
        setMyProfile(p2Prof);
        net.send({ t: 'HELLO', profile: p2Prof });
      }
      if (s === 'waiting' || s === 'idle' || s === 'disconnected') {
        setPeerProfile(null);
        setClientReady(false);
      }
    };

    const handleRtt = (ms: number) => setRttMs(ms);

    const handlePacket = (pkt: CoopPacket) => {
      if (pkt.t === 'HELLO' && net.role === 'host') {
        const p2: CoopPlayerProfile = { ...pkt.profile, slot: 'p2' };
        setPeerProfile(p2);
        setClientReady(false);
        broadcastHostLobby(p2, false);
      } else if (pkt.t === 'CLIENT_UPDATE' && net.role === 'host') {
        const p2: CoopPlayerProfile = { ...pkt.profile, slot: 'p2' };
        setPeerProfile(p2);
        setClientReady(pkt.ready);
        broadcastHostLobby(p2, pkt.ready);
      } else if (pkt.t === 'LOBBY_STATE' && net.role === 'client') {
        setPeerProfile({ ...pkt.host, slot: 'p1' });
        setSelectedMode(pkt.mode);
        setSelectedDiff(pkt.difficulty);
        setSeed(pkt.seed);
        setCrisisIds(pkt.crisisIds ?? []);
        setClientReady(pkt.clientReady);
      } else if (pkt.t === 'START_MATCH' && net.role === 'client') {
        clearRoomUrlParam();
        onStartMatchRef.current('client', pkt.seed, pkt.mode, pkt.difficulty, pkt.p1, pkt.p2, pkt.crisisIds ?? []);
      }
    };

    // Attach temporary lobby observer via custom window event bridge dispatched from App.tsx
    const onCustomStatus = (e: Event) => {
      const d = (e as CustomEvent).detail;
      handleStatus(d.status, d.role, d.roomCode, d.errorMsg, d.stageText, d.transportMode);
    };
    const onCustomRtt = (e: Event) => handleRtt((e as CustomEvent).detail);
    const onCustomPkt = (e: Event) => handlePacket((e as CustomEvent).detail);

    window.addEventListener('ww-coop-status', onCustomStatus);
    window.addEventListener('ww-coop-rtt', onCustomRtt);
    window.addEventListener('ww-coop-pkt', onCustomPkt);
    return () => {
      window.removeEventListener('ww-coop-status', onCustomStatus);
      window.removeEventListener('ww-coop-rtt', onCustomRtt);
      window.removeEventListener('ww-coop-pkt', onCustomPkt);
    };
  }, [net]);

  // Auto-create room when opening in Host tab (if idle)
  useEffect(() => {
    if (tab === 'host' && net.status === 'idle') {
      const p1Prof = buildInitialProfile('p1', myProfile.char, metaSave);
      setMyProfile(p1Prof);
      net.createRoom();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const unlockedSkinsForChar = useMemo(() => {
    return ALL_SKIN_IDS.filter(
      (sid) =>
        SKIN_CATALOG[sid].char === myProfile.char &&
        (SKIN_CATALOG[sid].isDefault || metaSave.unlockedSkins.includes(sid))
    );
  }, [myProfile.char, metaSave.unlockedSkins]);

  const unlockedWeaponsForChar = useMemo(() => {
    const owned = ALL_WEAPON_IDS.filter(
      (wid) => WEAPON_CATALOG[wid].char === myProfile.char && (metaSave.weapons[wid] ?? 0) > 0
    );
    if (owned.length > 0) return owned;
    return [myProfile.char === 'phoebe' ? ('oceans_gift' as WeaponId) : ('augment' as WeaponId)];
  }, [myProfile.char, metaSave.weapons]);

  const updateMyProfile = (patch: Partial<CoopPlayerProfile>) => {
    const next: CoopPlayerProfile = {
      ...myProfile,
      ...patch,
      slot: role === 'client' || tab === 'join' ? 'p2' : 'p1',
      name: role === 'client' || tab === 'join' ? 'P2 · 客机' : 'P1 · 房主',
    };
    setMyProfile(next);
    if (net.role === 'host' && net.isConnected()) {
      broadcastHostLobby(undefined, undefined, next);
    } else if (net.role === 'client' && net.isConnected()) {
      net.send({ t: 'CLIENT_UPDATE', profile: next, ready: clientReady });
    }
  };

  const handleSwitchChar = (char: CharacterId) => {
    const defaultSkin: SkinId =
      metaSave.equippedSkins[char] ?? (char === 'phoebe' ? 'phoebe_default' : 'phrolova_default');
    const eqW = metaSave.equippedWeapons[char];
    const fallbackW: WeaponId = char === 'phoebe' ? 'oceans_gift' : 'augment';
    const wid = eqW && (metaSave.weapons[eqW] ?? 0) > 0 ? eqW : fallbackW;
    updateMyProfile({
      char,
      skinId: defaultSkin,
      weaponId: wid,
      weaponRefine: Math.max(1, metaSave.weapons[wid] ?? 1),
      mainEchoId: char === 'phoebe' ? 'diurnus_knight' : 'nightmare_hecate',
    });
  };

  const handleToggleReady = () => {
    if (net.role !== 'client' || !net.isConnected()) return;
    const nextReady = !clientReady;
    setClientReady(nextReady);
    net.send({ t: 'CLIENT_UPDATE', profile: myProfile, ready: nextReady });
  };

  const handleHostModeChange = (m: GameMode) => {
    setSelectedMode(m);
    if (m === 'hologram_rush') setSelectedDiff('hologram');
    broadcastHostLobby(undefined, undefined, undefined, m, m === 'hologram_rush' ? 'hologram' : selectedDiff);
  };

  const handleHostDiffChange = (d: DifficultyId) => {
    setSelectedDiff(d);
    broadcastHostLobby(undefined, undefined, undefined, undefined, d);
  };

  const handleToggleCrisis = (id: string) => {
    if (!isHostView) return;
    const next = crisisIds.includes(id) ? crisisIds.filter((x) => x !== id) : [...crisisIds, id];
    setCrisisIds(next);
    broadcastHostLobby(undefined, undefined, undefined, undefined, undefined, undefined, next);
  };

  const handleToggleMyMetamorph = (id: UpgradeMetaphorId) => {
    const cur = myProfile.metamorphIds ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < 4 ? [...cur, id] : cur;
    updateMyProfile({ metamorphIds: next });
  };

  const handleHostLaunch = () => {
    if (net.role !== 'host' || !net.isConnected() || !peerProfile || !clientReady) return;
    const cleanSeed = seed.trim().toUpperCase() || generateRandomSeed();
    const p1: CoopPlayerProfile = { ...myProfile, slot: 'p1', name: 'P1 · 房主' };
    const p2: CoopPlayerProfile = { ...peerProfile, slot: 'p2', name: 'P2 · 客机' };
    const activeCrisis = selectedMode === 'hologram_rush' ? crisisIds : [];
    net.send({
      t: 'START_MATCH',
      seed: cleanSeed,
      mode: selectedMode,
      difficulty: selectedDiff,
      crisisIds: activeCrisis,
      p1,
      p2,
    });
    clearRoomUrlParam();
    onStartCoopMatch('host', cleanSeed, selectedMode, selectedDiff, p1, p2, activeCrisis);
  };

  const handleSwitchTab = (nextTab: 'host' | 'join') => {
    if (nextTab === tab) return;
    net.disconnect();
    setPeerProfile(null);
    setClientReady(false);
    setErrorMsg(undefined);
    setTab(nextTab);
    setMyProfile(buildInitialProfile(nextTab === 'host' ? 'p1' : 'p2', myProfile.char, metaSave));
  };

  const handleCloseLobby = () => {
    net.disconnect();
    clearRoomUrlParam();
    onClose();
  };

  const handleCopyCode = () => {
    if (!roomCode) return;
    void navigator.clipboard?.writeText(roomCode);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleCopyInviteLink = () => {
    if (!roomCode) return;
    void navigator.clipboard?.writeText(buildRoomInviteUrl(roomCode));
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const isHostView = tab === 'host';
  const p1Card = isHostView ? myProfile : peerProfile;
  const p2Card = isHostView ? peerProfile : myProfile;
  const connected = status === 'connected';

  const renderPlayerCard = (
    slotLabel: 'P1 · 房主' | 'P2 · 客机',
    accentBg: string,
    ringColor: string,
    prof: CoopPlayerProfile | null,
    isEditable: boolean,
    readyBadge?: { ready: boolean; isHost?: boolean }
  ) => {
    if (!prof) {
      return (
        <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/50 bg-white/75 p-4 text-center">
          <Users className="h-9 w-9 text-ink/40" />
          <div className="text-sm font-black text-ink">{slotLabel} 等待连入...</div>
          <p className="max-w-[240px] text-[11px] font-bold text-ink-soft">
            {isHostView
              ? '复制上方 6 位房间码或直连邀请链接发给好友，支持双菲比 / 双弗洛洛同台！'
              : '输入房主 6 位房间码并点击「立即连入房间」即可并肩作战！'}
          </p>
        </div>
      );
    }

    const skinDef = SKIN_CATALOG[prof.skinId] ?? SKIN_CATALOG.phoebe_default;
    const wepDef = prof.weaponId ? WEAPON_CATALOG[prof.weaponId] : null;

    return (
      <div
        className={`flex flex-1 flex-col justify-between gap-2.5 rounded-2xl border-2 border-ink p-3 shadow-card-sm ${accentBg}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span
              className="rounded-full border border-ink px-2.5 py-0.5 text-[11px] font-black text-white"
              style={{ backgroundColor: ringColor }}
            >
              {slotLabel}
            </span>
            <span className="text-xs font-black text-ink">
              {prof.char === 'phoebe' ? '菲比 · 衍射' : '弗洛洛 · 湮灭'}
            </span>
          </div>
          {readyBadge && (
            <span
              className={`rounded-full border border-ink px-2.5 py-0.5 text-[10px] font-black ${
                readyBadge.isHost
                  ? 'bg-[#fde047] text-ink'
                  : readyBadge.ready
                    ? 'bg-[#4ade80] text-[#14532d]'
                    : 'bg-white text-ink-soft'
              }`}
            >
              {readyBadge.isHost ? '👑 房主就绪' : readyBadge.ready ? '✓ 已准备' : '整备中...'}
            </span>
          )}
        </div>

        {/* Full-Body Skin + Weapon Preview */}
        <div className="flex items-center gap-3 rounded-xl border border-ink/30 bg-white/90 p-2.5">
          <div className="relative flex h-28 w-24 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#fff9ed] to-[#f3e8ff]">
            <img
              src={getSkinUrl(prof.skinId)}
              alt={skinDef.name}
              className="max-h-24 max-w-[84px] object-contain"
            />
            {wepDef && (
              <div className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-xl border border-ink bg-white p-1 shadow">
                <img src={wepDef.image} alt={wepDef.name} className="h-full w-full object-contain" />
              </div>
            )}
          </div>

          <div className="flex flex-1 flex-col gap-1 text-left">
            <div className="text-xs font-black text-ink">
              👗 {skinDef.name}{' '}
              <span className="rounded bg-[#fef08a] px-1.5 py-0.5 text-[10px]">{skinDef.tag}</span>
            </div>
            {wepDef && (
              <div className="text-[11px] font-bold text-ink-soft">
                ⚔ {wepDef.name} <span className="font-black text-[#d97706]">R{prof.weaponRefine}</span>
              </div>
            )}
            <div className="flex items-center gap-1 text-[11px] font-bold text-ink-soft">
              <img src={getEchoUrl(prof.mainEchoId)} alt="" className="h-4 w-4 object-contain" />
              <span>主声骸：{ECHO_DEFS[prof.mainEchoId]?.name}</span>
            </div>
          </div>
        </div>

        {/* Interactive Selectors for Local Player */}
        {isEditable && (
          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              {(['phoebe', 'phrolova'] as CharacterId[]).map((cid) => (
                <button
                  key={cid}
                  type="button"
                  onClick={() => handleSwitchChar(cid)}
                  className={`storybook-btn min-h-[40px] rounded-xl px-2 py-1 text-xs font-black ${
                    prof.char === cid
                      ? cid === 'phoebe'
                        ? 'bg-[#fef08a] ring-2 ring-ink'
                        : 'bg-[#fecdd3] ring-2 ring-ink'
                      : 'bg-white'
                  }`}
                >
                  {cid === 'phoebe' ? '✨ 选菲比 (衍射)' : '🌺 选弗洛洛 (湮灭)'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              <select
                aria-label="选择涂装"
                value={prof.skinId}
                onChange={(e) => updateMyProfile({ skinId: e.target.value as SkinId })}
                className="min-h-[40px] rounded-xl border-2 border-ink bg-white px-2 text-[11px] font-black outline-none"
              >
                {unlockedSkinsForChar.map((sid) => (
                  <option key={sid} value={sid}>
                    涂装：{SKIN_CATALOG[sid].name}
                  </option>
                ))}
              </select>

              <select
                aria-label="选择武器"
                value={prof.weaponId ?? ''}
                onChange={(e) => {
                  const wid = e.target.value as WeaponId;
                  updateMyProfile({
                    weaponId: wid,
                    weaponRefine: Math.max(1, metaSave.weapons[wid] ?? 1),
                  });
                }}
                className="min-h-[40px] rounded-xl border-2 border-ink bg-white px-2 text-[11px] font-black outline-none"
              >
                {unlockedWeaponsForChar.map((wid) => (
                  <option key={wid} value={wid}>
                    武器：{WEAPON_CATALOG[wid].name}
                  </option>
                ))}
              </select>

              <select
                aria-label="选择主声骸"
                value={prof.mainEchoId}
                onChange={(e) => updateMyProfile({ mainEchoId: e.target.value as EchoId })}
                className="min-h-[40px] rounded-xl border-2 border-ink bg-white px-2 text-[11px] font-black outline-none"
              >
                {QUICK_ECHOES.map((eid) => (
                  <option key={eid} value={eid}>
                    声骸：{ECHO_DEFS[eid].name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="pointer-events-auto safe-area-pad fixed inset-0 z-40 flex items-center justify-center bg-[#1e1522]/78 p-2.5 sm:p-4">
      <div className="storybook-panel storybook-scroll animate-pop-in flex max-h-[94vh] w-full max-w-5xl flex-col gap-3 overflow-y-auto rounded-[28px] bg-[#fffcf5] p-3.5 sm:p-5">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink/15 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-ink bg-gradient-to-br from-[#fde047] to-[#fb7185]">
              <Users className="h-5 w-5 text-ink" />
            </span>
            <div>
              <h2 className="text-lg font-black text-ink sm:text-xl">2P 联机共斗大厅 · WebRTC 零后端直连</h2>
              <p className="text-[11px] font-bold text-ink-soft">
                25Hz 权威状态同步 · 独立镜头 &amp; 出屏方位箭头 · 支持双菲比 / 双弗洛洛全涂装同台
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {connected && (
              <div className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 py-1 text-xs font-black">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: getPingColor(rttMs) }}
                />
                <Wifi className="h-3.5 w-3.5" />
                <span>{rttMs} ms</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                    transportMode === 'relay' ? 'bg-[#e0f2fe] text-[#0369a1]' : 'bg-[#dcfce7] text-[#15803d]'
                  }`}
                >
                  {transportMode === 'relay' ? '☁ 云端中继' : '⚡ P2P直连'}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowTurnConfig((v) => !v)}
              title="高级 TURN 中继设置"
              className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-2xl bg-white px-2.5 py-1.5 text-xs font-black text-ink"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">网络线路</span>
            </button>
            <button
              type="button"
              onClick={handleCloseLobby}
              className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-2xl bg-[#fecdd3] px-3 py-1.5 text-xs font-black text-ink"
            >
              <LogOut className="h-3.5 w-3.5" />
              离开大厅
            </button>
          </div>
        </div>

        {/* Invite URL Auto-Detected Banner */}
        {cleanInvite && tab === 'join' && !connected && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-gradient-to-r from-[#fef08a] to-[#bbf7d0] px-3.5 py-2">
            <div className="text-xs font-black text-ink">
              📡 已识别好友邀请链接房间码 <span className="rounded bg-white px-2 py-0.5 font-mono text-sm">#{cleanInvite}</span>！点击右侧按钮即可一键连入：
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={status === 'joining'}
                onClick={() => net.joinRoom(joinCodeInput, connectPref)}
                className="storybook-btn flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#22c55e] px-4 py-1.5 text-xs font-black text-white disabled:opacity-60"
              >
                {status === 'joining' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {status === 'joining' ? '连入中...' : `一键连入 #${cleanInvite}`}
              </button>
              <button
                type="button"
                disabled={status === 'joining'}
                onClick={() => {
                  setConnectPref('relay');
                  net.joinRoom(joinCodeInput, 'relay');
                }}
                className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-[#0284c7] px-3 py-1.5 text-xs font-black text-white disabled:opacity-60"
              >
                <Cloud className="h-3.5 w-3.5" />
                云端中继秒连
              </button>
            </div>
          </div>
        )}

        {/* Create vs Join Tabs + Room Code Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-[#f8f1e3] p-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSwitchTab('host')}
              className={`storybook-btn min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-black ${
                tab === 'host' ? 'bg-[#fde047] ring-2 ring-ink' : 'bg-white'
              }`}
            >
              👑 创建房间 (房主 P1)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('join')}
              className={`storybook-btn min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-black ${
                tab === 'join' ? 'bg-[#fbcfe8] ring-2 ring-ink' : 'bg-white'
              }`}
            >
              🚀 加入房间 (客机 P2)
            </button>
          </div>

          {tab === 'host' ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-ink bg-white px-3 py-1.5">
                <span className="text-[11px] font-bold text-ink-soft">房间码</span>
                <span className="font-mono text-base font-black tracking-wider text-phrolova">
                  {roomCode || '------'}
                </span>
              </div>
              <button
                type="button"
                disabled={!roomCode}
                onClick={handleCopyCode}
                className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-black"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCode ? '已复制房间码' : '复制房间码'}
              </button>
              <button
                type="button"
                disabled={!roomCode}
                onClick={handleCopyInviteLink}
                className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-[#dbeafe] px-3 py-1.5 text-xs font-black"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedLink ? '邀请链接已复制!' : '复制直连邀请链接'}
              </button>
              {status === 'error' && (
                <button
                  type="button"
                  onClick={() => net.createRoom()}
                  className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-[#fde047] px-2.5 py-1.5 text-xs font-black"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  重试建房
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center overflow-hidden rounded-xl border-2 border-ink bg-white">
                <button
                  type="button"
                  onClick={() => setConnectPref('auto')}
                  title="优先 P2P 低延迟直连，6秒未连上自动切云端中继"
                  className={`flex min-h-[38px] items-center gap-1 px-2.5 text-[11px] font-black ${
                    connectPref === 'auto' ? 'bg-[#fef08a] text-ink' : 'bg-white text-ink-soft'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  智能穿透
                </button>
                <button
                  type="button"
                  onClick={() => setConnectPref('relay')}
                  title="跳过 P2P 打洞直接走云端 WSS 中继，手机 4G/5G/校园网秒连"
                  className={`flex min-h-[38px] items-center gap-1 border-l-2 border-ink px-2.5 text-[11px] font-black ${
                    connectPref === 'relay' ? 'bg-[#bae6fd] text-[#0c4a6e]' : 'bg-white text-ink-soft'
                  }`}
                >
                  <Cloud className="h-3.5 w-3.5" />
                  云端中继
                </button>
              </div>
              <input
                type="text"
                value={joinCodeInput}
                maxLength={8}
                placeholder="输入6位房间码"
                onChange={(e) => setJoinCodeInput(normalizeRoomCode(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && joinCodeInput.length >= 4 && status !== 'joining') {
                    net.joinRoom(joinCodeInput, connectPref);
                  }
                }}
                className="min-h-[40px] w-36 rounded-xl border-2 border-ink bg-white px-3 font-mono text-sm font-black uppercase tracking-wider outline-none"
              />
              {status === 'joining' ? (
                <button
                  type="button"
                  onClick={() => net.cancelJoin()}
                  className="storybook-btn flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#fecdd3] px-4 py-1.5 text-xs font-black text-[#991b1b]"
                >
                  <X className="h-4 w-4" />
                  取消连入
                </button>
              ) : (
                <button
                  type="button"
                  disabled={joinCodeInput.length < 4}
                  onClick={() => net.joinRoom(joinCodeInput, connectPref)}
                  className="storybook-btn flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#4ade80] to-[#22c55e] px-4 py-1.5 text-xs font-black text-[#052e16] disabled:opacity-50"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {connected ? '重新连入' : connectPref === 'relay' ? '云端中继秒连' : '立即连入房间'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Live Handshake Diagnostics / Stage Progress Banner */}
        {stageText && (status === 'creating' || status === 'joining' || (status === 'waiting' && tab === 'host')) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#0284c7] bg-[#f0f9ff] px-3.5 py-2 text-xs font-black text-[#0c4a6e]">
            <span className="flex items-center gap-2">
              {status === 'joining' || status === 'creating' ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#0284c7]" />
              ) : (
                <Cloud className="h-4 w-4 text-[#0284c7]" />
              )}
              {stageText}
            </span>
            {status === 'joining' && tab === 'join' && connectPref === 'auto' && (
              <button
                type="button"
                onClick={() => {
                  setConnectPref('relay');
                  net.joinRoom(joinCodeInput, 'relay');
                }}
                className="rounded-lg border border-ink bg-[#bae6fd] px-2.5 py-1 text-[11px] font-black text-ink"
              >
                跳过等待，立刻走云端中继 →
              </button>
            )}
          </div>
        )}

        {/* Optional Collapsible Custom TURN Drawer */}
        {showTurnConfig && (
          <div className="flex flex-col gap-2 rounded-2xl border-2 border-ink/50 bg-[#f8fafc] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-black text-ink">
                ⚙ 高级网络配置（默认已内置国内 STUN + 双节点免费 WSS 云端中继，一般无需填写）
              </span>
              <button type="button" onClick={() => setShowTurnConfig(false)} className="font-black text-ink-soft">
                收起 ✕
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <input
                type="text"
                value={turnCfg.urls}
                placeholder="自定义 TURN URL（如 turn:host:3478）"
                onChange={(e) => setTurnCfg({ ...turnCfg, urls: e.target.value })}
                className="rounded-xl border border-ink/40 bg-white px-2.5 py-1.5 text-[11px] font-bold sm:col-span-2"
              />
              <input
                type="text"
                value={turnCfg.username}
                placeholder="Username（可选）"
                onChange={(e) => setTurnCfg({ ...turnCfg, username: e.target.value })}
                className="rounded-xl border border-ink/40 bg-white px-2.5 py-1.5 text-[11px] font-bold"
              />
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={turnCfg.credential}
                  placeholder="Credential"
                  onChange={(e) => setTurnCfg({ ...turnCfg, credential: e.target.value })}
                  className="min-w-0 flex-1 rounded-xl border border-ink/40 bg-white px-2.5 py-1.5 text-[11px] font-bold"
                />
                <button
                  type="button"
                  onClick={() => {
                    saveCustomTurnConfig(turnCfg);
                    setTurnSavedHint(true);
                    window.setTimeout(() => setTurnSavedHint(false), 1800);
                  }}
                  className="storybook-btn rounded-xl bg-[#fde047] px-3 py-1 text-[11px] font-black text-ink"
                >
                  {turnSavedHint ? '已保存' : '保存'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Status / Error Banner */}
        {errorMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#dc2626] bg-[#fee2e2] px-3.5 py-2 text-xs font-black text-[#991b1b]">
            <span>⚠ {errorMsg}</span>
            <div className="flex items-center gap-2">
              {tab === 'join' && joinCodeInput.length >= 4 && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(undefined);
                    setConnectPref('relay');
                    net.joinRoom(joinCodeInput, 'relay');
                  }}
                  className="rounded-lg border border-ink bg-[#bae6fd] px-2.5 py-1 text-[11px] font-black text-[#0c4a6e]"
                >
                  ☁ 改用云端中继重试
                </button>
              )}
              <button type="button" onClick={() => setErrorMsg(undefined)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Side-by-Side P1 & P2 Cards */}
        <div className="flex flex-col gap-3 md:flex-row">
          {renderPlayerCard(
            'P1 · 房主',
            'bg-gradient-to-b from-[#fefce8] to-[#e0f2fe]',
            '#0284c7',
            p1Card,
            isHostView,
            p1Card ? { ready: true, isHost: true } : undefined
          )}
          {renderPlayerCard(
            'P2 · 客机',
            'bg-gradient-to-b from-[#fdf2f8] to-[#f3e8ff]',
            '#db2777',
            p2Card,
            !isHostView,
            p2Card ? { ready: clientReady } : undefined
          )}
        </div>

        {/* Mode 2 (Hologram Rush 2P) Dedicated Pre-Battle Crisis & 4-Metamorphosis Config */}
        {selectedMode === 'hologram_rush' && (
          <div className="grid grid-cols-1 gap-2.5 rounded-2xl border-2 border-[#ca8a04] bg-[#fffbeb] p-3 lg:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-black text-phrolova">
                <span className="flex items-center gap-1"><Flame className="h-3.5 w-3.5" />12 项危机词条（{isHostView ? '房主勾选' : '实时只读同步'}）</span>
                <span className="rounded-full border border-ink bg-[#fde047] px-2 py-0.5 text-[11px] text-ink">
                  {calcCrisisStars(crisisIds)} / {MAX_CRISIS_STARS} ★
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {CRISIS_MODIFIERS.map((m) => {
                  const active = crisisIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!isHostView}
                      onClick={() => handleToggleCrisis(m.id)}
                      className={`rounded-lg border px-1.5 py-1 text-left text-[10px] font-black transition disabled:cursor-default ${
                        active ? 'border-[#dc2626] bg-[#fee2e2] text-[#991b1b]' : 'border-ink/30 bg-white text-ink-soft'
                      }`}
                    >
                      <div className="flex justify-between gap-1">
                        <span className="truncate">{m.name}</span>
                        <span>{m.stars}★</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-black text-[#b45309]">
                <span>★ 我的 4 项金色【心象蜕变】({(myProfile.metamorphIds ?? []).length}/4)</span>
                <span className="text-[10px] text-ink-soft">双方各自独立配置</span>
              </div>
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {METAMORPHOSIS_IDS.map((mid) => {
                  const d = METAPHOR_DEFS[mid];
                  const picked = (myProfile.metamorphIds ?? []).includes(mid);
                  return (
                    <button
                      key={mid}
                      type="button"
                      onClick={() => handleToggleMyMetamorph(mid)}
                      className={`rounded-lg border px-1.5 py-1 text-left text-[10px] font-black transition ${
                        picked ? 'border-[#ca8a04] bg-[#fef08a] text-ink' : 'border-ink/30 bg-white text-ink-soft'
                      }`}
                    >
                      <span className="truncate">{d.icon} {d.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Mode Selector + Ready / Start Match Bar */}
        <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-ink bg-[#f8f1e3] p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-black text-ink">共斗模式：</span>
            {MODE_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={!isHostView}
                onClick={() => handleHostModeChange(m.id)}
                className={`storybook-btn min-h-[40px] rounded-xl px-2.5 py-1 text-xs font-black ${
                  selectedMode === m.id ? 'bg-[#fde047] ring-2 ring-ink' : 'bg-white opacity-85'
                } disabled:cursor-default`}
              >
                {m.label}
              </button>
            ))}

            {selectedMode !== 'hologram_rush' && selectedMode !== 'training' && (
              <div className="ml-1 flex items-center gap-1 border-l-2 border-ink/20 pl-2">
                {(['casual', 'inferno', 'hologram'] as DifficultyId[]).map((did) => (
                  <button
                    key={did}
                    type="button"
                    disabled={!isHostView}
                    onClick={() => handleHostDiffChange(did)}
                    className={`storybook-btn min-h-[40px] rounded-xl px-2 py-1 text-[11px] font-black ${
                      selectedDiff === did ? 'bg-[#fbcfe8] ring-2 ring-ink' : 'bg-white'
                    } disabled:cursor-default`}
                  >
                    {DIFFICULTY_DEFS[did].name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Action Button: Host Launch vs Guest Ready */}
          <div className="flex items-center justify-end gap-2">
            {isHostView ? (
              <button
                type="button"
                disabled={!connected || !peerProfile || !clientReady}
                onClick={handleHostLaunch}
                className="storybook-btn flex min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-[#fde047] via-[#facc15] to-[#fb7185] px-6 py-2 text-sm font-black text-ink disabled:opacity-45"
              >
                <Crown className="h-4 w-4" />
                {!connected
                  ? status === 'creating'
                    ? '正在创建房间...'
                    : '等待 P2 连入...'
                  : !clientReady
                    ? '等待 P2 点击准备...'
                    : '开始双人共斗!'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!connected}
                onClick={handleToggleReady}
                className={`storybook-btn flex min-h-[44px] items-center gap-2 rounded-2xl px-6 py-2 text-sm font-black ${
                  clientReady
                    ? 'bg-[#4ade80] text-[#14532d] ring-2 ring-ink'
                    : 'bg-[#fde047] text-ink'
                } disabled:opacity-45`}
              >
                <ShieldCheck className="h-4 w-4" />
                {!connected ? '请先输入房间码连入' : clientReady ? '✓ 已准备（等待房主开局）' : '准备就绪'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
