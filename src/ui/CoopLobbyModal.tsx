import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Cloud, Copy, Crown, Flame, Link2, Loader2, LogOut, Play, RefreshCw, Settings2, ShieldCheck, Sparkles, Swords, Users, Wifi, Wrench, X, Zap } from 'lucide-react';
import { getEchoUrl, getSkinUrl } from '../engine/AssetLoader';
import { generateRandomSeed, getDailySeed } from '../engine/SeededRNG';
import { ALL_WEAPON_IDS, SKIN_CATALOG, WEAPON_CATALOG } from '../game/CosmeticsCatalog';
import { ECHO_DEFS } from '../game/EchoSystem';
import { DYNAMIC_TITLE_MAP } from '../systems/Achievements';
import { SELECTABLE_BATTLEFIELDS, type SelectableMapId } from '../game/MapRegistry';
import { CRISIS_MODIFIERS, MAX_CRISIS_STARS, calcCrisisStars } from '../game/ModeController';
import { METAMORPHOSIS_IDS, METAPHOR_DEFS } from '../game/UpgradePool';
import { decodeWorkshopCode, encodeWorkshopCode, createDefaultWorkshopConfig } from '../modes/CustomStageWorkshop';
import {
  DIFFICULTY_DEFS,
  type CharacterId,
  type CoopSlot,
  type DifficultyId,
  type EchoId,
  type GameMode,
  type MetaSave,
  type SkinId,
  type UpgradeMetaphorId,
  type WeaponId,
} from '../game/types';
import {
  buildRoomInviteUrl,
  clearRoomUrlParam,
  getPingColor,
  loadCustomTurnConfig,
  normalizeRoomCode,
  saveCustomTurnConfig,
  type CoopConnectPreference,
  type CoopConnectionStatus,
  type CoopGuestSlot,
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
  initialMapId: SelectableMapId;
  initialInviteRoomCode?: string;
  initialWorkshopCode?: string;
  onStartCoopMatch: (
    role: 'host' | 'client',
    seed: string,
    mode: GameMode,
    difficulty: DifficultyId,
    p1: CoopPlayerProfile,
    p2: CoopPlayerProfile | undefined,
    crisisIds: string[],
    mapId: SelectableMapId,
    p3?: CoopPlayerProfile,
    workshopCode?: string
  ) => void;
  onClose: () => void;
}

const MODE_OPTIONS: Array<{ id: GameMode; label: string; badge: string }> = [
  { id: 'standard', label: '拉古那声骸潮', badge: '2P/3P 主线' },
  { id: 'pvpve_race', label: '⚔ 2P 竞速捣乱赛', badge: 'PvPvE对抗' },
  { id: 'custom_stage', label: '🛠 自定义工坊', badge: '分享码共斗' },
  { id: 'illusive', label: '深坠异想奇境', badge: '15层肉鸽' },
  { id: 'hologram_rush', label: '全息战略 · 六阶', badge: 'Boss连战' },
  { id: 'finale_rush', label: '终焉车轮战', badge: '6 Boss终局' },
  { id: 'tower', label: '逆境深塔', badge: '无尽爬塔' },
  { id: 'training', label: '共鸣演练场', badge: '自由特训' },
];

const ALL_SKIN_IDS = Object.keys(SKIN_CATALOG) as SkinId[];
const QUICK_ECHOES: EchoId[] = ['diurnus_knight', 'nightmare_hecate', 'sentry_construct', 'dragon_of_dirge', 'lorelei', 'crownless', 'jue'];

function slotDisplayName(slot: CoopSlot): string {
  return slot === 'p1' ? 'P1 · 房主' : slot === 'p2' ? 'P2 · 客机' : 'P3 · 客机';
}

function buildInitialProfile(slot: CoopSlot, char: CharacterId, save: MetaSave): CoopPlayerProfile {
  const defaultSkinFor = (c: CharacterId): SkinId =>
    c === 'phoebe' ? 'phoebe_default' : c === 'phrolova' ? 'phrolova_default' : c === 'zani' ? 'zani_default' : 'shorekeeper_default';
  const fallbackWFor = (c: CharacterId): WeaponId =>
    c === 'phoebe' ? 'oceans_gift' : c === 'phrolova' ? 'augment' : c === 'zani' ? 'blazing_justice' : 'stellar_symphony';
  const skinId = save.equippedSkins[char] ?? defaultSkinFor(char);
  const eqW = save.equippedWeapons[char];
  const weaponId = eqW ?? fallbackWFor(char);
  const weaponRefine = Math.max(1, save.weapons[weaponId] ?? 1);
  return {
    slot,
    name: slotDisplayName(slot),
    char,
    skinId,
    weaponId,
    weaponRefine,
    mainEchoId: char === 'phrolova' ? 'nightmare_hecate' : char === 'shorekeeper' ? 'sentry_construct' : 'diurnus_knight',
    metamorphIds: char === 'phrolova'
      ? ['trio_hecate', 'lily_chain', 'perpetual_tuner', 'blood_encore']
      : ['triple_prism', 'radiant_railgun', 'frazzle_detonation', 'strawhat_aegis'],
    titleId: save.equippedTitleId ?? null,
    resonanceChain: save.resonanceChains?.[char] ?? 0,
  };
}

