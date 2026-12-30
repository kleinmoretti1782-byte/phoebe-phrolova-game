import React, { useEffect, useState } from 'react';
import { Backpack, Pause, Settings, Smile } from 'lucide-react';
import { getEchoUrl, getEmoteUrl } from '../engine/AssetLoader';
import { ECHO_DEFS } from '../game/EchoSystem';
import { STYLE_TIERS } from '../game/StyleSystem';
import { DIFFICULTY_DEFS, type EmoteIndex, type HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  onPause: () => void;
  onOpenSettings: () => void;
  onOpenLoadout: () => void;
  onSwitchLeader: (to: 'phoebe' | 'phrolova') => void;
  onTriggerSkill: () => void;
  onTriggerLib: () => void;
  onTriggerEcho: () => void;
  onTriggerAbsorb: () => void;
  onTriggerParry: () => void;
  onTriggerEmote: (idx: EmoteIndex) => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  onPause,
  onOpenSettings,
  onOpenLoadout,
  onSwitchLeader,
  onTriggerSkill,
  onTriggerLib,
  onTriggerEcho,
  onTriggerAbsorb,
  onTriggerParry,
  onTriggerEmote,
}) => {
  const [emoteOpen, setEmoteOpen] = useState(false);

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

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3">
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
              {hud.activeSonatas.filter((s) => s.twoPc).map((s) => (
                <span key={s.id} className="rounded-lg border border-ink bg-white/95 px-1.5 py-0.5 text-[10px] font-black" style={{ borderColor: s.color }}>
                  {s.name} {s.fivePc ? '5件' : '2件'}
                </span>
              ))}
            </div>
          </div>

          {/* Top-Center: Clock, Biome Stage & Difficulty */}
          <div className="storybook-panel-sm flex flex-col items-center rounded-2xl px-4 py-1.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xl font-black text-ink">{fmtTime(hud.timeSec)}</span>
              <span className="rounded px-1.5 py-0.5 text-[10px] font-black text-white" style={{ backgroundColor: diffDef.accent }}>{diffDef.name}</span>
            </div>
            <div className="text-[11px] font-black text-phrolova">第{hud.biomeStage}幕 · {hud.biomeName}</div>
          </div>

          {/* Top-Right: Style Rank + Radar + Loadout/Pause */}
          <div className="flex flex-col items-end gap-2">
            <div className="pointer-events-auto flex items-center gap-1.5">
              <div className="storybook-panel-sm hidden items-center gap-2 rounded-2xl px-2.5 py-1.5 text-xs font-black sm:flex">
                <span>💥 {hud.kills}</span><span>弹:{hud.parryCount}</span><span>闪:{hud.perfectDodges}</span>
              </div>
              <button type="button" onClick={onOpenLoadout} className="storybook-btn flex items-center gap-1 rounded-xl bg-[#fef08a] px-2.5 py-1.5 text-xs font-black text-ink">
                <Backpack className="h-3.5 w-3.5" />C ({hud.echoCostUsed}/{hud.echoCostMax})
              </button>
              <button type="button" onClick={onOpenSettings} className="storybook-btn rounded-xl bg-cream p-2 text-ink"><Settings className="h-4 w-4" /></button>
              <button type="button" onClick={onPause} className="storybook-btn rounded-xl bg-cream p-2 text-ink"><Pause className="h-4 w-4" /></button>
            </div>

            <div className="storybook-panel-sm flex items-center gap-2 rounded-2xl px-2.5 py-1 bg-white/92">
              <div className="flex h-10 min-w-[40px] items-center justify-center rounded-xl border-2 border-ink text-xl font-black text-white" style={{ backgroundColor: styleTier.color }}>{hud.styleRank}</div>
              <div className="w-20">
                <div className="truncate text-[9px] font-black">{hud.styleLabel}</div>
                <div className="mt-0.5 h-2 overflow-hidden rounded-full border border-ink bg-[#efe3ce]">
                  <div className="h-full" style={{ width: `${Math.round(hud.styleProgress * 100)}%`, backgroundColor: styleTier.color }} />
                </div>
              </div>
            </div>

            {/* Tactical Radar Minimap */}
            <div className="relative h-[92px] w-[92px] overflow-hidden rounded-2xl border-2 border-ink bg-[#201620]/70">
              <svg viewBox="0 0 100 100" className="h-full w-full">
                {hud.arenaRingRatio < 0.99 && <circle cx="50" cy="50" r={hud.arenaRingRatio * 50} fill="none" stroke="#ff2a55" strokeWidth="1.5" strokeDasharray="3 2" />}
                {hud.radarDots.map((d, i) => {
                  const x = d.nx * 100; const y = d.ny * 100;
                  if (d.kind === 'spotlight') return <circle key={i} cx={x} cy={y} r={(d.r ?? 0.08) * 100} fill="rgba(250,204,21,0.22)" />;
                  if (d.kind === 'player') return <circle key={i} cx={x} cy={y} r="3.4" fill="#60a5fa" stroke="#fff" strokeWidth="1" />;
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
          </div>
        </div>

        {/* Active Boss Bar + White Vibration Strength Bar */}
        {hud.activeBoss && (
          <div className="mx-auto w-full max-w-xl animate-pop-in">
            <div className="storybook-panel-sm rounded-2xl px-3 py-2">
              <div className="mb-1 flex justify-between text-xs font-black">
                <span className="text-phrolova">{hud.activeBoss.name}{hud.activeBoss.phase === 2 && ' · 二阶段'}</span>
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

        {/* Concerto Switch Splash */}
        {hud.concertoSplash && (
          <div className="mx-auto animate-pop-in">
            <div className="storybook-panel flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#fef08a] to-[#fda4af] px-5 py-2">
              <img src={getEmoteUrl(hud.concertoSplash.enteringChar, hud.concertoSplash.enteringChar === 'phoebe' ? 1 : 2)} alt="" className="h-12 w-12 object-contain" />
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

        {hud.biomeBanner && (
          <div className="mx-auto animate-pop-in">
            <div className="storybook-panel rounded-2xl bg-gradient-to-r from-[#fef08a] to-[#fda4af] px-6 py-2 text-center font-black">
              <div className="text-xs text-ink-soft">{hud.biomeBanner.subtitle}</div>
              <div className="text-lg text-ink">✨ {hud.biomeBanner.name}</div>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM DOCK */}
      <div className="flex items-end justify-between gap-2">
        {/* Bottom-Left: Leader/Partner Concerto Swap Cards */}
        <div className="pointer-events-auto flex items-end gap-2">
          {(['phoebe', 'phrolova'] as const).map((cid, idx) => {
            const isLead = hud.leader === cid;
            const em = cid === 'phoebe' ? hud.phoebeEmote : hud.phrolovaEmote;
            const banter = cid === 'phoebe' ? hud.phoebeBanter : hud.phrolovaBanter;
            return (
              <div key={cid} className="relative">
                {banter && (
                  <div className="storybook-panel-sm absolute -top-14 left-0 z-20 w-44 animate-pop-in rounded-xl bg-white px-2.5 py-1 text-[10px] font-black text-ink">{banter.text}</div>
                )}
                <button
                  type="button"
                  onClick={() => onSwitchLeader(cid)}
                  className={`storybook-panel-sm relative flex h-[78px] w-[78px] flex-col items-center justify-center rounded-2xl p-1 transition-transform ${isLead ? 'scale-105 ring-2 ring-[#fde047] bg-white' : concertoFull ? 'animate-pulse ring-4 ring-[#facc15] bg-[#fef9c3]' : 'opacity-85 bg-cream'}`}
                >
                  <img key={em} src={getEmoteUrl(cid, em)} alt={cid} className="h-14 w-14 object-contain" />
                  <span className={`absolute bottom-0.5 left-1 rounded px-1 text-[9px] font-black text-white ${cid === 'phoebe' ? 'bg-[#6e9be8]' : 'bg-phrolova'}`}>
                    [{idx + 1}] {cid === 'phoebe' ? '菲比' : '弗洛洛'}
                  </span>
                </button>
              </div>
            );
          })}
          <div className="storybook-panel-sm hidden flex-col items-center rounded-2xl px-2.5 py-1.5 sm:flex">
            <div className="text-[9px] font-black text-phrolova">协奏环</div>
            <div className="text-sm font-black">{hud.concerto}%</div>
            <div className="text-[9px] font-bold text-ink-soft">{concertoFull ? '按Tab变奏!' : '充能中'}</div>
          </div>
        </div>

        {/* Bottom-Center: Resonance Circuit + WuWa Skill Bar */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="h-6">
            {hud.lastJudgment && (
              <div key={hud.lastJudgment.id} className="animate-pop-in text-base font-black text-outline-ink" style={{ color: hud.lastJudgment.color }}>
                {hud.lastJudgment.text}
              </div>
            )}
          </div>

          {hud.nearbyEchoDropName && (
            <button type="button" onClick={onTriggerAbsorb} className="pointer-events-auto storybook-btn animate-bounce rounded-full bg-[#fef08a] px-4 py-1 text-xs font-black text-ink">
              按 [F] 吸收 {hud.nearbyEchoDropName}
            </button>
          )}

          {/* Active Character Exclusive Circuit Gauge */}
          <div className="storybook-panel-sm flex items-center gap-3 rounded-2xl px-3.5 py-1.5">
            {hud.leader === 'phoebe' ? (
              <>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-black text-white ${hud.phoebeStance === 'confession' ? 'bg-[#0284c7]' : 'bg-[#d97706]'}`}>
                  {hud.phoebeStance === 'confession' ? '告解(蓝)' : '赦罪(金)'}
                </span>
                <div className="flex items-center gap-1 text-[10px] font-black">
                  祈愿<div className="h-2 w-14 overflow-hidden rounded-full border border-ink bg-[#efe3ce]"><div className="h-full bg-[#60a5fa]" style={{ width: `${hud.phoebePrayer}%` }} /></div>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-black">
                  福音
                  {[0, 1, 2, 3].map((seg) => (
                    <div key={seg} className={`h-2.5 w-4 rounded border border-ink ${hud.phoebeFervor >= (seg + 1) * 30 ? 'bg-[#facc15]' : 'bg-white'}`} />
                  ))}
                </div>
              </>
            ) : (
              <>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-black text-white ${hud.phrolovaMaestroActive ? 'bg-[#e11d48]' : hud.phrolovaTuned ? 'bg-[#9333ea]' : 'bg-[#64748b]'}`}>
                  {hud.phrolovaMaestroActive ? `赫卡忒 ${hud.phrolovaMaestroRemaining.toFixed(0)}s` : hud.phrolovaTuned ? '定音就绪!' : hud.phrolovaReincarnation ? '重世!' : '奏鸣中'}
                </span>
                <div className="flex items-center gap-1">
                  {[0, 1, 2, 3, 4, 5].map((i) => {
                    const n = hud.phrolovaNotes[i];
                    return (
                      <div key={i} className={`flex h-5 w-5 items-center justify-center rounded-full border border-ink text-[10px] font-black ${n === 'string' ? 'bg-[#fb7185] text-white' : n === 'vocal' ? 'bg-[#c084fc] text-white' : 'bg-[#efe3ce]'}`}>
                        {n ? '♪' : ''}
                      </div>
                    );
                  })}
                </div>
                <span className="text-[10px] font-black text-phrolova">余响×{hud.phrolovaAftersound}</span>
              </>
            )}
          </div>

          {/* Skill Buttons */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button type="button" onClick={onTriggerSkill} title={hud.leader === 'phoebe' ? '点按E放镜环/二段瞬移；祈愿满时长按E切告解形态' : 'E进入重世或释放永不消逝的梦呓'} className="storybook-btn flex h-12 w-12 flex-col items-center justify-center rounded-2xl bg-[#dbeafe] text-[10px] font-black">
              <span>E</span><span className="text-[9px] text-ink-soft">{hud.leader === 'phoebe' ? (hud.phoebeMirrorActive ? '瞬移' : '镜环') : '梦呓'}</span>
            </button>
            <button type="button" onClick={onTriggerLib} title={hud.leader === 'phoebe' ? '启明之誓愿' : '指挥状态·赫卡忒降临 (再次按R谢幕)'} className="storybook-btn flex h-12 w-12 flex-col items-center justify-center rounded-2xl bg-[#ffe4e6] text-[10px] font-black">
              <span>R</span><span className="text-[9px] text-phrolova">{hud.leader === 'phoebe' ? '誓愿' : hud.phrolovaMaestroActive ? '谢幕' : '赫卡忒'}</span>
            </button>
            <button type="button" onClick={onTriggerEcho} className="storybook-btn relative flex h-12 w-12 flex-col items-center justify-center overflow-hidden rounded-2xl bg-[#f3e8ff] text-[10px] font-black" title={mainEcho ? ECHO_DEFS[mainEcho.id].qSkillName : '主声骸'}>
              {mainEcho ? <img src={getEchoUrl(mainEcho.id)} alt="" className="h-9 w-9 object-contain" /> : <span>Q</span>}
              <span className="absolute bottom-0 right-1 text-[9px] font-black text-ink">Q</span>
              {hud.echoSkillCd > 0 && <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-black text-white">{hud.echoSkillCd.toFixed(0)}</div>}
            </button>
            <button type="button" onClick={onTriggerParry} className="storybook-btn flex h-12 w-14 flex-col items-center justify-center rounded-2xl bg-[#fde047] text-[10px] font-black">
              <span>弹反</span><span className="text-[9px]">空格</span>
            </button>
          </div>
        </div>

        {/* Bottom-Right: Emote Wheel Trigger (F1..F6) */}
        <div className="pointer-events-auto relative flex flex-col items-end gap-1">
          {emoteOpen && (
            <div className="storybook-panel-sm mb-1 grid grid-cols-3 gap-1 rounded-2xl p-1.5">
              {([0, 1, 2, 3, 4, 5] as EmoteIndex[]).map((i) => (
                <button key={i} type="button" onClick={() => { onTriggerEmote(i); setEmoteOpen(false); }} className="flex flex-col items-center rounded-xl border border-ink bg-white p-1 hover:bg-[#fef08a]">
                  <img src={getEmoteUrl(hud.leader, i)} alt="" className="h-9 w-9 object-contain" />
                  <span className="text-[9px] font-black">F{i + 1}</span>
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => setEmoteOpen((o) => !o)} className="storybook-btn flex items-center gap-1 rounded-2xl bg-cream px-3 py-2 text-xs font-black">
            <Smile className="h-4 w-4 text-phoebe" />表情 (V / F1~F6)
          </button>
        </div>
      </div>
    </div>
  );
};
