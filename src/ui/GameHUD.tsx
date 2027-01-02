import React, { useEffect, useState } from 'react';
import { Backpack, CheckCircle2, Circle, HelpCircle, Pause, Settings, Smile, Wifi } from 'lucide-react';
import { getEchoUrl, getEmoteUrl, getSkinUrl } from '../engine/AssetLoader';
import { getPingColor } from '../net/CoopNetwork';
import { EMOTE_CATALOG } from '../game/BanterSystem';
import { ECHO_DEFS } from '../game/EchoSystem';
import { STYLE_TIERS } from '../game/StyleSystem';
import { ALL_CHARACTER_IDS, DIFFICULTY_DEFS, type CharacterId, type EmoteIndex, type FinaleSupplyChoice, type HudSnapshot, type SkinId } from '../game/types';
import { ILLUSIVE_RELIC_MAP } from '../modes/IllusiveRelics';

const CHAR_HUD_META: Record<CharacterId, { name: string; badgeBg: string; defaultSkin: SkinId }> = {
  phoebe: { name: '菲比', badgeBg: 'bg-[#6e9be8]', defaultSkin: 'phoebe_default' },
  phrolova: { name: '弗洛洛', badgeBg: 'bg-phrolova', defaultSkin: 'phrolova_default' },
  zani: { name: '赞妮', badgeBg: 'bg-[#ea580c]', defaultSkin: 'zani_default' },
  shorekeeper: { name: '守岸人', badgeBg: 'bg-[#0284c7]', defaultSkin: 'shorekeeper_default' },
};