export const CoopLobbyModal: React.FC<CoopLobbyModalProps> = ({
  net,
  metaSave,
  initialSeed,
  initialMapId,
  initialInviteRoomCode,
  initialWorkshopCode,
  onStartCoopMatch,
  onClose,
}) => {
  const cleanInvite = initialInviteRoomCode ? normalizeRoomCode(initialInviteRoomCode) : '';
  const [tab, setTab] = useState<'host' | 'join'>(cleanInvite ? 'join' : 'host');
  const [joinCodeInput, setJoinCodeInput] = useState(cleanInvite);

  const [status, setStatus] = useState<CoopConnectionStatus>(net.status);
  const [role, setRole] = useState<CoopRole>(net.role);
  const [localSlot, setLocalSlot] = useState<CoopSlot>(net.localSlot);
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
  // Host profile + up to 2 guests (P2 & P3) synced across ALL 3 peers!
  const [hostCard, setHostCard] = useState<CoopPlayerProfile | null>(null);
  const [guests, setGuests] = useState<Partial<Record<CoopGuestSlot, { profile: CoopPlayerProfile; ready: boolean }>>>({});
  const [myReady, setMyReady] = useState(false);

  const [selectedMode, setSelectedMode] = useState<GameMode>(initialWorkshopCode ? 'custom_stage' : 'standard');
  const [selectedDiff, setSelectedDiff] = useState<DifficultyId>('inferno');
  const [selectedMap, setSelectedMap] = useState<SelectableMapId>(initialMapId);
  const [seed, setSeed] = useState(initialSeed || getDailySeed());
  const [crisisIds, setCrisisIds] = useState<string[]>(['boss_hp_up', 'boss_aggro_up']);
  const [workshopCode, setWorkshopCode] = useState<string>(
    initialWorkshopCode || encodeWorkshopCode(createDefaultWorkshopConfig())
  );

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const decodedWorkshop = useMemo(() => decodeWorkshopCode(workshopCode), [workshopCode]);

  const stateRef = useRef({
    myProfile,
    guests,
    myReady,
    selectedMode,
    selectedDiff,
    selectedMap,
    seed,
    crisisIds,
    workshopCode,
    roomCode,
    role,
    localSlot,
  });
  stateRef.current = {
    myProfile,
    guests,
    myReady,
    selectedMode,
    selectedDiff,
    selectedMap,
    seed,
    crisisIds,
    workshopCode,
    roomCode,
    role,
    localSlot,
  };

  const broadcastHostLobby = (
    overrideGuests?: Partial<Record<CoopGuestSlot, { profile: CoopPlayerProfile; ready: boolean }>>,
    overrideHost?: CoopPlayerProfile,
    overrideMode?: GameMode,
    overrideDiff?: DifficultyId,
    overrideSeed?: string,
    overrideCrisis?: string[],
    overrideMap?: SelectableMapId,
    overrideWorkshop?: string
  ) => {
    const st = stateRef.current;
    if (net.role !== 'host' || !net.isConnected()) return;
    const gMap = overrideGuests ?? st.guests;
    net.send({
      t: 'LOBBY_STATE',
      roomCode: net.roomCode,
      host: overrideHost ?? st.myProfile,
      guests: gMap,
      client: gMap.p2?.profile ?? null,
      clientReady: gMap.p2?.ready ?? false,
      mode: overrideMode ?? st.selectedMode,
      difficulty: overrideDiff ?? st.selectedDiff,
      mapId: overrideMap ?? st.selectedMap,
      seed: overrideSeed ?? st.seed,
      crisisIds: overrideCrisis ?? st.crisisIds,
      workshopCode: overrideWorkshop ?? st.workshopCode,
    });
  };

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
      setLocalSlot(net.localSlot);
      setRoomCode(code);
      setErrorMsg(err);
      setStageText(stage);
      if (tMode) setTransportMode(tMode);
      if (s === 'connected' && r === 'client') {
        const assigned: CoopSlot = net.localSlot === 'p3' ? 'p3' : 'p2';
        const prof: CoopPlayerProfile = { ...stateRef.current.myProfile, slot: assigned, name: slotDisplayName(assigned) };
        setMyProfile(prof);
        net.send({ t: 'HELLO', profile: prof });
      }
      if (s === 'waiting' || s === 'idle' || s === 'disconnected') {
        setHostCard(null);
        setGuests({});
        setMyReady(false);
      }
    };

    const handleRtt = (ms: number) => setRttMs(ms);

    const handleGuestLeft = (slot: CoopGuestSlot) => {
      if (net.role === 'host') {
        const nextGuests = { ...stateRef.current.guests };
        delete nextGuests[slot];
        setGuests(nextGuests);
        broadcastHostLobby(nextGuests);
      }
    };

    const handlePacket = (pkt: CoopPacket, fromSlot?: CoopSlot) => {
      if (pkt.t === 'ASSIGN_SLOT' && net.role === 'client') {
        setLocalSlot(pkt.slot);
        const prof: CoopPlayerProfile = { ...stateRef.current.myProfile, slot: pkt.slot, name: slotDisplayName(pkt.slot) };
        setMyProfile(prof);
        net.send({ t: 'HELLO', profile: prof });
        return;
      }
      if (pkt.t === 'GUEST_LEFT' && net.role === 'client') {
        setGuests((prev) => {
          const next = { ...prev };
          delete next[pkt.slot];
          return next;
        });
        return;
      }
      if (pkt.t === 'HELLO' && net.role === 'host') {
        const slot: CoopGuestSlot = fromSlot === 'p3' ? 'p3' : 'p2';
        const prof: CoopPlayerProfile = { ...pkt.profile, slot, name: slotDisplayName(slot) };
        const nextGuests = { ...stateRef.current.guests, [slot]: { profile: prof, ready: false } };
        setGuests(nextGuests);
        broadcastHostLobby(nextGuests);
      } else if (pkt.t === 'CLIENT_UPDATE' && net.role === 'host') {
        const slot: CoopGuestSlot = fromSlot === 'p3' ? 'p3' : 'p2';
        const prof: CoopPlayerProfile = { ...pkt.profile, slot, name: slotDisplayName(slot) };
        const nextGuests = { ...stateRef.current.guests, [slot]: { profile: prof, ready: pkt.ready } };
        setGuests(nextGuests);
        broadcastHostLobby(nextGuests);
      } else if (pkt.t === 'LOBBY_STATE' && net.role === 'client') {
        setHostCard({ ...pkt.host, slot: 'p1' });
        setGuests(pkt.guests ?? {});
        setSelectedMode(pkt.mode);
        setSelectedDiff(pkt.difficulty);
        if (pkt.mapId) setSelectedMap(pkt.mapId);
        if (pkt.workshopCode) setWorkshopCode(pkt.workshopCode);
        setSeed(pkt.seed);
        setCrisisIds(pkt.crisisIds ?? []);
        const myGSlot: CoopGuestSlot = net.localSlot === 'p3' ? 'p3' : 'p2';
        if (pkt.guests?.[myGSlot]) setMyReady(pkt.guests[myGSlot]!.ready);
      } else if (pkt.t === 'START_MATCH' && net.role === 'client') {
        clearRoomUrlParam();
        onStartMatchRef.current(
          'client',
          pkt.seed,
          pkt.mode,
          pkt.difficulty,
          pkt.p1,
          pkt.p2,
          pkt.crisisIds ?? [],
          pkt.mapId ?? 'classic_auto',
          pkt.p3,
          pkt.workshopCode
        );
      }
    };

    const onCustomStatus = (e: Event) => {
      const d = (e as CustomEvent).detail;
      handleStatus(d.status, d.role, d.roomCode, d.errorMsg, d.stageText, d.transportMode);
    };
    const onCustomRtt = (e: Event) => handleRtt((e as CustomEvent).detail);
    const onCustomPkt = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d && d.pkt) handlePacket(d.pkt, d.fromSlot);
      else handlePacket(d);
    };
    const onCustomGuestLeft = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d?.slot) handleGuestLeft(d.slot);
    };

    window.addEventListener('ww-coop-status', onCustomStatus);
    window.addEventListener('ww-coop-rtt', onCustomRtt);
    window.addEventListener('ww-coop-pkt', onCustomPkt);
    window.addEventListener('ww-coop-guest-left', onCustomGuestLeft);
    return () => {
      window.removeEventListener('ww-coop-status', onCustomStatus);
      window.removeEventListener('ww-coop-rtt', onCustomRtt);
      window.removeEventListener('ww-coop-pkt', onCustomPkt);
      window.removeEventListener('ww-coop-guest-left', onCustomGuestLeft);
    };
  }, [net]);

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
        (SKIN_CATALOG[sid].isDefault || metaSave.unlockedSkins.includes(sid) || myProfile.char === 'zani' || myProfile.char === 'shorekeeper')
    );
  }, [myProfile.char, metaSave.unlockedSkins]);

  const unlockedWeaponsForChar = useMemo(() => {
    const owned = ALL_WEAPON_IDS.filter(
      (wid) => WEAPON_CATALOG[wid].char === myProfile.char && (metaSave.weapons[wid] ?? 0) > 0
    );
    if (owned.length > 0) return owned;
    const fb: WeaponId =
      myProfile.char === 'phoebe' ? 'oceans_gift'
      : myProfile.char === 'phrolova' ? 'augment'
      : myProfile.char === 'zani' ? 'blazing_justice'
      : 'stellar_symphony';
    return [fb];
  }, [myProfile.char, metaSave.weapons]);

  const updateMyProfile = (patch: Partial<CoopPlayerProfile>) => {
    const effectiveSlot: CoopSlot = role === 'client' || tab === 'join' ? (localSlot === 'p3' ? 'p3' : 'p2') : 'p1';
    const next: CoopPlayerProfile = {
      ...myProfile,
      ...patch,
      slot: effectiveSlot,
      name: slotDisplayName(effectiveSlot),
      resonanceChain: metaSave.resonanceChains?.[patch.char ?? myProfile.char] ?? 0,
    };
    setMyProfile(next);
    if (net.role === 'host' && net.isConnected()) {
      broadcastHostLobby(undefined, next);
    } else if (net.role === 'client' && net.isConnected()) {
      net.send({ t: 'CLIENT_UPDATE', profile: next, ready: myReady });
    }
  };

  const handleSwitchChar = (char: CharacterId) => {
    const defSkin: SkinId =
      char === 'phoebe' ? 'phoebe_default' : char === 'phrolova' ? 'phrolova_default' : char === 'zani' ? 'zani_default' : 'shorekeeper_default';
    const defaultSkin: SkinId = metaSave.equippedSkins[char] ?? defSkin;
    const eqW = metaSave.equippedWeapons[char];
    const fallbackW: WeaponId =
      char === 'phoebe' ? 'oceans_gift' : char === 'phrolova' ? 'augment' : char === 'zani' ? 'blazing_justice' : 'stellar_symphony';
    const wid = eqW && (metaSave.weapons[eqW] ?? 0) > 0 ? eqW : fallbackW;
    updateMyProfile({
      char,
      skinId: defaultSkin,
      weaponId: wid,
      weaponRefine: Math.max(1, metaSave.weapons[wid] ?? 1),
      mainEchoId: char === 'phrolova' ? 'nightmare_hecate' : char === 'shorekeeper' ? 'sentry_construct' : 'diurnus_knight',
    });
  };

  const handleToggleReady = () => {
    if (net.role !== 'client' || !net.isConnected()) return;
    const nextReady = !myReady;
    setMyReady(nextReady);
    net.send({ t: 'CLIENT_UPDATE', profile: myProfile, ready: nextReady });
  };

  const handleHostModeChange = (m: GameMode) => {
    setSelectedMode(m);
    if (m === 'hologram_rush') setSelectedDiff('hologram');
    broadcastHostLobby(undefined, undefined, m, m === 'hologram_rush' ? 'hologram' : selectedDiff);
  };

  const handleHostDiffChange = (d: DifficultyId) => {
    setSelectedDiff(d);
    broadcastHostLobby(undefined, undefined, undefined, d);
  };

  const handleHostMapChange = (mId: SelectableMapId) => {
    setSelectedMap(mId);
    broadcastHostLobby(undefined, undefined, undefined, undefined, undefined, undefined, mId);
  };

  const handleHostWorkshopChange = (code: string) => {
    setWorkshopCode(code);
    broadcastHostLobby(undefined, undefined, undefined, undefined, undefined, undefined, undefined, code);
  };

  const handleToggleCrisis = (id: string) => {
    if (!isHostView) return;
    const next = crisisIds.includes(id) ? crisisIds.filter((x) => x !== id) : [...crisisIds, id];
    setCrisisIds(next);
    broadcastHostLobby(undefined, undefined, undefined, undefined, undefined, next);
  };

  const handleToggleMyMetamorph = (id: UpgradeMetaphorId) => {
    const cur = myProfile.metamorphIds ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < 4 ? [...cur, id] : cur;
    updateMyProfile({ metamorphIds: next });
  };

  const activeGuestList = (['p2', 'p3'] as CoopGuestSlot[])
    .map((s) => guests[s])
    .filter((g): g is { profile: CoopPlayerProfile; ready: boolean } => Boolean(g));
  const allGuestsReady = activeGuestList.length > 0 && activeGuestList.every((g) => g.ready);
  const playerCount = 1 + activeGuestList.length;
  const pvpveTooMany = selectedMode === 'pvpve_race' && playerCount > 2;
  const workshopInvalid = selectedMode === 'custom_stage' && !decodedWorkshop.ok;

  const handleHostLaunch = () => {
    if (net.role !== 'host' || !net.isConnected() || !allGuestsReady || pvpveTooMany || workshopInvalid) return;
    const cleanSeed = seed.trim().toUpperCase() || generateRandomSeed();
    const p1: CoopPlayerProfile = { ...myProfile, slot: 'p1', name: 'P1 · 房主' };
    const p2 = guests.p2?.profile ? { ...guests.p2.profile, slot: 'p2' as const, name: 'P2 · 客机' } : undefined;
    const p3 = selectedMode !== 'pvpve_race' && guests.p3?.profile ? { ...guests.p3.profile, slot: 'p3' as const, name: 'P3 · 客机' } : undefined;
    const activeCrisis = selectedMode === 'hologram_rush' ? crisisIds : [];
    const wCode = selectedMode === 'custom_stage' ? workshopCode.trim() : undefined;
    net.send({
      t: 'START_MATCH',
      seed: cleanSeed,
      mode: selectedMode,
      difficulty: selectedDiff,
      mapId: selectedMap,
      crisisIds: activeCrisis,
      workshopCode: wCode,
      p1,
      p2,
      p3,
    });
    clearRoomUrlParam();
    onStartCoopMatch('host', cleanSeed, selectedMode, selectedDiff, p1, p2, activeCrisis, selectedMap, p3, wCode);
  };

  const handleSwitchTab = (nextTab: 'host' | 'join') => {
    if (nextTab === tab) return;
    net.disconnect();
    setHostCard(null);
    setGuests({});
    setMyReady(false);
    setErrorMsg(undefined);
    setTab(nextTab);
    setLocalSlot(nextTab === 'host' ? 'p1' : 'p2');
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
  const connected = status === 'connected';
  const p1Card = isHostView ? myProfile : hostCard;
  const p2Card = !isHostView && localSlot === 'p2' ? myProfile : (guests.p2?.profile ?? null);
  const p3Card = !isHostView && localSlot === 'p3' ? myProfile : (guests.p3?.profile ?? null);
  const p2Ready = !isHostView && localSlot === 'p2' ? myReady : Boolean(guests.p2?.ready);
  const p3Ready = !isHostView && localSlot === 'p3' ? myReady : Boolean(guests.p3?.ready);

  const renderPlayerCard = (
    slot: CoopSlot,
    accentBg: string,
    ringColor: string,
    prof: CoopPlayerProfile | null,
    isEditable: boolean,
    readyBadge?: { ready: boolean; isHost?: boolean }
  ) => {
    const slotLabel = slotDisplayName(slot);
    if (!prof) {
      return (
        <div className="flex min-h-[205px] flex-1 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-ink/45 bg-white/75 p-3 text-center">
          <Users className="h-8 w-8 text-ink/35" />
          <div className="text-xs font-black text-ink">{slotLabel} {slot === 'p3' ? '（可选 3P 席位）' : '等待连入...'}</div>
          <p className="max-w-[200px] text-[10px] font-bold text-ink-soft">
            {slot === 'p3'
              ? '房间码自动支持第 3 位好友加入（3P 敌方血量 2.2× · 支持三重合奏超载！）'
              : isHostView
                ? '复制房间码或邀请链接发给好友，支持双/三同角色全涂装同台！'
                : '输入 6 位房间码并点击连入即可并肩作战！'}
          </p>
        </div>
      );
    }

    const skinDef = SKIN_CATALOG[prof.skinId] ?? SKIN_CATALOG.phoebe_default;
    const wepDef = prof.weaponId ? WEAPON_CATALOG[prof.weaponId] : null;
    const chainLv = prof.resonanceChain ?? 0;

    return (
      <div
        className={`flex flex-1 flex-col justify-between gap-2 rounded-2xl border-2 border-ink p-2.5 shadow-card-sm ${accentBg}`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            <span
              className="rounded-full border border-ink px-2 py-0.5 text-[10px] font-black text-white"
              style={{ backgroundColor: ringColor }}
            >
              {slotLabel}
            </span>
            <span className="rounded-full border border-ink bg-white px-1.5 py-0.5 text-[9px] font-black text-ink">
              S{chainLv}
            </span>
          </div>
          {readyBadge && (
            <span
              className={`rounded-full border border-ink px-2 py-0.5 text-[10px] font-black ${
                readyBadge.isHost
                  ? 'bg-[#fde047] text-ink'
                  : readyBadge.ready
                    ? 'bg-[#4ade80] text-[#14532d]'
                    : 'bg-white text-ink-soft'
              }`}
            >
              {readyBadge.isHost ? '👑 房主' : readyBadge.ready ? '✓ 已准备' : '整备中'}
            </span>
          )}
        </div>

        {/* Full-Body Skin + Weapon Preview */}
        <div className="flex items-center gap-2 rounded-xl border border-ink/30 bg-white/90 p-2">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#fff9ed] to-[#f3e8ff]">
            <img src={getSkinUrl(prof.skinId)} alt={skinDef.name} className="max-h-18 max-w-[70px] object-contain" />
            {wepDef && (
              <div className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-xl border border-ink bg-white p-0.5 shadow">
                <img src={wepDef.image} alt={wepDef.name} className="h-full w-full object-contain" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 text-left">
            <div className="truncate text-[11px] font-black text-ink">
              {prof.char === 'phoebe' ? '✨ 菲比' : prof.char === 'phrolova' ? '🌺 弗洛洛' : prof.char === 'zani' ? '🛡️ 赞妮' : '🦋 守岸人'} · {skinDef.name}
            </div>
            {wepDef && (
              <div className="truncate text-[10px] font-bold text-ink-soft">
                ⚔ {wepDef.name} <span className="font-black text-[#d97706]">R{prof.weaponRefine}</span>
              </div>
            )}
            <div className="flex items-center gap-1 text-[10px] font-bold text-ink-soft">
              <img src={getEchoUrl(prof.mainEchoId)} alt="" className="h-3.5 w-3.5 object-contain" />
              <span className="truncate">{ECHO_DEFS[prof.mainEchoId]?.name}</span>
            </div>
            {prof.titleId && DYNAMIC_TITLE_MAP[prof.titleId] && (
              <div className="mt-0.5">
                <span
                  className="inline-block rounded-full border bg-[#1c1324] px-1.5 py-0.5 text-[9px] font-black"
                  style={{ borderColor: DYNAMIC_TITLE_MAP[prof.titleId].glowColor }}
                >
                  <span
                    className="animated-title-text"
                    style={{
                      backgroundImage: `linear-gradient(90deg, ${DYNAMIC_TITLE_MAP[prof.titleId].gradient[0]}, ${DYNAMIC_TITLE_MAP[prof.titleId].gradient[1]}, ${DYNAMIC_TITLE_MAP[prof.titleId].gradient[2]}, ${DYNAMIC_TITLE_MAP[prof.titleId].gradient[0]})`,
                    }}
                  >
                    {DYNAMIC_TITLE_MAP[prof.titleId].name}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Interactive Selectors for Local Player */}
        {isEditable && (
          <div className="flex flex-col gap-1">
            <div className="grid grid-cols-4 gap-1">
              {(['phoebe', 'phrolova', 'zani', 'shorekeeper'] as CharacterId[]).map((cid) => (
                <button
                  key={cid}
                  type="button"
                  onClick={() => handleSwitchChar(cid)}
                  className={`storybook-btn min-h-[34px] rounded-xl px-1 py-0.5 text-[10px] font-black ${
                    prof.char === cid
                      ? cid === 'phoebe'
                        ? 'bg-[#fef08a] ring-2 ring-ink'
                        : cid === 'phrolova'
                          ? 'bg-[#fecdd3] ring-2 ring-ink'
                          : cid === 'zani'
                            ? 'bg-[#fdba74] ring-2 ring-ink'
                            : 'bg-[#7dd3fc] ring-2 ring-ink'
                      : 'bg-white'
                  }`}
                >
                  {cid === 'phoebe' ? '菲比' : cid === 'phrolova' ? '弗洛洛' : cid === 'zani' ? '赞妮' : '守岸人'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1">
              <select
                aria-label="选择涂装"
                value={prof.skinId}
                onChange={(e) => updateMyProfile({ skinId: e.target.value as SkinId })}
                className="min-h-[36px] rounded-xl border-2 border-ink bg-white px-1 text-[10px] font-black outline-none"
              >
                {unlockedSkinsForChar.map((sid) => (
                  <option key={sid} value={sid}>{SKIN_CATALOG[sid].name}</option>
                ))}
              </select>

              <select
                aria-label="选择武器"
                value={prof.weaponId ?? ''}
                onChange={(e) => {
                  const wid = e.target.value as WeaponId;
                  updateMyProfile({ weaponId: wid, weaponRefine: Math.max(1, metaSave.weapons[wid] ?? 1) });
                }}
                className="min-h-[36px] rounded-xl border-2 border-ink bg-white px-1 text-[10px] font-black outline-none"
              >
                {unlockedWeaponsForChar.map((wid) => (
                  <option key={wid} value={wid}>{WEAPON_CATALOG[wid].name}</option>
                ))}
              </select>

              <select
                aria-label="选择主声骸"
                value={prof.mainEchoId}
                onChange={(e) => updateMyProfile({ mainEchoId: e.target.value as EchoId })}
                className="min-h-[36px] rounded-xl border-2 border-ink bg-white px-1 text-[10px] font-black outline-none"
              >
                {QUICK_ECHOES.map((eid) => (
                  <option key={eid} value={eid}>{ECHO_DEFS[eid].name}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="pointer-events-auto safe-area-pad fixed inset-0 z-40 flex items-center justify-center bg-[#1e1522]/85 p-2 sm:p-3">
      <div className="storybook-panel storybook-scroll animate-pop-in flex max-h-[94vh] w-full max-w-6xl flex-col gap-2 overflow-y-auto rounded-[28px] bg-[#fffcf5] p-3 sm:p-4">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink/15 pb-2">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-ink bg-gradient-to-br from-[#fde047] to-[#fb7185]">
              <Users className="h-5 w-5 text-ink" />
            </span>
            <div>
              <h2 className="text-base font-black text-ink sm:text-xl">2P / 3P 星型联机大厅 · 共斗 &amp; 竞速捣乱赛</h2>
              <p className="text-[10px] font-bold text-ink-soft sm:text-[11px]">
                星型拓扑最多 3 人同屏 · 单人掉线绝不炸房 · 支持 2P 竞速捣乱赛 &amp; 自定义工坊分享码
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {connected && (
              <div className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 py-1 text-xs font-black">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getPingColor(rttMs) }} />
                <Wifi className="h-3.5 w-3.5" />
                <span>{rttMs} ms · {playerCount}/3人</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${transportMode === 'relay' ? 'bg-[#e0f2fe] text-[#0369a1]' : 'bg-[#dcfce7] text-[#15803d]'}`}>
                  {transportMode === 'relay' ? '☁ 云端中继' : '⚡ P2P直连'}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowTurnConfig((v) => !v)}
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
              📡 已识别邀请房间码 <span className="rounded bg-white px-2 py-0.5 font-mono text-sm">#{cleanInvite}</span>！自动分配 P2 / P3 席位：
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
                onClick={() => { setConnectPref('relay'); net.joinRoom(joinCodeInput, 'relay'); }}
                className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-[#0284c7] px-3 py-1.5 text-xs font-black text-white disabled:opacity-60"
              >
                <Cloud className="h-3.5 w-3.5" />云端中继秒连
              </button>
            </div>
          </div>
        )}

        {/* Create vs Join Tabs + Room Code Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-[#f8f1e3] p-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSwitchTab('host')}
              className={`storybook-btn min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-black ${tab === 'host' ? 'bg-[#fde047] ring-2 ring-ink' : 'bg-white'}`}
            >
              👑 创建房间 (房主 P1)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('join')}
              className={`storybook-btn min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-black ${tab === 'join' ? 'bg-[#fbcfe8] ring-2 ring-ink' : 'bg-white'}`}
            >
              🚀 加入房间 (自动分配 P2/P3)
            </button>
          </div>

          {tab === 'host' ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-ink bg-white px-3 py-1.5">
                <span className="text-[11px] font-bold text-ink-soft">房间码</span>
                <span data-testid="coop-room-code" className="font-mono text-base font-black tracking-wider text-phrolova">
                  {roomCode || '------'}
                </span>
              </div>
              <button type="button" disabled={!roomCode} onClick={handleCopyCode} className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-black">
                {copiedCode ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCode ? '已复制' : '复制房间码'}
              </button>
              <button type="button" disabled={!roomCode} onClick={handleCopyInviteLink} className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-[#dbeafe] px-3 py-1.5 text-xs font-black">
                {copiedLink ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedLink ? '链接已复制!' : '复制直连邀请链接'}
              </button>
              {status === 'error' && (
                <button type="button" onClick={() => net.createRoom()} className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-[#fde047] px-2.5 py-1.5 text-xs font-black">
                  <RefreshCw className="h-3.5 w-3.5" />重试建房
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center overflow-hidden rounded-xl border-2 border-ink bg-white">
                <button type="button" onClick={() => setConnectPref('auto')} className={`flex min-h-[38px] items-center gap-1 px-2.5 text-[11px] font-black ${connectPref === 'auto' ? 'bg-[#fef08a] text-ink' : 'bg-white text-ink-soft'}`}>
                  <Zap className="h-3.5 w-3.5" />智能穿透
                </button>
                <button type="button" onClick={() => setConnectPref('relay')} className={`flex min-h-[38px] items-center gap-1 border-l-2 border-ink px-2.5 text-[11px] font-black ${connectPref === 'relay' ? 'bg-[#bae6fd] text-[#0c4a6e]' : 'bg-white text-ink-soft'}`}>
                  <Cloud className="h-3.5 w-3.5" />云端中继
                </button>
              </div>
              <input
                type="text"
                data-testid="coop-join-input"
                value={joinCodeInput}
                maxLength={8}
                placeholder="输入6位房间码"
                onChange={(e) => setJoinCodeInput(normalizeRoomCode(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && joinCodeInput.length >= 4 && status !== 'joining') net.joinRoom(joinCodeInput, connectPref);
                }}
                className="min-h-[40px] w-36 rounded-xl border-2 border-ink bg-white px-3 font-mono text-sm font-black uppercase tracking-wider outline-none"
              />
              {status === 'joining' ? (
                <button type="button" onClick={() => net.cancelJoin()} className="storybook-btn flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#fecdd3] px-4 py-1.5 text-xs font-black text-[#991b1b]">
                  <X className="h-4 w-4" />取消连入
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="coop-join-btn"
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

        {/* Live Handshake Diagnostics */}
        {stageText && (status === 'creating' || status === 'joining' || (status === 'waiting' && tab === 'host')) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#0284c7] bg-[#f0f9ff] px-3 py-1.5 text-xs font-black text-[#0c4a6e]">
            <span className="flex items-center gap-2">
              {status === 'joining' || status === 'creating' ? <Loader2 className="h-4 w-4 animate-spin text-[#0284c7]" /> : <Cloud className="h-4 w-4 text-[#0284c7]" />}
              {stageText}
            </span>
            {status === 'joining' && tab === 'join' && connectPref === 'auto' && (
              <button type="button" onClick={() => { setConnectPref('relay'); net.joinRoom(joinCodeInput, 'relay'); }} className="rounded-lg border border-ink bg-[#bae6fd] px-2.5 py-1 text-[11px] font-black text-ink">
                跳过等待，立刻走云端中继 →
              </button>
            )}
          </div>
        )}

        {showTurnConfig && (
          <div className="flex flex-col gap-2 rounded-2xl border-2 border-ink/50 bg-[#f8fafc] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-black text-ink">⚙ 高级网络配置（已内置国内 STUN + 双节点免费 WSS 云端中继）</span>
              <button type="button" onClick={() => setShowTurnConfig(false)} className="font-black text-ink-soft">收起 ✕</button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <input type="text" value={turnCfg.urls} placeholder="自定义 TURN URL" onChange={(e) => setTurnCfg({ ...turnCfg, urls: e.target.value })} className="rounded-xl border border-ink/40 bg-white px-2.5 py-1.5 text-[11px] font-bold sm:col-span-2" />
              <input type="text" value={turnCfg.username} placeholder="Username" onChange={(e) => setTurnCfg({ ...turnCfg, username: e.target.value })} className="rounded-xl border border-ink/40 bg-white px-2.5 py-1.5 text-[11px] font-bold" />
              <div className="flex gap-1.5">
                <input type="password" value={turnCfg.credential} placeholder="Credential" onChange={(e) => setTurnCfg({ ...turnCfg, credential: e.target.value })} className="min-w-0 flex-1 rounded-xl border border-ink/40 bg-white px-2.5 py-1.5 text-[11px] font-bold" />
                <button type="button" onClick={() => { saveCustomTurnConfig(turnCfg); setTurnSavedHint(true); window.setTimeout(() => setTurnSavedHint(false), 1800); }} className="storybook-btn rounded-xl bg-[#fde047] px-3 py-1 text-[11px] font-black text-ink">
                  {turnSavedHint ? '已保存' : '保存'}
                </button>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#dc2626] bg-[#fee2e2] px-3.5 py-2 text-xs font-black text-[#991b1b]">
            <span>⚠ {errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(undefined)}><X className="h-4 w-4" /></button>
          </div>
        )}

        {/* 3P Trio Cards: P1 Host | P2 Guest | P3 Guest */}
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
          {renderPlayerCard('p1', 'bg-gradient-to-b from-[#fefce8] to-[#e0f2fe]', '#0284c7', p1Card, isHostView, p1Card ? { ready: true, isHost: true } : undefined)}
          {renderPlayerCard('p2', 'bg-gradient-to-b from-[#fdf2f8] to-[#f3e8ff]', '#db2777', p2Card, !isHostView && localSlot === 'p2', p2Card ? { ready: p2Ready } : undefined)}
          {renderPlayerCard('p3', 'bg-gradient-to-b from-[#f0fdf4] to-[#dcfce7]', '#16a34a', p3Card, !isHostView && localSlot === 'p3', p3Card ? { ready: p3Ready } : undefined)}
        </div>

        {/* Mode-Specific Panel: PvPvE Race Rules */}
        {selectedMode === 'pvpve_race' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#dc2626] bg-gradient-to-r from-[#fff1f2] to-[#fef9c3] px-3.5 py-2 text-xs font-black text-[#9f1239]">
            <span className="flex items-center gap-1.5">
              <Swords className="h-4 w-4 text-[#dc2626]" />
              ⚔ 2P 竞速捣乱赛：对称独立 5 波怪潮竞速！清怪攒点数按 [Z]空投120红名(50点) · [X]烤串烟雾弹(30点) · [C]场地反转(40点)！
            </span>
            {pvpveTooMany && <span className="rounded-lg bg-[#dc2626] px-2 py-0.5 text-[10px] text-white">⚠ 竞速捣乱赛仅限 2P 对战（当前 3 人）</span>}
          </div>
        )}

        {/* Mode-Specific Panel: Custom Stage Workshop Share Code */}
        {selectedMode === 'custom_stage' && (
          <div className="flex flex-col gap-1.5 rounded-2xl border-2 border-[#7c3aed] bg-[#f5f3ff] p-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 font-black text-[#581c87]">
              <span className="flex items-center gap-1"><Wrench className="h-4 w-4" />🛠 自定义工坊分享码（{isHostView ? '房主粘贴 WW33-... 同步给全队' : '房主同步关卡'}）</span>
              {decodedWorkshop.ok && (
                <span className="rounded-full border border-ink bg-[#fde047] px-2 py-0.5 text-[10px] text-ink">
                  「{decodedWorkshop.config.title}」· {decodedWorkshop.config.waves}波 · {decodedWorkshop.config.bossIds.length} Boss
                </span>
              )}
            </div>
            <input
              type="text"
              readOnly={!isHostView}
              value={workshopCode}
              onChange={(e) => handleHostWorkshopChange(e.target.value)}
              placeholder="粘贴 WW33-... 自定义工坊分享码"
              className="min-h-[38px] w-full rounded-xl border-2 border-ink bg-white px-2.5 font-mono text-[11px] font-bold outline-none"
            />
            {!decodedWorkshop.ok && <div className="text-[10px] font-black text-[#dc2626]">⚠ {decodedWorkshop.error}</div>}
          </div>
        )}

        {/* Mode 2 (Hologram Rush) Crisis & 4-Metamorphosis Config */}
        {selectedMode === 'hologram_rush' && (
          <div className="grid grid-cols-1 gap-2.5 rounded-2xl border-2 border-[#ca8a04] bg-[#fffbeb] p-2.5 lg:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-black text-phrolova">
                <span className="flex items-center gap-1"><Flame className="h-3.5 w-3.5" />危机词条（{isHostView ? '房主勾选' : '只读同步'}）</span>
                <span className="rounded-full border border-ink bg-[#fde047] px-2 py-0.5 text-[10px] text-ink">{calcCrisisStars(crisisIds)} / {MAX_CRISIS_STARS} ★</span>
              </div>
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {CRISIS_MODIFIERS.filter((m) => !m.bossFilter).map((m) => {
                  const active = crisisIds.includes(m.id);
                  return (
                    <button key={m.id} type="button" disabled={!isHostView} onClick={() => handleToggleCrisis(m.id)} className={`rounded-lg border px-1.5 py-1 text-left text-[10px] font-black transition disabled:cursor-default ${active ? 'border-[#dc2626] bg-[#fee2e2] text-[#991b1b]' : 'border-ink/30 bg-white text-ink-soft'}`}>
                      <div className="flex justify-between gap-1"><span className="truncate">{m.name}</span><span>{m.stars}★</span></div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-black text-[#b45309]">
                <span>★ 我的 4 项金色【心象蜕变】({(myProfile.metamorphIds ?? []).length}/4)</span>
                <span className="text-[10px] text-ink-soft">各自独立配置</span>
              </div>
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {METAMORPHOSIS_IDS.map((mid) => {
                  const d = METAPHOR_DEFS[mid];
                  const picked = (myProfile.metamorphIds ?? []).includes(mid);
                  return (
                    <button key={mid} type="button" onClick={() => handleToggleMyMetamorph(mid)} className={`rounded-lg border px-1.5 py-1 text-left text-[10px] font-black transition ${picked ? 'border-[#ca8a04] bg-[#fef08a] text-ink' : 'border-ink/30 bg-white text-ink-soft'}`}>
                      <span className="truncate">{d.icon} {d.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Host-Synced Battlefield Row */}
        {selectedMode !== 'custom_stage' && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border-2 border-ink/40 bg-white/85 px-3 py-1.5">
            <span className="text-xs font-black text-ink">🗺 主题战场：</span>
            {SELECTABLE_BATTLEFIELDS.map((bf) => {
              const active = selectedMap === bf.id;
              return (
                <button key={bf.id} type="button" disabled={!isHostView} onClick={() => handleHostMapChange(bf.id)} className={`storybook-btn min-h-[34px] rounded-xl px-2.5 py-1 text-[11px] font-black transition disabled:cursor-default ${active ? 'bg-[#fef08a] text-ink ring-2 ring-ink' : 'bg-white text-ink-soft opacity-80'}`}>
                  {bf.icon} {bf.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom Mode Selector + Ready / Start Match Bar */}
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-ink bg-[#f8f1e3] p-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-black text-ink">模式：</span>
            {MODE_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`coop-mode-${m.id}`}
                disabled={!isHostView}
                onClick={() => handleHostModeChange(m.id)}
                className={`storybook-btn min-h-[38px] rounded-xl px-2.5 py-1 text-[11px] font-black ${selectedMode === m.id ? 'bg-[#fde047] ring-2 ring-ink' : 'bg-white opacity-85'} disabled:cursor-default`}
              >
                {m.label}
              </button>
            ))}

            {selectedMode !== 'hologram_rush' && selectedMode !== 'training' && selectedMode !== 'pvpve_race' && (
              <div className="ml-1 flex items-center gap-1 border-l-2 border-ink/20 pl-2">
                {(['casual', 'inferno', 'hologram'] as DifficultyId[]).map((did) => (
                  <button key={did} type="button" disabled={!isHostView} onClick={() => handleHostDiffChange(did)} className={`storybook-btn min-h-[38px] rounded-xl px-2 py-1 text-[11px] font-black ${selectedDiff === did ? 'bg-[#fbcfe8] ring-2 ring-ink' : 'bg-white'} disabled:cursor-default`}>
                    {DIFFICULTY_DEFS[did].name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            {isHostView ? (
              <button
                type="button"
                data-testid="coop-host-start-btn"
                disabled={!connected || !allGuestsReady || pvpveTooMany || workshopInvalid}
                onClick={handleHostLaunch}
                className="storybook-btn flex min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-[#fde047] via-[#facc15] to-[#fb7185] px-5 py-2 text-sm font-black text-ink disabled:opacity-45"
              >
                <Crown className="h-4 w-4" />
                {!connected
                  ? status === 'creating' ? '正在创建房间...' : '等待好友连入 (2P/3P)...'
                  : pvpveTooMany
                    ? '竞速赛限 2 人'
                    : !allGuestsReady
                      ? '等待全员点击准备...'
                      : selectedMode === 'pvpve_race'
                        ? '⚔ 开始 2P 竞速捣乱赛!'
                        : `开始 ${playerCount}P 联机共斗!`}
              </button>
            ) : (
              <button
                type="button"
                data-testid="coop-client-ready-btn"
                disabled={!connected}
                onClick={handleToggleReady}
                className={`storybook-btn flex min-h-[44px] items-center gap-2 rounded-2xl px-6 py-2 text-sm font-black ${myReady ? 'bg-[#4ade80] text-[#14532d] ring-2 ring-ink' : 'bg-[#fde047] text-ink'} disabled:opacity-45`}
              >
                <ShieldCheck className="h-4 w-4" />
                {!connected ? '请先输入房间码连入' : myReady ? `✓ ${localSlot.toUpperCase()} 已准备` : `${localSlot.toUpperCase()} 准备就绪`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