interface GameHUDProps {
  hud: HudSnapshot;
  isTouchMode: boolean;
  onPause: () => void;
  onOpenSettings: () => void;
  onOpenLoadout: () => void;
  onOpenGuide: () => void;
  onSkipTutorial: () => void;
  onSwitchLeader: (to: CharacterId) => void;
  onTriggerSkill: () => void;
  onTriggerLib: () => void;
  onTriggerEcho: () => void;
  onTriggerTactical: () => void;
  onTriggerDualUlt: () => void;
  onTriggerGrapple: () => void;
  onTriggerAbsorb: () => void;
  onTriggerParry: () => void;
  onTriggerEmote: (idx: EmoteIndex, char?: CharacterId) => void;
  onBuyRestSkewer: () => void;
  onBuyRestTuners: () => void;
  onBuyRestRelic: () => void;
  onBuyRestMetamorph: () => void;
  onSkipIntermission: () => void;
  onToggleCoopRestReady?: () => void;
  onChooseTowerDoor: (door: 'tune' | 'metamorph' | 'skewer') => void;
  onChooseFinaleSupply: (choice: FinaleSupplyChoice) => void;
  onTriggerPvpveDisrupt?: (kind: 'red_mob' | 'smoke' | 'chaos') => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  isTouchMode,
  onPause,
  onOpenSettings,
  onOpenLoadout,
  onOpenGuide,
  onSkipTutorial,
  onSwitchLeader,
  onTriggerSkill,
  onTriggerLib,
  onTriggerEcho,
  onTriggerTactical,
  onTriggerDualUlt,
  onTriggerGrapple,
  onTriggerAbsorb,
  onTriggerParry,
  onTriggerEmote,
  onBuyRestSkewer,
  onBuyRestTuners,
  onBuyRestRelic,
  onBuyRestMetamorph,
  onSkipIntermission,
  onToggleCoopRestReady,
  onChooseTowerDoor,
  onChooseFinaleSupply,
  onTriggerPvpveDisrupt,
}) => {
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [emoteTab, setEmoteTab] = useState<CharacterId>(hud.leader);
  const [buildDrawerOpen, setBuildDrawerOpen] = useState(false);

  useEffect(() => {
    setEmoteTab(hud.leader);
  }, [hud.leader]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'v' || ev.key === 'V') setEmoteOpen((o) => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100));
  const styleTier = STYLE_TIERS.find((t) => t.rank === hud.styleRank) ?? STYLE_TIERS[0];
  const diffDef = DIFFICULTY_DEFS[hud.difficulty];
  const mainEcho = hud.equippedEchoes[0] ?? null;
  const concertoFull = hud.concerto >= 100;
  const leader = hud.leader;
  const isPhoebe = leader === 'phoebe';
  const isPhrolova = leader === 'phrolova';
  const isZani = leader === 'zani';
  const isShorekeeper = leader === 'shorekeeper';
  const squadRoster: CharacterId[] = hud.squadRoster && hud.squadRoster.length >= 2 ? hud.squadRoster : ['phoebe', 'phrolova', 'zani'];
  const standbyChars = squadRoster.filter((c) => c !== leader);
  const nextTabChar: CharacterId = squadRoster[(squadRoster.indexOf(leader) + 1) % squadRoster.length] ?? 'phoebe';
  const notesFull = hud.phrolovaNotes.length >= 6;
  const prayerFull = hud.phoebePrayer >= 100;
  const domainStageName = hud.shorekeeperDomainStage === 3 ? '终极星域' : hud.shorekeeperDomainStage === 2 ? '解构星域' : hud.shorekeeperDomainStage === 1 ? '浅析星域' : '星域待展开';

  // Dynamic real-time keycap labels & highlight states across all 4 heroes
  const lmbLabel = isPhoebe
    ? (prayerFull ? '长按·赦罪' : hud.phoebeHeavyReady ? '星辉重击' : '衍射普攻')
    : isPhrolova
      ? (notesFull ? '长按·谱曲终末' : hud.phrolovaReincarnation ? '重世斩击' : '湮灭普攻')
      : isZani
        ? (hud.zaniBerserkSec > 0 ? '烈焰大剑斩' : '重盾三连')
        : '星芒音浪';
  const eLabel = isPhoebe
    ? (hud.phoebeMirrorActive ? '瞬移进环' : prayerFull ? '长按·告解' : '放镜之环')
    : isPhrolova
      ? (hud.requiemReady ? '安魂交叉斩' : hud.phrolovaReincarnation ? '梦呓' : '进重世')
      : isZani
        ? '光噪引爆'
        : '星蝶协奏';
  const eCd = isPhoebe
    ? hud.phoebeSkillCd
    : isPhrolova
      ? (hud.requiemReady ? 0 : hud.phrolovaSkillCd)
      : isZani
        ? hud.zaniSkillCd
        : hud.shorekeeperSkillCd;
  const rmbLabel = isPhoebe
    ? (hud.phoebeShieldActive ? '引爆光羽!' : '棱镜壁垒')
    : isPhrolova
      ? '绯红华尔兹'
      : isZani
        ? (hud.zaniGuardActive ? '举盾格挡!' : '长按盾反')
        : (hud.shorekeeperShieldActive ? '星穹折射中' : '星穹折射');
  const rmbCd = isPhoebe
    ? (hud.phoebeShieldActive ? 0 : hud.phoebeShieldCd)
    : isPhrolova
      ? hud.phrolovaWaltzCd
      : isZani
        ? (hud.zaniGuardActive ? 0 : hud.zaniGuardCd)
        : (hud.shorekeeperShieldActive ? 0 : hud.shorekeeperShieldCd);
  const dualReady = hud.dualUltCharge >= 100;
  const rLabel = isPhoebe
    ? '启明誓愿'
    : isPhrolova
      ? (hud.phrolovaMaestroActive ? '谢幕' : hud.phrolovaTuned ? '召唤赫卡忒' : '待定音')
      : isZani
        ? (hud.zaniBerserkSec > 0 ? `大剑${hud.zaniBerserkSec.toFixed(0)}s` : '终末加班')
        : (hud.shorekeeperDomainSec > 0 ? `${domainStageName}` : '终极星域');
  const rCd = isPhoebe ? hud.phoebeLibCd : isPhrolova ? hud.phrolovaLibCd : isZani ? hud.zaniLibCd : hud.shorekeeperLibCd;
  const shiftLabel = isPhoebe ? '短闪/长按滑行' : isShorekeeper ? '短闪/长按化蝶' : '极限闪避';
  const qLabel = hud.phrolovaMaestroActive ? '赫卡忒追击' : (mainEcho ? ECHO_DEFS[mainEcho.id].qSkillName.slice(0, 5) : '声骸技');
  const visibleEmotes = EMOTE_CATALOG.filter((em) => em.char === emoteTab);

  const TUTORIAL_LABELS = [
    'WASD 移动 + 菲比长按 Shift 御杖滑行 1 秒',
    '菲比按 E 放镜之环，再长按 E/左键 切形态重击',
    '按 Tab 切弗洛洛，等黄白双圈重合按 Space 弹反',
    '击倒木桩，靠近按 F 吸收声骸，再按 Q 释放',
    '瞄准发光锚点按 T 钩锁完成立体机动',
  ];

  return (
    <div className={`pointer-events-none absolute inset-0 z-10 flex flex-col justify-between ${isTouchMode ? 'safe-area-pad py-2' : 'p-3'}`}>
      {/* TOP BAR */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          {/* Top-Left: HP, XP, Active Sonata Sets */}
          <div className="flex flex-col gap-1.5">
            <div className="storybook-panel-sm flex items-center gap-2.5 rounded-2xl px-3 py-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-ink bg-[#fde047] text-xs font-black">Lv.{hud.level}</div>
              <div className="flex w-44 flex-col gap-1">
                <div className="relative h-4 overflow-hidden rounded-full border-2 border-ink bg-[#efe3ce]">
                  <div className="h-full bg-gradient-to-r from-[#fb7185] to-[#e11d48]" style={{ width: `${hpPct}%` }} />
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white text-outline-ink">{hud.hp} / {hud.maxHp}</div>
                </div>
                <div className="relative h-2 overflow-hidden rounded-full border border-ink bg-[#e8eef7]">
                  <div className="h-full bg-[#3b82f6]" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1 max-w-[320px]">
              {hud.inSpotlight && <span className="rounded-lg border border-ink bg-[#fde047] px-2 py-0.5 text-[10px] font-black">✦ 聚光灯 暴击+50%</span>}
              {hud.dodgeCounterReady && <span className="rounded-lg border border-ink bg-[#7dd3fc] px-2 py-0.5 text-[10px] font-black animate-pulse">闪避反击就绪!</span>}
              {hud.phoebeGliding && <span className="rounded-lg border border-ink bg-[#fef08a] px-2 py-0.5 text-[10px] font-black">✦ 御杖滑行 (免火/冰)</span>}
              {hud.zaniBerserkSec > 0 && <span className="rounded-lg border border-ink bg-[#fb923c] px-2 py-0.5 text-[10px] font-black text-white animate-pulse">🔥 烈焰大剑狂暴 {hud.zaniBerserkSec.toFixed(1)}s</span>}
              {hud.zaniGuardActive && <span className="rounded-lg border border-ink bg-[#fed7aa] px-2 py-0.5 text-[10px] font-black text-[#9a3412]">🛡️ 坚壁盾反架势</span>}
              {hud.shorekeeperGliding && <span className="rounded-lg border border-ink bg-[#bae6fd] px-2 py-0.5 text-[10px] font-black text-[#0c4a6e]">🦋 化蝶穿行中</span>}
              {hud.shorekeeperDomainSec > 0 && (
                <span className="rounded-lg border border-ink bg-[#38bdf8] px-2 py-0.5 text-[10px] font-black text-white">
                  ✨ {domainStageName} ({hud.shorekeeperDomainStage}阶) {hud.shorekeeperDomainSec.toFixed(0)}s
                </span>
              )}
              {hud.shorekeeperReviveReady && <span className="rounded-lg border border-ink bg-[#e0f2fe] px-2 py-0.5 text-[10px] font-black text-[#0369a1]">💎 星域免死就绪</span>}
              {hud.aegisReady && <span className="rounded-lg border border-ink bg-[#fde047] px-2 py-0.5 text-[10px] font-black">👒 绝对领域盾</span>}
              {hud.mode === 'training' && hud.trainingFlags.maxResonanceS6 && (
                <span className="rounded-lg border border-ink bg-gradient-to-r from-[#fde047] to-[#f472b6] px-2 py-0.5 text-[10px] font-black text-ink">🌟 S6 满链体验中</span>
              )}
              {hud.sonataBuffText && (
                <span className="rounded-lg border border-[#ca8a04] bg-[#fef9c3] px-2 py-0.5 text-[10px] font-black text-ink">
                  {hud.sonataBuffText}
                </span>
              )}
              {hud.activeSonatas.filter((s) => s.twoPc && !(s.fivePc && hud.sonataBuffText)).map((s) => (
                <span key={s.id} className="rounded-lg border border-ink bg-white/95 px-1.5 py-0.5 text-[10px] font-black" style={{ borderColor: s.color }}>
                  {s.name} {s.fivePc ? '5件' : '2件'}
                </span>
              ))}
            </div>
          </div>

          {/* Top-Center: Clock (0.01s exact in Hologram & Finale Rush!), Biome / Tower Floor & Difficulty */}
          <div className="storybook-panel-sm flex shrink-0 flex-col items-center rounded-2xl px-4 py-1.5">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="font-mono text-xl font-black text-ink">
                {hud.mode === 'hologram_rush' || hud.mode === 'finale_rush' ? `${hud.timeSec.toFixed(2)}s` : fmtTime(hud.timeSec)}
              </span>
              <span className="whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-black text-white" style={{ backgroundColor: hud.mode === 'pvpve_race' ? '#e11d48' : hud.mode === 'custom_stage' ? '#0f766e' : hud.mode === 'finale_rush' ? '#dc2626' : hud.mode === 'illusive' ? '#7c3aed' : diffDef.accent }}>
                {hud.mode === 'pvpve_race'
                  ? `⚔ 竞速 ${hud.pvpve?.myWave ?? 1}/${hud.pvpve?.totalWaves ?? 5}波`
                  : hud.mode === 'custom_stage'
                    ? (hud.customStage?.bossPhase ? '🛠 工坊 Boss' : `🛠 工坊 ${hud.customStage?.wave ?? 1}/${hud.customStage?.totalWaves ?? 3}波`)
                    : hud.mode === 'illusive'
                      ? `奇境 ${hud.illusive?.floor ?? 1}/15F`
                      : hud.mode === 'finale_rush'
                        ? `终焉 ${hud.finaleStage + 1}/${hud.finaleTotal}`
                        : hud.mode === 'hologram_rush'
                          ? `全息 ${hud.hologramStars}★`
                          : hud.mode === 'tower'
                            ? `深塔 ${hud.towerFloor}F`
                            : hud.mode === 'training'
                              ? '演练场'
                              : hud.mode === 'tutorial'
                                ? '新手教学'
                                : diffDef.name}
              </span>
            </div>
            <div className="text-[11px] font-black text-phrolova">
              {hud.mode === 'pvpve_race'
                ? '2P 竞速捣乱赛 · 先清5波或击倒对手获胜'
                : hud.mode === 'custom_stage'
                  ? `${hud.customStage?.title ?? '自定义关卡工坊'} · ${hud.customStage?.bossPhase ? '关底Boss决战' : '波次推进中'}`
                  : hud.mode === 'illusive'
                    ? `深坠异想奇境 · 🪙${hud.illusive?.coins ?? 0} · 遗物×${hud.illusive?.relics.length ?? 0}`
                    : hud.mode === 'finale_rush'
                      ? (hud.finaleSupplyActive
                          ? `烤串战术补给站 (${hud.finaleSupplySec.toFixed(0)}s)`
                          : `6 Boss 终焉车轮战${hud.finaleAtkBonusPct > 0 ? ` · 攻击+${hud.finaleAtkBonusPct}%` : ''}`)
                      : hud.mode === 'hologram_rush'
                        ? (hud.hologramInterludeSec > 0 ? `下一位 Boss ${hud.hologramInterludeSec.toFixed(1)}s` : `Boss 连战 ${hud.hologramBossIndex + 1}/${hud.hologramBossTotal || 3}`)
                        : hud.mode === 'tower'
                          ? `累计 ${hud.towerTotalStars}★ · ${hud.towerAffixName}`
                          : hud.mode === 'training'
                            ? '自由练习与弹反特训'
                            : hud.mode === 'tutorial'
                              ? '零死亡安全草坪 · 60秒上手'
                              : `第${hud.biomeStage}幕 · ${hud.biomeName}`}
            </div>
            {/* v3.3 M7 Live Pills: Hologram Ghost Pace Delta / Local Music Beat Sync / Gamepad */}
            {(hud.ghostRace?.active || hud.beatSync?.active || hud.gamepadConnected) && (
              <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                {hud.ghostRace?.active && (
                  <span
                    data-testid="ghost-pace-badge"
                    className={`rounded-full border border-ink px-2 py-0.5 font-mono text-[10px] font-black ${
                      hud.ghostRace.ahead ? 'bg-[#dcfce7] text-[#15803d]' : 'bg-[#fee2e2] text-[#b91c1c]'
                    }`}
                  >
                    👻 {hud.ghostRace.deltaSec <= 0 ? `${hud.ghostRace.deltaSec.toFixed(2)}s 领先` : `+${hud.ghostRace.deltaSec.toFixed(2)}s 落后`}
                    {hud.ghostRace.ghostFinished ? ' (幽灵已完赛)' : ''}
                  </span>
                )}
                {hud.beatSync?.active && (
                  <span
                    data-testid="beat-sync-pill"
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-black transition-colors ${
                      hud.beatSync.inWindow
                        ? 'border-[#eab308] bg-[#fef08a] text-ink ring-2 ring-[#facc15]'
                        : 'border-ink bg-[#e0f2fe] text-[#0369a1]'
                    }`}
                  >
                    🎵 {hud.beatSync.trackName.slice(0, 14)} · {hud.beatSync.bpm}BPM · Perfect×{hud.beatSync.perfectCount}
                  </span>
                )}
                {hud.gamepadConnected && (
                  <span
                    data-testid="gamepad-pill"
                    className="rounded-full border border-ink bg-[#ede9fe] px-2 py-0.5 text-[10px] font-black text-[#5b21b6]"
                  >
                    🎮 手柄已接入
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Top-Right: Style Rank + Radar + Loadout/Pause (Compact touch buttons in Touch mode!) */}
          <div className="flex flex-col items-end gap-1.5">
            <div className="pointer-events-auto flex items-center gap-1.5">
              {hud.coopActive && (
                <div className="storybook-panel-sm flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white px-2.5 py-1 text-[11px] font-black" data-testid="coop-hud-badge">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: getPingColor(hud.coopRttMs ?? 12) }}
                  />
                  <Wifi className="h-3.5 w-3.5 text-ink" />
                  <span>{hud.coopPlayerCount ?? 2}P{hud.coopRoomCode ? ` #${hud.coopRoomCode}` : ''}</span>
                  <span className="rounded bg-[#f1f5f9] px-1 py-0.5 text-[9px] font-black text-ink-soft">
                    {hud.coopTransport === 'relay' ? '☁中继' : '⚡P2P'}
                  </span>
                  <span className="font-mono text-[#0369a1]">{hud.coopRttMs ?? 12}ms</span>
                  {isTouchMode && (hud.coopTeammates ?? (hud.coopTeammate ? [hud.coopTeammate] : [])).map((tm) => (
                    <div key={tm.slot} className="ml-1 flex items-center gap-1 border-l border-ink/20 pl-1.5">
                      <span className={`text-[10px] ${tm.slot === 'P3' ? 'text-[#059669]' : 'text-[#be185d]'}`}>{tm.slot}</span>
                      <div className="h-2 w-8 overflow-hidden rounded-full border border-ink bg-[#fdf2f8]">
                        <div
                          className={`h-full ${tm.slot === 'P3' ? 'bg-[#10b981]' : 'bg-[#ec4899]'}`}
                          style={{ width: `${Math.max(0, Math.min(100, (tm.hp / Math.max(1, tm.maxHp)) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {isTouchMode ? (
                <>
                  {!hud.coopActive && standbyChars.map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onSwitchLeader(cid)}
                      className={`storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-black ${
                        concertoFull ? 'animate-pulse bg-[#facc15] ring-2 ring-[#e11d48]' : 'bg-white'
                      }`}
                    >
                      <img src={getEmoteUrl(cid, hud.squadEmotes?.[cid] ?? 0)} alt="" className="h-6 w-6 object-contain" />
                      <span>{concertoFull ? `变奏${CHAR_HUD_META[cid].name}` : CHAR_HUD_META[cid].name}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setEmoteOpen((o) => !o)}
                    className="storybook-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-cream p-2 text-ink"
                    title="表情"
                  >
                    <Smile className="h-4 w-4 text-phoebe" />
                  </button>
                </>
              ) : (
                <div className="storybook-panel-sm hidden items-center gap-2 rounded-2xl px-2.5 py-1.5 text-xs font-black sm:flex">
                  <span>💥 {hud.kills}</span><span>弹:{hud.parryCount}</span><span>闪:{hud.perfectDodges}</span>
                </div>
              )}
              <button type="button" onClick={onOpenLoadout} className="storybook-btn relative flex min-h-[40px] items-center gap-1 rounded-xl bg-[#fef08a] px-2.5 py-1.5 text-xs font-black text-ink">
                <Backpack className="h-3.5 w-3.5" />C ({hud.echoCostUsed}/{hud.echoCostMax}){!isTouchMode && ` · 🔧${hud.tuners}`}
                {hud.hasTunableGoldEcho && (
                  <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-ink bg-[#ef4444] text-[8px] font-black text-white animate-pulse" title="有可调谐金色声骸">!</span>
                )}
              </button>
              <button type="button" onClick={onOpenGuide} className="storybook-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-[#bbf7d0] p-2 text-[#14532d]" title="键位与连招速查 (H)"><HelpCircle className="h-4 w-4" /></button>
              {!isTouchMode && <button type="button" onClick={onOpenSettings} className="storybook-btn rounded-xl bg-cream p-2 text-ink"><Settings className="h-4 w-4" /></button>}
              <button type="button" onClick={onPause} className="storybook-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-cream p-2 text-ink"><Pause className="h-4 w-4" /></button>
            </div>
            {isTouchMode && emoteOpen && (
              <div className="pointer-events-auto storybook-panel-sm flex flex-col gap-1.5 rounded-2xl p-2">
                <div className="flex gap-1">
                  {ALL_CHARACTER_IDS.map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setEmoteTab(cid)}
                      className={`rounded-lg border border-ink px-2 py-0.5 text-[10px] font-black ${emoteTab === cid ? 'bg-[#fde047] text-ink' : 'bg-white text-ink-soft'}`}
                    >
                      {CHAR_HUD_META[cid].name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {visibleEmotes.map((em) => (
                    <button
                      key={`${em.char}_${em.index}`}
                      type="button"
                      onClick={() => { onTriggerEmote(em.index, em.char); setEmoteOpen(false); }}
                      className="flex min-h-[40px] min-w-[40px] flex-col items-center justify-center rounded-xl border border-ink bg-white p-1"
                    >
                      <img src={getEmoteUrl(em.char, em.index)} alt={em.label} className="h-8 w-8 object-contain" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {hud.tutorialActive ? (
              <div className="pointer-events-auto storybook-panel-sm flex w-64 flex-col gap-1.5 rounded-2xl bg-[#fffcf4]/95 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#14532d]">🎓 实操清单 ({hud.tutorialSteps.filter(Boolean).length}/5)</span>
                  <button type="button" onClick={onSkipTutorial} className="rounded-lg border border-ink bg-[#fecdd3] px-2 py-0.5 text-[10px] font-black text-phrolova hover:bg-[#fda4af]">跳过教学</button>
                </div>
                {TUTORIAL_LABELS.map((label, idx) => {
                  const done = hud.tutorialSteps[idx];
                  return (
                    <div key={idx} className={`flex items-start gap-1.5 rounded-xl px-2 py-1 text-[10px] font-bold ${done ? 'bg-[#dcfce7] text-[#15803d] line-through' : 'bg-white text-ink'}`}>
                      {done ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16a34a]" /> : <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink/40" />}
                      <span>{label}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                  <div className="storybook-panel-sm flex items-center gap-2 rounded-2xl px-2.5 py-1 bg-white/95">
                  <div className="flex h-10 min-w-[40px] items-center justify-center rounded-xl border-2 border-ink text-xl font-black text-white" style={{ backgroundColor: styleTier.color }}>{hud.styleRank}</div>
                  <div className="w-20">
                    <div className="truncate text-[9px] font-black">{hud.styleLabel}</div>
                    <div className="mt-0.5 h-2 overflow-hidden rounded-full border border-ink bg-[#efe3ce]">
                      <div className="h-full" style={{ width: `${Math.round(hud.styleProgress * 100)}%`, backgroundColor: styleTier.color }} />
                    </div>
                  </div>
                </div>

                {/* Collapsible In-Combat Illusive Realm Build Inspector */}
                {hud.mode === 'illusive' && hud.illusive && (
                  <div className="pointer-events-auto flex flex-col items-end gap-1">
                    <button
                      type="button"
                      onClick={() => setBuildDrawerOpen((v) => !v)}
                      className="storybook-btn rounded-xl bg-[#e9d5ff] px-2.5 py-1 text-[10px] font-black text-[#581c87]"
                    >
                      🔮 当前构筑 ({hud.illusive.relics.length}) {buildDrawerOpen ? '▲' : '▼'}
                    </button>
                    {buildDrawerOpen && (
                      <div className="storybook-panel-sm storybook-scroll flex max-h-44 w-56 flex-col gap-1 overflow-y-auto rounded-2xl bg-white/95 p-2 text-[10px]">
                        {hud.illusive.relics.length === 0 ? (
                          <div className="font-bold text-ink-soft">暂无遗物</div>
                        ) : (
                          hud.illusive.relics.map((r) => {
                            const d = ILLUSIVE_RELIC_MAP[r.id];
                            if (!d) return null;
                            return (
                              <div key={r.id} className={`rounded-lg border px-1.5 py-1 ${d.rarity === 'gold' ? 'border-[#ca8a04] bg-[#fef9c3]' : d.rarity === 'curse' ? 'border-[#dc2626] bg-[#fee2e2]' : 'border-[#9333ea] bg-[#f5f3ff]'}`}>
                                <div className="font-black">{d.icon} {d.name}{d.maxLevel > 1 ? ` Lv.${r.level}` : ''}</div>
                                <div className="text-[9px] font-bold text-ink-soft">{d.desc}</div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Tactical Radar Minimap (compact on mobile!) */}
                {!isTouchMode && (
                  <div className="relative h-[92px] w-[92px] overflow-hidden rounded-2xl border-2 border-ink bg-[#201620]/70">
                    <svg viewBox="0 0 100 100" className="h-full w-full">
                      {hud.arenaRingRatio < 0.99 && <circle cx="50" cy="50" r={hud.arenaRingRatio * 50} fill="none" stroke="#ff2a55" strokeWidth="1.5" strokeDasharray="3 2" />}
                      {hud.radarDots.map((d, i) => {
                        const x = d.nx * 100; const y = d.ny * 100;
                        if (d.kind === 'spotlight') return <circle key={i} cx={x} cy={y} r={(d.r ?? 0.08) * 100} fill="rgba(250,204,21,0.22)" />;
                        if (d.kind === 'player') return <circle key={i} cx={x} cy={y} r="3.4" fill="#60a5fa" stroke="#fff" strokeWidth="1" />;
                        if (d.kind === 'teammate') return <circle key={i} cx={x} cy={y} r="3.6" fill="#ec4899" stroke="#fff" strokeWidth="1.1" />;
                        if (d.kind === 'boss') return <circle key={i} cx={x} cy={y} r="4.8" fill="#ff1744" stroke="#fde047" strokeWidth="1" />;
                        if (d.kind === 'red120') return <circle key={i} cx={x} cy={y} r="4.2" fill="#dc2626" stroke="#fff" strokeWidth="0.9" />;
                        if (d.kind === 'shiny') return <circle key={i} cx={x} cy={y} r="3.6" fill="#f472b6" stroke="#fde047" strokeWidth="1" />;
                        if (d.kind === 'echo_drop') return <rect key={i} x={x - 2.2} y={y - 2.2} width="4.4" height="4.4" fill="#fde047" />;
                        if (d.kind === 'chest') return <rect key={i} x={x - 1.8} y={y - 1.8} width="3.6" height="3.6" fill="#fb923c" />;
                        return <circle key={i} cx={x} cy={y} r={d.kind === 'elite' ? '2.4' : '1.3'} fill={d.kind === 'elite' ? '#c084fc' : 'rgba(255,255,255,0.5)'} />;
                      })}
                    </svg>
                    <span className="absolute bottom-0.5 right-1 text-[8px] font-black text-white/75">雷达</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* 2P PvPvE Disruption Race Scoreboard + Clickable [Z]/[X]/[C] Disruption Bar */}
        {hud.mode === 'pvpve_race' && hud.pvpve && (
          <div className="mx-auto -mt-1 flex w-full max-w-xl flex-col gap-1" data-testid="pvpve-hud-bar">
            <div className="storybook-panel-sm grid grid-cols-2 gap-1.5 rounded-2xl bg-[#fffcf4]/95 px-2.5 py-1 text-xs font-black">
              <div className="flex flex-col gap-0.5 rounded-xl border border-[#0284c7]/40 bg-[#e0f2fe] px-2 py-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#0369a1]">🔵 我方 · 第 {hud.pvpve.myWave}/{hud.pvpve.totalWaves} 波</span>
                  <span className="font-mono text-[#0c4a6e]">分 {hud.pvpve.myScore} · 捣乱×{hud.pvpve.myDisruptions}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full border border-ink bg-white">
                  <div className="h-full bg-[#0284c7]" style={{ width: `${Math.max(0, Math.min(100, (hud.pvpve.myHp / Math.max(1, hud.pvpve.myMaxHp)) * 100))}%` }} />
                </div>
              </div>
              <div className="flex flex-col gap-0.5 rounded-xl border border-[#e11d48]/40 bg-[#ffe4e6] px-2 py-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#be123c]">🔴 对手 ({CHAR_HUD_META[hud.pvpve.oppChar].name}) · 第 {hud.pvpve.oppWave}/{hud.pvpve.totalWaves} 波</span>
                  <span className="font-mono text-[#881337]">分 {hud.pvpve.oppScore} · 捣乱×{hud.pvpve.oppDisruptions}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full border border-ink bg-white">
                  <div className="h-full bg-[#e11d48]" style={{ width: `${Math.max(0, Math.min(100, (hud.pvpve.oppHp / Math.max(1, hud.pvpve.oppMaxHp)) * 100))}%` }} />
                </div>
              </div>
            </div>

            {/* Disruption Skills Bar */}
            <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-1" data-testid="pvpve-disrupt-bar">
              <span className="rounded-xl border-2 border-ink bg-[#fef08a] px-2 py-0.5 text-[10px] font-black text-ink">
                ⚡ 捣乱点数：{hud.pvpve.myPoints}
              </span>
              <button
                type="button"
                data-testid="pvpve-disrupt-red"
                disabled={hud.pvpve.myPoints < 50}
                onClick={() => onTriggerPvpveDisrupt?.('red_mob')}
                className="storybook-btn rounded-xl bg-[#fecdd3] px-2 py-0.5 text-[10px] font-black text-[#881337] disabled:opacity-45"
              >
                [Z] 空投120红名 (50点)
              </button>
              <button
                type="button"
                data-testid="pvpve-disrupt-smoke"
                disabled={hud.pvpve.myPoints < 30}
                onClick={() => onTriggerPvpveDisrupt?.('smoke')}
                className="storybook-btn rounded-xl bg-[#fed7aa] px-2 py-0.5 text-[10px] font-black text-[#9a3412] disabled:opacity-45"
              >
                [X] 烤串烟雾弹 (30点)
              </button>
              <button
                type="button"
                data-testid="pvpve-disrupt-chaos"
                disabled={hud.pvpve.myPoints < 40}
                onClick={() => onTriggerPvpveDisrupt?.('chaos')}
                className="storybook-btn rounded-xl bg-[#e9d5ff] px-2 py-0.5 text-[10px] font-black text-[#581c87] disabled:opacity-45"
              >
                [C] 场地词条反转 (40点)
              </button>
            </div>

            {(hud.pvpve.alertText || hud.pvpve.smokeSec > 0 || hud.pvpve.chaosSec > 0) && (
              <div className="mx-auto flex flex-wrap justify-center gap-1.5 animate-pulse" data-testid="pvpve-alert-banner">
                {hud.pvpve.alertText && (
                  <span className="rounded-full border-2 border-ink bg-[#dc2626] px-3 py-0.5 text-[11px] font-black text-white">
                    ⚠ {hud.pvpve.alertText}
                  </span>
                )}
                {hud.pvpve.smokeSec > 0 && (
                  <span className="rounded-full border border-ink bg-[#78350f] px-2.5 py-0.5 text-[10px] font-black text-[#fef3c7]">
                    💨 烤串油烟干扰 {hud.pvpve.smokeSec.toFixed(1)}s
                  </span>
                )}
                {hud.pvpve.chaosSec > 0 && hud.pvpve.chaosKind !== 'none' && (
                  <span className="rounded-full border border-ink bg-[#7c3aed] px-2.5 py-0.5 text-[10px] font-black text-white">
                    🌀 词条反转({hud.pvpve.chaosKind === 'haste' ? '怪群狂暴加速' : hud.pvpve.chaosKind === 'gravity' ? '重力紊乱' : '地火喷发'}) {hud.pvpve.chaosSec.toFixed(1)}s
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Active Boss Bar + White Vibration Strength Bar */}
        {hud.coopTrainingDps && (
          <div className="mx-auto w-full max-w-2xl animate-pop-in">
            <div className={`storybook-panel-sm grid gap-2 rounded-2xl bg-[#fffcf4]/95 px-3 py-1.5 text-center text-xs font-black ${hud.coopTrainingDps.p3Dps3s !== undefined ? 'grid-cols-4' : 'grid-cols-3'}`}>
              <div className="rounded-xl border border-[#0284c7]/40 bg-[#e0f2fe] px-2 py-1">
                <div className="text-[10px] text-[#0369a1]">P1 瞬时 / 总伤</div>
                <div className="font-mono text-sm text-[#0c4a6e]">{hud.coopTrainingDps.p1Dps3s}/s · {hud.coopTrainingDps.p1Total}</div>
              </div>
              <div className="rounded-xl border border-[#db2777]/40 bg-[#fce7f3] px-2 py-1">
                <div className="text-[10px] text-[#be185d]">P2 瞬时 / 总伤</div>
                <div className="font-mono text-sm text-[#831843]">{hud.coopTrainingDps.p2Dps3s}/s · {hud.coopTrainingDps.p2Total}</div>
              </div>
              {hud.coopTrainingDps.p3Dps3s !== undefined && (
                <div className="rounded-xl border border-[#059669]/40 bg-[#d1fae5] px-2 py-1">
                  <div className="text-[10px] text-[#047857]">P3 瞬时 / 总伤</div>
                  <div className="font-mono text-sm text-[#064e3b]">{hud.coopTrainingDps.p3Dps3s}/s · {hud.coopTrainingDps.p3Total ?? 0}</div>
                </div>
              )}
              <div className="rounded-xl border border-[#ca8a04]/50 bg-[#fef08a] px-2 py-1">
                <div className="text-[10px] text-[#92400e]">队伍总 DPS / 累计</div>
                <div className="font-mono text-sm text-[#422006]">{hud.coopTrainingDps.teamDps3s}/s · {hud.coopTrainingDps.teamTotal}</div>
              </div>
            </div>
          </div>
        )}

        {hud.coopOverloadBanner && (
          <div className="pointer-events-auto mx-auto animate-bounce">
            <button
              type="button"
              onClick={onTriggerDualUlt}
              className="storybook-panel flex items-center gap-2 rounded-full bg-gradient-to-r from-[#fde047] via-[#fb7185] to-[#c084fc] px-5 py-2 text-xs font-black text-ink ring-4 ring-white sm:text-sm"
            >
              <span>
                {hud.coopOverloadBanner.isInitiator
                  ? `⚡ 已发起${(hud.coopOverloadBanner.neededCount ?? 2) >= 3 ? `三重合奏 (${hud.coopOverloadBanner.pressedCount ?? 1}/3)` : '双人合体技'}！等待队友 ${hud.coopOverloadBanner.timerSec.toFixed(1)}s 内同按 [G] 触发超载...`
                  : `⚡ 队友 (${hud.coopOverloadBanner.initiatorSlot}) 发起合体技！${hud.coopOverloadBanner.timerSec.toFixed(1)}s 内按 [G] 触发 ×${(hud.coopOverloadBanner.neededCount ?? 2) >= 3 ? '250% 三重' : '200%'}超载！`}
              </span>
            </button>
          </div>
        )}

        {hud.coopDownedMate && (
          <div className="mx-auto animate-pulse">
            <div className="storybook-panel-sm flex items-center gap-2.5 rounded-2xl border-2 border-[#dc2626] bg-[#fee2e2] px-4 py-1.5 text-xs font-black text-[#991b1b]">
              <span>
                ⚠ 队友 {hud.coopDownedMate.slot} 濒死倒地 ({hud.coopDownedMate.timerSec.toFixed(1)}s)！
                {hud.coopDownedMate.canRescueNow ? ' 按住 [F] 救援中！' : ' 快去救援！'}
              </span>
              {hud.coopDownedMate.rescueProgress > 0.01 && (
                <div className="h-2.5 w-24 overflow-hidden rounded-full border border-ink bg-white">
                  <div className="h-full bg-[#22c55e]" style={{ width: `${Math.round(hud.coopDownedMate.rescueProgress * 100)}%` }} />
                </div>
              )}
            </div>
          </div>
        )}

        {hud.coopDownedSelf && (
          <div className="mx-auto animate-pulse">
            <div className="storybook-panel-sm flex items-center gap-2.5 rounded-2xl border-2 border-[#dc2626] bg-[#450a0a]/90 px-4 py-1.5 text-xs font-black text-[#fecaca]">
              <span>💔 你已濒死倒地 ({hud.coopDownedSelf.timerSec.toFixed(1)}s) · 缓慢爬行靠向队友等待长按 [F] 救援！</span>
              {hud.coopDownedSelf.rescueProgress > 0.01 && (
                <span className="rounded bg-[#22c55e] px-2 py-0.5 text-white">救援中 {Math.round(hud.coopDownedSelf.rescueProgress * 100)}%</span>
              )}
            </div>
          </div>
        )}

        {hud.activeBoss && (
          <div className="mx-auto w-full max-w-xl animate-pop-in">
            <div className="storybook-panel-sm rounded-2xl px-3 py-2">
              <div className="mb-1 flex justify-between text-xs font-black">
                <span className="flex items-center gap-1.5 text-phrolova">
                  <span>{hud.activeBoss.name}{hud.activeBoss.phase === 2 && ' · 二阶段'}</span>
                  {hud.activeBoss.statusBadge && (
                    <span className="rounded-full border border-ink bg-[#fef08a] px-2 py-0.5 text-[10px] text-ink">{hud.activeBoss.statusBadge}</span>
                  )}
                </span>
                <span>{hud.activeBoss.hp} / {hud.activeBoss.maxHp}{hud.activeBoss.staggered ? ' · 破韧瘫痪!' : ''}</span>
              </div>
              <div className="h-3.5 overflow-hidden rounded-full border-2 border-ink bg-[#2d1c1e]">
                <div className="h-full bg-gradient-to-r from-[#f43f5e] to-[#f97316]" style={{ width: `${(hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100}%` }} />
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full border border-ink bg-[#1e1b24]">
                <div className="h-full bg-[#f8fafc] transition-all duration-100" style={{ width: `${(hud.activeBoss.vibration / Math.max(1, hud.activeBoss.maxVibration)) * 100}%` }} />
              </div>
            </div>
          </div>
        )}

        {/* Concerto Switch Splash (displays player's worn full-body skin!) */}
        {hud.concertoSplash && (
          <div className="mx-auto animate-pop-in">
            <div className="storybook-panel flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#fef08a] to-[#fda4af] px-5 py-2">
              <img
                src={getSkinUrl(
                  hud.squadSkins?.[hud.concertoSplash.enteringChar] ?? CHAR_HUD_META[hud.concertoSplash.enteringChar].defaultSkin
                )}
                alt=""
                className="h-16 w-12 object-contain"
              />
              <div>
                <div className="text-sm font-black text-phrolova">{hud.concertoSplash.title}</div>
                <div className="text-xs font-bold text-ink">{hud.concertoSplash.line}</div>
              </div>
            </div>
          </div>
        )}

        {/* Echo Absorb Toast */}
        {hud.echoToast && (
          <div className="mx-auto animate-pop-in">
            <div className="storybook-panel-sm flex items-center gap-3 rounded-2xl bg-[#fef9c3] px-4 py-1.5">
              <img src={getEchoUrl(hud.echoToast.echo.id)} alt="" className="h-11 w-11 object-contain" />
              <div>
                <div className="text-xs font-black text-ink">已吸收：{hud.echoToast.name} ({hud.echoToast.echo.cost}C)</div>
                <div className="text-[11px] font-bold text-phrolova">{hud.echoToast.statLabel} · {hud.echoToast.sonataName}</div>
              </div>
            </div>
          </div>
        )}

        {hud.mode === 'finale_rush' && hud.finaleSupplyActive && (
          <div className="pointer-events-auto mx-auto w-full max-w-2xl animate-pop-in">
            <div className="storybook-panel flex flex-col items-center gap-2 rounded-3xl bg-gradient-to-b from-[#fffbeb] via-[#fed7aa] to-[#fecdd3] p-4 text-center">
              <div className="flex w-full flex-wrap items-center justify-between gap-1 px-1 text-sm font-black text-ink">
                <span>🍢 烤串战术补给站（已通关 {hud.finaleStage + 1}/6 · 各自三选一！）</span>
                <div className="flex items-center gap-1.5">
                  {hud.coopActive && hud.finaleCoopPicked && (
                    <>
                      <span className={`rounded-full border border-ink px-2 py-0.5 text-[10px] ${hud.finaleCoopPicked.p1 ? 'bg-[#4ade80] text-[#14532d]' : 'bg-white'}`}>
                        P1 {hud.finaleCoopPicked.p1 ? '✓已选' : '选择中'}
                      </span>
                      <span className={`rounded-full border border-ink px-2 py-0.5 text-[10px] ${hud.finaleCoopPicked.p2 ? 'bg-[#4ade80] text-[#14532d]' : 'bg-white'}`}>
                        P2 {hud.finaleCoopPicked.p2 ? '✓已选' : '选择中'}
                      </span>
                      {hud.coopPlayerCount === 3 && (
                        <span className={`rounded-full border border-ink px-2 py-0.5 text-[10px] ${hud.finaleCoopPicked.p3 ? 'bg-[#4ade80] text-[#14532d]' : 'bg-white'}`}>
                          P3 {hud.finaleCoopPicked.p3 ? '✓已选' : '选择中'}
                        </span>
                      )}
                    </>
                  )}
                  <span className="rounded-full border border-ink bg-[#dc2626] px-2.5 py-0.5 text-xs text-white">
                    {Math.ceil(hud.finaleSupplySec)}s 后自动开战
                  </span>
                </div>
              </div>
              {(() => {
                const slot = hud.coopLocalSlot ?? (hud.coopRole === 'client' ? 'p2' : 'p1');
                const myDone = hud.coopActive && hud.finaleCoopPicked
                  ? (slot === 'p3' ? Boolean(hud.finaleCoopPicked.p3) : slot === 'p2' ? hud.finaleCoopPicked.p2 : hud.finaleCoopPicked.p1)
                  : false;
                return (
                  <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={myDone}
                      onClick={() => onChooseFinaleSupply('heal50')}
                      className="storybook-btn rounded-2xl bg-[#dcfce7] px-3 py-3 text-xs font-black text-[#14532d] disabled:opacity-50"
                    >
                      <div className="text-base">🍢</div>
                      <div>回复全队 50% 生命</div>
                      <div className="text-[10px] font-bold opacity-80">高危续航保命首选</div>
                    </button>
                    <button
                      type="button"
                      disabled={myDone}
                      onClick={() => onChooseFinaleSupply('atk20')}
                      className="storybook-btn rounded-2xl bg-[#ffedd5] px-3 py-3 text-xs font-black text-[#9a3412] disabled:opacity-50"
                    >
                      <div className="text-base">🔥</div>
                      <div>攻击力永久 +20%</div>
                      <div className="text-[10px] font-bold opacity-80">可叠加冲刺极限速通</div>
                    </button>
                    <button
                      type="button"
                      disabled={myDone}
                      onClick={() => onChooseFinaleSupply('reset_ult')}
                      className="storybook-btn rounded-2xl bg-[#e0f2fe] px-3 py-3 text-xs font-black text-[#075985] disabled:opacity-50"
                    >
                      <div className="text-base">⚡</div>
                      <div>清空冷却 + 满大招合体</div>
                      <div className="text-[10px] font-bold opacity-80">开场秒放R与G核爆</div>
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {hud.mode === 'tower' && hud.towerChoosingDoor && (
          <div className="pointer-events-auto mx-auto w-full max-w-xl animate-pop-in">
            <div className="storybook-panel flex flex-col items-center gap-2 rounded-3xl bg-gradient-to-b from-[#f3e8ff] to-[#fde68a] p-4 text-center">
              <div className="flex w-full items-center justify-between px-1 text-sm font-black text-ink sm:text-base">
                <span>🗼 第 {hud.towerFloor} 层清空！{hud.coopTowerVote ? '双人投票选门：' : '选择下一层奖励门：'}</span>
                {hud.coopTowerVote && (
                  <span className="rounded-full border border-ink bg-[#dc2626] px-2.5 py-0.5 text-xs text-white">
                    {Math.ceil(hud.coopTowerVote.timerSec)}s · 平局以房主为准
                  </span>
                )}
              </div>
              <div className="grid w-full grid-cols-3 gap-2">
                {(
                  [
                    { id: 'tune' as const, title: '🔧 调谐融合门', desc: '+2调谐器 & 金声骸', bg: 'bg-[#fef08a]' },
                    { id: 'metamorph' as const, title: '★ 金色蜕变门', desc: '全金心象三选一', bg: 'bg-[#e9d5ff]' },
                    { id: 'skewer' as const, title: '🍢 烤串补给门', desc: '回55%HP & 遗物', bg: 'bg-[#fed7aa]' },
                  ]
                ).map((door) => {
                  const p1Here = hud.coopTowerVote?.p1 === door.id;
                  const p2Here = hud.coopTowerVote?.p2 === door.id;
                  const p3Here = hud.coopTowerVote?.p3 === door.id;
                  return (
                    <button
                      key={door.id}
                      type="button"
                      onClick={() => onChooseTowerDoor(door.id)}
                      className={`storybook-btn relative rounded-2xl ${door.bg} px-2 py-2.5 text-xs font-black ${(p1Here || p2Here || p3Here) ? 'ring-2 ring-ink' : ''}`}
                    >
                      {door.title}
                      <div className="text-[10px] font-bold text-ink-soft">{door.desc}</div>
                      {(p1Here || p2Here || p3Here) && hud.coopTowerVote && (
                        <div className="mt-1.5 flex items-center justify-center gap-1">
                          {p1Here && (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-ink bg-[#38bdf8] px-1.5 py-0.5 text-[9px] text-white">
                              <img src={getEmoteUrl(hud.coopTowerVote.p1Char, 0)} alt="" className="h-3.5 w-3.5 object-contain" />P1
                            </span>
                          )}
                          {p2Here && (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-ink bg-[#ec4899] px-1.5 py-0.5 text-[9px] text-white">
                              <img src={getEmoteUrl(hud.coopTowerVote.p2Char, 0)} alt="" className="h-3.5 w-3.5 object-contain" />P2
                            </span>
                          )}
                          {p3Here && hud.coopTowerVote.p3Char && (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-ink bg-[#10b981] px-1.5 py-0.5 text-[9px] text-white">
                              <img src={getEmoteUrl(hud.coopTowerVote.p3Char, 0)} alt="" className="h-3.5 w-3.5 object-contain" />P3
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {hud.intermissionActive && (
          <div className="pointer-events-auto mx-auto w-full max-w-2xl animate-pop-in">
            <div className="storybook-panel flex flex-col items-center gap-2 rounded-3xl bg-gradient-to-b from-[#fffbeb] to-[#fed7aa] p-3.5 text-center">
              <div className="flex w-full flex-wrap items-center justify-between gap-1 px-1 text-sm font-black text-ink">
                <span>🍢 拉古那移动烤串休整站（安全幕间）</span>
                <div className="flex items-center gap-1.5">
                  {hud.coopActive && hud.coopIntermissionReady && (
                    <>
                      <span className={`rounded-full border border-ink px-2 py-0.5 text-[10px] ${hud.coopIntermissionReady.p1 ? 'bg-[#4ade80] text-[#14532d]' : 'bg-white'}`}>
                        P1 {hud.coopIntermissionReady.p1 ? '✓已准备' : '整备中'}
                      </span>
                      <span className={`rounded-full border border-ink px-2 py-0.5 text-[10px] ${hud.coopIntermissionReady.p2 ? 'bg-[#4ade80] text-[#14532d]' : 'bg-white'}`}>
                        P2 {hud.coopIntermissionReady.p2 ? '✓已准备' : '整备中'}
                      </span>
                      {hud.coopPlayerCount === 3 && (
                        <span className={`rounded-full border border-ink px-2 py-0.5 text-[10px] ${hud.coopIntermissionReady.p3 ? 'bg-[#4ade80] text-[#14532d]' : 'bg-white'}`}>
                          P3 {hud.coopIntermissionReady.p3 ? '✓已准备' : '整备中'}
                        </span>
                      )}
                    </>
                  )}
                  <span className="rounded-full bg-[#dc2626] px-2.5 py-0.5 text-xs text-white">🎫 {hud.tickets} · 🔧 {hud.tuners} · {Math.ceil(hud.intermissionSec)}s</span>
                </div>
              </div>
              <div className="grid w-full grid-cols-2 gap-1.5 sm:grid-cols-4">
                <button type="button" disabled={hud.tickets < 25} onClick={onBuyRestSkewer} className="storybook-btn rounded-xl bg-white py-1.5 text-[11px] font-black disabled:opacity-45">回血烤串 (+55%HP) · 25🎫</button>
                <button type="button" disabled={hud.tickets < 35} onClick={onBuyRestTuners} className="storybook-btn rounded-xl bg-[#fef08a] py-1.5 text-[11px] font-black disabled:opacity-45">调谐器 ×2 · 35🎫</button>
                <button type="button" disabled={hud.tickets < 50 || Boolean(hud.coopActive)} onClick={onBuyRestRelic} className="storybook-btn rounded-xl bg-[#e0f2fe] py-1.5 text-[11px] font-black disabled:opacity-45">奇境遗物三选一 · 50🎫</button>
                <button type="button" disabled={hud.tickets < 70 || Boolean(hud.coopActive)} onClick={onBuyRestMetamorph} className="storybook-btn rounded-xl bg-[#fde68a] py-1.5 text-[11px] font-black disabled:opacity-45">★ 金色蜕变强化 · 70🎫</button>
              </div>
              <div className="flex w-full justify-center gap-2">
                <button type="button" onClick={onOpenLoadout} className="storybook-btn rounded-xl bg-[#f3e8ff] px-4 py-1.5 text-xs font-black">打开 C 调谐 / 5合1融合</button>
                {hud.coopActive && hud.coopIntermissionReady && onToggleCoopRestReady ? (
                  (() => {
                    const slot = hud.coopLocalSlot ?? (hud.coopRole === 'client' ? 'p2' : 'p1');
                    const myReady = slot === 'p3' ? Boolean(hud.coopIntermissionReady.p3) : slot === 'p2' ? hud.coopIntermissionReady.p2 : hud.coopIntermissionReady.p1;
                    return (
                      <button
                        type="button"
                        onClick={onToggleCoopRestReady}
                        className={`storybook-btn rounded-xl px-5 py-1.5 text-xs font-black ${myReady ? 'bg-[#4ade80] text-[#14532d]' : 'bg-gradient-to-r from-[#f97316] to-[#e11d48] text-white'}`}
                      >
                        {myReady ? '✓ 已准备出发（等待队友）' : `准备出发 · 前往第 ${hud.intermissionNextStage} 幕`}
                      </button>
                    );
                  })()
                ) : (
                  <button type="button" onClick={onSkipIntermission} className="storybook-btn rounded-xl bg-gradient-to-r from-[#f97316] to-[#e11d48] px-5 py-1.5 text-xs font-black text-white">立即前往第 {hud.intermissionNextStage} 幕 (Space)</button>
                )}
              </div>
            </div>
          </div>
        )}

        {hud.biomeBanner && (
          <div className="mx-auto animate-pop-in">
            <div className="storybook-panel rounded-2xl bg-gradient-to-r from-[#fef08a] to-[#fda4af] px-6 py-2 text-center font-black">
              <div className="text-xs text-ink-soft">{hud.biomeBanner.subtitle}</div>
              <div className="text-lg text-ink">✨ {hud.biomeBanner.name}</div>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM DOCK — Touch mode keeps ONLY sleek centered energy/circuit strip; PC keeps full keycap bar! */}
      <div className={`flex items-end ${isTouchMode ? 'justify-center pb-0.5' : 'justify-between gap-2'}`}>
        {/* Bottom-Left: Leader/Partner Concerto Swap Cards (or P1/P2 Teammate Live Cards in 2P Co-op!) */}
        {!isTouchMode && (
          <div className="pointer-events-auto flex items-end gap-2">
            {hud.coopActive && (hud.coopTeammates?.length || hud.coopTeammate) ? (
              <>
                <div className="storybook-panel-sm relative flex h-[78px] w-[78px] flex-col items-center justify-center rounded-2xl bg-white p-1 ring-2 ring-[#38bdf8]">
                  <img
                    src={getSkinUrl(hud.squadSkins?.[hud.leader] ?? CHAR_HUD_META[hud.leader].defaultSkin)}
                    alt=""
                    className="h-14 w-14 object-contain"
                  />
                  <span className="absolute bottom-0.5 left-1 rounded bg-[#0284c7] px-1 text-[9px] font-black text-white">
                    {(hud.coopLocalSlot ?? (hud.coopRole === 'client' ? 'p2' : 'p1')).toUpperCase()} 我
                  </span>
                </div>
                {(hud.coopTeammates && hud.coopTeammates.length > 0 ? hud.coopTeammates : hud.coopTeammate ? [hud.coopTeammate] : []).map((tm) => (
                  <div
                    key={tm.slot}
                    className={`storybook-panel-sm relative flex h-[78px] w-[96px] flex-col items-center justify-between rounded-2xl bg-cream p-1.5 ${
                      (tm.downedSec ?? 0) > 0 ? 'animate-pulse ring-2 ring-[#dc2626]' : ''
                    }`}
                  >
                    <img src={getSkinUrl(tm.skinId)} alt="" className="h-11 w-11 object-contain" />
                    <div className="w-full">
                      <div className="flex justify-between text-[8px] font-black">
                        <span className={tm.slot === 'P3' ? 'text-[#059669]' : tm.slot === 'P1' ? 'text-[#0284c7]' : 'text-[#be185d]'}>
                          {tm.slot} {CHAR_HUD_META[tm.char].name}
                        </span>
                        <span>{(tm.downedSec ?? 0) > 0 ? `倒地${tm.downedSec!.toFixed(0)}s` : `${tm.hp}/${tm.maxHp}`}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full border border-ink bg-white">
                        <div
                          className={`h-full ${tm.slot === 'P3' ? 'bg-[#10b981]' : tm.slot === 'P1' ? 'bg-[#0284c7]' : 'bg-[#ec4899]'}`}
                          style={{ width: `${Math.max(0, Math.min(100, (tm.hp / Math.max(1, tm.maxHp)) * 100))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <>
                {squadRoster.map((cid, idx) => {
                  const isLead = hud.leader === cid;
                  const em: EmoteIndex = hud.squadEmotes?.[cid] ?? (cid === 'phoebe' ? hud.phoebeEmote : cid === 'phrolova' ? hud.phrolovaEmote : 0);
                  const banter = hud.activeBanter?.character === cid
                    ? hud.activeBanter
                    : cid === 'phoebe'
                      ? hud.phoebeBanter
                      : cid === 'phrolova'
                        ? hud.phrolovaBanter
                        : null;
                  const meta = CHAR_HUD_META[cid];
                  return (
                    <div key={cid} className="relative">
                      {banter && (
                        <div className="storybook-panel-sm absolute -top-14 left-0 z-20 w-44 animate-pop-in rounded-xl bg-white px-2.5 py-1 text-[10px] font-black text-ink">{banter.text}</div>
                      )}
                      <button
                        type="button"
                        onClick={() => onSwitchLeader(cid)}
                        className={`storybook-panel-sm relative flex h-[74px] w-[70px] flex-col items-center justify-center rounded-2xl p-1 transition-transform ${isLead ? 'scale-105 ring-2 ring-[#fde047] bg-white' : concertoFull ? 'animate-pulse ring-4 ring-[#facc15] bg-[#fef9c3]' : 'opacity-85 bg-cream'}`}
                      >
                        <img key={`${cid}-${em}`} src={getEmoteUrl(cid, em)} alt={meta.name} className="h-13 w-13 object-contain" />
                        <span className={`absolute bottom-0.5 left-0.5 rounded px-1 text-[8px] font-black text-white ${meta.badgeBg}`}>
                          [{idx + 1}] {meta.name}
                        </span>
                      </button>
                    </div>
                  );
                })}
                <div className="storybook-panel-sm hidden flex-col items-center rounded-2xl px-2 py-1.5 sm:flex">
                  <div className="text-[9px] font-black text-phrolova">协奏环</div>
                  <div className="text-sm font-black">{hud.concerto}%</div>
                  <div className="text-[9px] font-bold text-ink-soft">{concertoFull ? '按Tab变奏!' : '充能中'}</div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Bottom-Center: Resonance Circuit + WuWa Skill Bar */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="h-6">
            {hud.lastJudgment && (
              <div key={hud.lastJudgment.id} className="animate-pop-in text-base font-black text-outline-ink" style={{ color: hud.lastJudgment.color }}>
                {hud.lastJudgment.text}
              </div>
            )}
          </div>

          {!isTouchMode && hud.nearbyEchoDropName && (
            <button type="button" onClick={onTriggerAbsorb} className="pointer-events-auto storybook-btn animate-bounce rounded-full bg-[#fef08a] px-4 py-1 text-xs font-black text-ink">
              按 [F] 吸收 {hud.nearbyEchoDropName}
            </button>
          )}

          {/* Minimal Contextual Next-Step Combo Micro-Hint (PC only or compact) */}
          {!isTouchMode && hud.showComboHints && hud.comboHintText && (
            <div className="rounded-full border border-ink/80 bg-[#1f1620]/85 px-3.5 py-0.5 text-[11px] font-black text-[#fef08a] animate-pulse">
              💡 {hud.comboHintText}
            </div>
          )}

          {/* Active Character Exclusive Circuit Gauge (kept compactly centered on Mobile!) */}
          <div className={`storybook-panel-sm flex items-center gap-2 rounded-2xl ${isTouchMode ? 'px-2.5 py-1' : 'px-3.5 py-1.5'}`}>
            {isPhoebe ? (
              <>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-black text-white ${hud.phoebeStance === 'confession' ? 'bg-[#0284c7]' : 'bg-[#d97706]'}`}>
                  {hud.phoebeStance === 'confession' ? '告解(蓝)' : '赦罪(金)'}
                </span>
                <div className="flex items-center gap-1 text-[10px] font-black">
                  祈愿<div className="h-2 w-12 overflow-hidden rounded-full border border-ink bg-[#efe3ce]"><div className="h-full bg-[#60a5fa]" style={{ width: `${hud.phoebePrayer}%` }} /></div>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-black">
                  福音
                  {[0, 1, 2, 3].map((seg) => (
                    <div key={seg} className={`h-2.5 w-3.5 rounded border border-ink ${hud.phoebeFervor >= (seg + 1) * 30 ? 'bg-[#facc15]' : 'bg-white'}`} />
                  ))}
                </div>
              </>
            ) : isPhrolova ? (
              <>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-black text-white ${hud.phrolovaMaestroActive ? 'bg-[#e11d48]' : hud.phrolovaTuned ? 'bg-[#9333ea]' : 'bg-[#64748b]'}`}>
                  {hud.phrolovaMaestroActive ? `赫卡忒 ${hud.phrolovaMaestroRemaining.toFixed(0)}s` : hud.phrolovaTuned ? '定音就绪!' : hud.phrolovaReincarnation ? '重世!' : '奏鸣中'}
                </span>
                <div className="flex items-center gap-1">
                  {[0, 1, 2, 3, 4, 5].map((i) => {
                    const n = hud.phrolovaNotes[i];
                    return (
                      <div key={i} className={`flex h-4 w-4 items-center justify-center rounded-full border border-ink text-[9px] font-black ${n === 'string' ? 'bg-[#fb7185] text-white' : n === 'vocal' ? 'bg-[#c084fc] text-white' : 'bg-[#efe3ce]'}`}>
                        {n ? '♪' : ''}
                      </div>
                    );
                  })}
                </div>
                <span className="text-[10px] font-black text-phrolova">余响×{hud.phrolovaAftersound}</span>
              </>
            ) : isZani ? (
              <>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-black text-white ${hud.zaniBerserkSec > 0 ? 'bg-[#dc2626] animate-pulse' : hud.zaniGuardActive ? 'bg-[#ea580c]' : 'bg-[#b45309]'}`}>
                  {hud.zaniBerserkSec > 0 ? `🔥 烈焰大剑 ${hud.zaniBerserkSec.toFixed(1)}s` : hud.zaniGuardActive ? '🛡️ 盾反架势' : '重盾待命'}
                </span>
                <div className="flex items-center gap-1 text-[10px] font-black">
                  烈焰值
                  <div className="h-2.5 w-20 overflow-hidden rounded-full border border-ink bg-[#fef3c7]">
                    <div className="h-full bg-gradient-to-r from-[#facc15] via-[#f97316] to-[#dc2626]" style={{ width: `${Math.min(100, hud.zaniBlaze)}%` }} />
                  </div>
                  <span className="font-mono text-[#c2410c]">{Math.round(hud.zaniBlaze)}</span>
                </div>
              </>
            ) : (
              <>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-black text-white ${hud.shorekeeperDomainStage >= 3 ? 'bg-[#0284c7] animate-pulse' : hud.shorekeeperDomainStage > 0 ? 'bg-[#38bdf8]' : 'bg-[#64748b]'}`}>
                  {hud.shorekeeperDomainSec > 0 ? `${domainStageName} ${hud.shorekeeperDomainSec.toFixed(0)}s` : '星域待展开'}
                </span>
                <div className="flex items-center gap-1 text-[10px] font-black">
                  星阶
                  {[1, 2, 3].map((st) => (
                    <span
                      key={st}
                      className={`flex h-4 w-4 items-center justify-center rounded-full border border-ink text-[9px] font-black ${
                        hud.shorekeeperDomainStage >= st ? 'bg-[#38bdf8] text-white' : 'bg-[#e0f2fe] text-ink/40'
                      }`}
                    >
                      {st}
                    </span>
                  ))}
                </div>
                <span className={`text-[10px] font-black ${hud.shorekeeperReviveReady ? 'text-[#0284c7]' : 'text-ink-soft'}`}>
                  {hud.shorekeeperReviveReady ? '💎免死就绪' : '🦋长按Shift化蝶'}
                </span>
              </>
            )}
            {isTouchMode && (
              <div className="flex items-center gap-1 border-l border-ink/20 pl-2 text-[9px] font-black text-[#7c3aed]">
                合体
                <div className="h-2 w-10 overflow-hidden rounded-full border border-ink bg-[#ede9fe]">
                  <div className="h-full bg-gradient-to-r from-[#facc15] to-[#e11d48]" style={{ width: `${hud.dualUltCharge}%` }} />
                </div>
              </div>
            )}
          </div>

          {/* Tactile Physical Keycap Skill Bar (PC KBM mode ONLY — hidden in Touch mode!) */}
          {!isTouchMode && (
            <div className="pointer-events-auto flex items-end gap-1.5">
            {/* LMB */}
            <div className={`storybook-panel-sm relative flex h-[52px] min-w-[64px] flex-col items-center justify-center rounded-xl px-1.5 transition ${(isPhrolova && notesFull) || (isZani && hud.zaniBerserkSec > 0) ? 'animate-pulse bg-[#fda4af] ring-2 ring-[#e11d48]' : (isPhoebe && prayerFull) ? 'animate-pulse bg-[#fef08a] ring-2 ring-[#d97706]' : 'bg-white'}`}>
              <kbd className="rounded border-b-2 border-ink bg-cream px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">左键</kbd>
              <span className="mt-1 whitespace-nowrap text-[9px] font-black text-ink">{lmbLabel}</span>
            </div>

            {/* E Skill */}
            <button type="button" onClick={onTriggerSkill} className={`storybook-btn relative flex h-[52px] min-w-[60px] flex-col items-center justify-center overflow-hidden rounded-xl px-1.5 ${(isPhrolova && hud.requiemReady) ? 'animate-pulse bg-[#ff2a55] text-white ring-2 ring-[#fde047]' : (isPhoebe && prayerFull) ? 'animate-pulse bg-[#bae6fd] ring-2 ring-[#0284c7]' : isZani ? 'bg-[#fed7aa]' : isShorekeeper ? 'bg-[#bae6fd]' : 'bg-[#dbeafe]'}`}>
              <kbd className="rounded border-b-2 border-ink bg-white px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">E</kbd>
              <span className={`mt-1 whitespace-nowrap text-[9px] font-black ${isPhrolova && hud.requiemReady ? 'text-white' : 'text-ink'}`}>{eLabel}</span>
              {eCd > 0.05 && <div className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-xs font-black text-white">{eCd.toFixed(1)}</div>}
            </button>

            {/* RMB Tactical Skill */}
            <button type="button" onClick={onTriggerTactical} className={`storybook-btn relative flex h-[52px] min-w-[64px] flex-col items-center justify-center overflow-hidden rounded-xl px-1 ${(isPhoebe && hud.phoebeShieldActive) || (isZani && hud.zaniGuardActive) ? 'animate-pulse bg-[#fde047] ring-2 ring-[#d97706]' : isPhoebe ? 'bg-[#fef9c3]' : isZani ? 'bg-[#ffedd5]' : isShorekeeper ? 'bg-[#e0f2fe]' : 'bg-[#fecdd3]'}`}>
              <kbd className="rounded border-b-2 border-ink bg-white px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">右键</kbd>
              <span className="mt-1 whitespace-nowrap text-[9px] font-black text-ink">{rmbLabel}</span>
              {rmbCd > 0.05 && <div className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-xs font-black text-white">{rmbCd.toFixed(1)}</div>}
            </button>

            {/* R Liberation */}
            <button type="button" onClick={onTriggerLib} className={`storybook-btn relative flex h-[52px] min-w-[60px] flex-col items-center justify-center overflow-hidden rounded-xl px-1.5 ${(isPhrolova && hud.phrolovaTuned && !hud.phrolovaMaestroActive) || (isZani && hud.zaniBlaze >= 60 && hud.zaniBerserkSec <= 0) ? 'animate-pulse bg-[#fb7185] ring-2 ring-[#fde047]' : isShorekeeper ? 'bg-[#e0f2fe]' : 'bg-[#ffe4e6]'}`}>
              <kbd className="rounded border-b-2 border-ink bg-white px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">R</kbd>
              <span className={`mt-1 whitespace-nowrap text-[9px] font-black ${isShorekeeper ? 'text-[#0369a1]' : 'text-phrolova'}`}>{rLabel}</span>
              {rCd > 0.05 && <div className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-xs font-black text-white">{rCd.toFixed(0)}</div>}
            </button>

            {/* G Dual Resonance Ultimate */}
            <button
              type="button"
              onClick={onTriggerDualUlt}
              className={`storybook-btn relative flex h-[52px] min-w-[68px] flex-col items-center justify-center overflow-hidden rounded-xl px-1 ${
                dualReady || Boolean(hud.coopOverloadBanner && !hud.coopOverloadBanner.isInitiator)
                  ? 'animate-pulse bg-gradient-to-r from-[#fde047] to-[#fb7185] ring-2 ring-white'
                  : 'bg-[#ede9fe]'
              }`}
            >
              <kbd className="rounded border-b-2 border-ink bg-white px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">G</kbd>
              <span className="mt-1 whitespace-nowrap text-[9px] font-black text-ink">
                {hud.coopOverloadBanner && !hud.coopOverloadBanner.isInitiator
                  ? '按G超载!'
                  : dualReady
                    ? '合体核爆!'
                    : hud.coopActive
                      ? (hud.coopPlayerCount === 3
                          ? `${hud.coopDualChargeP1 ?? 0}/${hud.coopDualChargeP2 ?? 0}/${hud.coopDualChargeP3 ?? 0}%`
                          : `P1:${hud.coopDualChargeP1 ?? 0}% P2:${hud.coopDualChargeP2 ?? 0}%`)
                      : `合体 ${hud.dualUltCharge}%`}
              </span>
            </button>

            {/* Q Main Echo */}
            <button type="button" onClick={onTriggerEcho} className={`storybook-btn relative flex h-[52px] min-w-[60px] flex-col items-center justify-center overflow-hidden rounded-xl px-1 ${hud.phrolovaMaestroActive ? 'animate-pulse bg-[#e9d5ff] ring-2 ring-[#ff2a55]' : 'bg-[#f3e8ff]'}`}>
              {mainEcho && <img src={getEchoUrl(mainEcho.id)} alt="" className="pointer-events-none absolute -top-0.5 h-8 w-8 object-contain opacity-30" />}
              <kbd className="relative rounded border-b-2 border-ink bg-white px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">Q</kbd>
              <span className="relative mt-1 whitespace-nowrap text-[9px] font-black text-ink">{qLabel}</span>
              {hud.echoSkillCd > 0.05 && <div className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-xs font-black text-white">{hud.echoSkillCd.toFixed(0)}</div>}
            </button>

            {/* Shift Dodge / Glide */}
            <div className="storybook-panel-sm relative flex h-[52px] min-w-[68px] flex-col items-center justify-center overflow-hidden rounded-xl bg-[#f0fdf4] px-1">
              <kbd className="rounded border-b-2 border-ink bg-white px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">Shift</kbd>
              <span className="mt-1 whitespace-nowrap text-[9px] font-black text-[#166534]">{shiftLabel}</span>
              {hud.dodgeCooldownSec > 0.05 && <div className="absolute inset-0 flex items-center justify-center bg-black/45 font-mono text-[11px] font-black text-white">{hud.dodgeCooldownSec.toFixed(1)}</div>}
            </div>

            {/* T Grapple */}
            <button type="button" onClick={onTriggerGrapple} className={`storybook-btn relative flex h-[52px] min-w-[56px] flex-col items-center justify-center overflow-hidden rounded-xl px-1 ${hud.grappleLockedBoss ? 'animate-pulse bg-[#fde047] ring-2 ring-[#dc2626]' : hud.grappleReady ? 'bg-[#cffafe]' : 'bg-cream opacity-75'}`}>
              <kbd className="rounded border-b-2 border-ink bg-white px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">T</kbd>
              <span className="mt-1 whitespace-nowrap text-[9px] font-black text-ink">{hud.grappleLockedBoss ? '下落猛击!' : '钩锁'}</span>
              {hud.grappleCooldownSec > 0.05 && <div className="absolute inset-0 flex items-center justify-center bg-black/45 font-mono text-[11px] font-black text-white">{hud.grappleCooldownSec.toFixed(1)}</div>}
            </button>

            {/* Space Parry */}
            <button type="button" onClick={onTriggerParry} className="storybook-btn flex h-[52px] min-w-[60px] flex-col items-center justify-center rounded-xl bg-[#fde047] px-1">
              <kbd className="rounded border-b-2 border-ink bg-white px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">Space</kbd>
              <span className="mt-1 whitespace-nowrap text-[9px] font-black text-ink">逆势回击</span>
            </button>

            {/* Tab Concerto Swap (Single-player only) */}
            {!hud.coopActive && (
              <button type="button" onClick={() => onSwitchLeader(nextTabChar)} className={`storybook-btn flex h-[52px] min-w-[56px] flex-col items-center justify-center rounded-xl px-1 ${concertoFull ? 'animate-pulse bg-[#facc15] ring-2 ring-[#e11d48]' : 'bg-[#fef3c7]'}`}>
                <kbd className="rounded border-b-2 border-ink bg-white px-1.5 py-0.5 font-mono text-[9px] font-black leading-none text-ink">Tab</kbd>
                <span className="mt-1 whitespace-nowrap text-[9px] font-black text-ink">{concertoFull ? '变奏切人!' : `切${CHAR_HUD_META[nextTabChar].name}`}</span>
              </button>
            )}
          </div>
          )}
        </div>

        {/* Bottom-Right: Helper Strip (F / C / H clickable) + 20-Emote Wheel (PC KBM mode ONLY!) */}
        {!isTouchMode && (
          <div className="pointer-events-auto relative flex flex-col items-end gap-1">
            {emoteOpen && (
              <div className="storybook-panel-sm mb-1 flex flex-col gap-1.5 rounded-2xl p-2">
                <div className="flex gap-1">
                  {ALL_CHARACTER_IDS.map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setEmoteTab(cid)}
                      className={`rounded-lg border border-ink px-2 py-0.5 text-[9px] font-black ${emoteTab === cid ? 'bg-[#fde047] text-ink' : 'bg-white text-ink-soft'}`}
                    >
                      {CHAR_HUD_META[cid].name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {visibleEmotes.map((em) => (
                    <button
                      key={`${em.char}_${em.index}`}
                      type="button"
                      onClick={() => { onTriggerEmote(em.index, em.char); setEmoteOpen(false); }}
                      className="flex flex-col items-center rounded-xl border border-ink bg-white p-1 hover:bg-[#fef08a]"
                    >
                      <img src={getEmoteUrl(em.char, em.index)} alt={em.label} className="h-9 w-9 object-contain" />
                      <span className="text-[8px] font-black">{em.label.slice(0, 4)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-1">
              <button type="button" onClick={onTriggerAbsorb} className="storybook-btn rounded-xl bg-cream px-2 py-1 text-[10px] font-black">F 吸收</button>
              <button type="button" onClick={onOpenLoadout} className="storybook-btn relative rounded-xl bg-[#fef9c3] px-2 py-1 text-[10px] font-black">
                C 配装{hud.hasTunableGoldEcho ? ' · 可调谐' : ''}
              </button>
              <button type="button" onClick={onOpenGuide} className="storybook-btn rounded-xl bg-[#bbf7d0] px-2 py-1 text-[10px] font-black text-[#14532d]">H 指南</button>
            </div>
            <button type="button" onClick={() => setEmoteOpen((o) => !o)} className="storybook-btn flex items-center gap-1 rounded-2xl bg-cream px-3 py-1.5 text-[11px] font-black">
              <Smile className="h-3.5 w-3.5 text-phoebe" />{hud.coopActive ? '表情 (1~6 / V)' : '表情 (V / F1~F6)'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
