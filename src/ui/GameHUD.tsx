import React from 'react';
import { Pause, Settings, Shield, Sparkles } from 'lucide-react';
import { getEmoteUrl } from '../engine/AssetLoader';
import { STYLE_TIERS } from '../game/StyleSystem';
import { EVOLUTIONS, RELICS, WEAPONS } from '../game/UpgradePool';
import { DIFFICULTY_DEFS, type EmoteIndex, type HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  onPause: () => void;
  onOpenSettings: () => void;
  onTriggerBeat: () => void;
  onTriggerOverdrive: () => void;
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
  onTriggerBeat,
  onTriggerOverdrive,
  onTriggerEmote,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100));
  const overdriveReady = !hud.overdriveActive && hud.hyper >= 100 && hud.conductor >= 100;
  const isTargetBeat = hud.overdriveActive || hud.anyBeatUnlocked || hud.beatIndex === 3;
  const ringScale = 1 + (1 - hud.beatPhase) * 0.72;
  const styleTier = STYLE_TIERS.find((t) => t.rank === hud.styleRank) ?? STYLE_TIERS[0];
  const diffDef = DIFFICULTY_DEFS[hud.difficulty];

  const tetherMeta: Record<HudSnapshot['tetherState'], { label: string; cls: string }> = {
    relaxed: { label: '松弛', cls: 'bg-[#fef3c7] text-ink-soft' },
    taut: { label: '绷紧共振!', cls: 'bg-[#fde047] text-ink' },
    danger: { label: '快拉断!', cls: 'bg-[#fb7185] text-white animate-pulse' },
    slingshot: { label: '弹弓蓄力!', cls: 'bg-[#dc2626] text-white animate-pulse' },
    overdrive: { label: '协奏激光!', cls: 'bg-gradient-to-r from-[#facc15] to-[#e11d48] text-white' },
  };
  const tm = tetherMeta[hud.tetherState];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3">
      {/* TOP BAR */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          {/* Top-Left: HP + XP + Build + Active Buff Badges */}
          <div className="flex flex-col gap-1.5">
            <div className="storybook-panel-sm flex items-center gap-3 rounded-2xl px-3 py-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-ink bg-[#fde047] text-sm font-black">
                Lv.{hud.level}
              </div>
              <div className="flex w-44 flex-col gap-1 sm:w-52">
                <div className="relative h-4 overflow-hidden rounded-full border-2 border-ink bg-[#efe3ce]">
                  <div className="h-full bg-gradient-to-r from-[#fb7185] to-[#e11d48] transition-all duration-150" style={{ width: `${hpPct}%` }} />
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white text-outline-ink">
                    {hud.hp} / {hud.maxHp}
                  </div>
                </div>
                <div className="relative h-2.5 overflow-hidden rounded-full border border-ink bg-[#e8eef7]">
                  <div className="h-full bg-gradient-to-r from-[#60a5fa] to-[#3b82f6] transition-all duration-150" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
              {hud.shieldReady && (
                <div className="flex items-center gap-0.5 rounded-lg border-2 border-ink bg-[#dbeafe] px-1.5 py-0.5 text-xs font-black text-[#1d4ed8]">
                  <Shield className="h-3.5 w-3.5" />盾
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1 max-w-[330px]">
              {hud.inSpotlight && (
                <span className="rounded-lg border-2 border-ink bg-[#fde047] px-2 py-0.5 text-[10px] font-black text-ink">
                  ✦ 聚光灯 +60%伤害
                </span>
              )}
              {hud.onPicnicPad && (
                <span className="rounded-lg border-2 border-ink bg-[#dcfce7] px-2 py-0.5 text-[10px] font-black text-[#166534]">
                  ⚡ 野餐垫加速中
                </span>
              )}
              {hud.evolutions.map((eid) => (
                <div key={eid} className="rounded-lg border-2 border-ink bg-[#fde047] px-1.5 py-0.5 text-xs font-black" title={EVOLUTIONS[eid].name}>
                  {EVOLUTIONS[eid].icon}
                </div>
              ))}
              {hud.weapons.map((w) => (
                <div key={w.id} className="flex items-center gap-0.5 rounded-lg border-2 border-ink bg-cream/95 px-1.5 py-0.5 text-[11px] font-black" title={WEAPONS[w.id].name}>
                  {WEAPONS[w.id].icon}<span>{w.level}</span>
                </div>
              ))}
              {hud.relics.slice(0, 7).map((r) => (
                <div key={r.id} className="rounded-lg border border-ink/70 bg-[#fce7f3]/90 px-1 py-0.5 text-[10px] font-bold" title={RELICS[r.id].name}>
                  {RELICS[r.id].icon}
                </div>
              ))}
            </div>
          </div>

          {/* Top-Center: Clock, Stage & Difficulty */}
          <div className="flex flex-col items-center gap-1">
            <div className="storybook-panel-sm flex flex-col items-center rounded-2xl px-4 py-1.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xl font-black text-ink">{fmtTime(hud.timeSec)}</span>
                <span className="rounded px-1.5 py-0.5 text-[10px] font-black text-white" style={{ backgroundColor: diffDef.accent }}>
                  {diffDef.name}
                </span>
              </div>
              <div className="text-[11px] font-black text-phrolova">
                第{hud.biomeStage}幕 · {hud.biomeName}
              </div>
            </div>

            {hud.captureEvent && (
              <div className="storybook-panel-sm flex items-center gap-2 rounded-full bg-[#fef08a] px-3 py-0.5 text-[11px] font-black text-ink">
                <span>🍢 {hud.captureEvent.name}</span>
                <span className="text-phrolova">{Math.round(hud.captureEvent.progress * 100)}%</span>
                <span className="text-ink-soft">({Math.ceil(hud.captureEvent.timeLeft)}s)</span>
              </div>
            )}
          </div>

          {/* Top-Right: Style Rank + Radar Minimap + Pause */}
          <div className="flex flex-col items-end gap-2">
            <div className="pointer-events-auto flex items-center gap-2">
              <div className="storybook-panel-sm hidden items-center gap-2.5 rounded-2xl px-3 py-1.5 text-xs font-black sm:flex">
                <span>💥 {hud.kills}</span>
                <span>🎫 {hud.tickets}</span>
                <span>🛡️ {hud.parryCount}</span>
              </div>
              <button type="button" onClick={onOpenSettings} className="storybook-btn rounded-xl bg-cream p-2 text-ink"><Settings className="h-4 w-4" /></button>
              <button type="button" onClick={onPause} className="storybook-btn rounded-xl bg-cream p-2 text-ink"><Pause className="h-4 w-4" /></button>
            </div>

            {/* DMC-Style Dynamic Style Rank Widget! */}
            <div className="storybook-panel-sm flex items-center gap-2.5 rounded-2xl px-3 py-1.5 bg-white/90">
              <div
                className="flex h-11 min-w-[44px] items-center justify-center rounded-xl border-2 border-ink px-1.5 text-2xl font-black text-white shadow-sm"
                style={{ backgroundColor: styleTier.color }}
              >
                {hud.styleRank}
              </div>
              <div className="flex w-24 flex-col">
                <div className="flex items-center justify-between text-[10px] font-black">
                  <span className="truncate">{hud.styleLabel}</span>
                  {hud.styleFresh && <span className="text-phrolova">FRESH!</span>}
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full border border-ink bg-[#efe3ce]">
                  <div
                    className="h-full transition-all duration-100"
                    style={{ width: `${Math.round(hud.styleProgress * 100)}%`, backgroundColor: styleTier.color }}
                  />
                </div>
                <div className="mt-0.5 text-[9px] font-bold text-ink-soft">
                  圈:{hud.lassoCount} · 弹:{hud.parryCount} · 斩:{hud.executeCount}
                </div>
              </div>
            </div>

            {/* Tactical Semi-Transparent Radar Minimap */}
            <div className="relative h-[92px] w-[92px] overflow-hidden rounded-2xl border-2 border-ink bg-[#261e1a]/65 shadow-sm backdrop-blur-[2px]">
              <svg viewBox="0 0 100 100" className="h-full w-full">
                {hud.arenaRingRatio < 0.99 && (
                  <circle cx="50" cy="50" r={hud.arenaRingRatio * 50} fill="none" stroke="#ff2a55" strokeWidth="1.5" strokeDasharray="3 2" />
                )}
                {hud.radarDots.map((d, idx) => {
                  const x = d.nx * 100;
                  const y = d.ny * 100;
                  if (d.kind === 'spotlight') {
                    return <circle key={idx} cx={x} cy={y} r={(d.r ?? 0.08) * 100} fill="rgba(250,204,21,0.22)" />;
                  }
                  if (d.kind === 'player') {
                    return <circle key={idx} cx={x} cy={y} r="3.4" fill="#60a5fa" stroke="#fff" strokeWidth="1" />;
                  }
                  if (d.kind === 'boss') {
                    return <circle key={idx} cx={x} cy={y} r="4.6" fill="#ff1744" stroke="#fde047" strokeWidth="1" />;
                  }
                  if (d.kind === 'capture') {
                    return <rect key={idx} x={x - 3.5} y={y - 3.5} width="7" height="7" fill="#fde047" stroke="#4d362c" strokeWidth="0.8" transform={`rotate(45 ${x} ${y})`} />;
                  }
                  if (d.kind === 'barrel') {
                    return <circle key={idx} cx={x} cy={y} r="2.1" fill="#f97316" />;
                  }
                  if (d.kind === 'elite') {
                    return <circle key={idx} cx={x} cy={y} r="2.6" fill="#c084fc" />;
                  }
                  return <circle key={idx} cx={x} cy={y} r="1.4" fill="rgba(255,255,255,0.55)" />;
                })}
              </svg>
              <span className="absolute bottom-0.5 right-1 text-[8px] font-black text-white/75">雷达</span>
            </div>
          </div>
        </div>

        {/* Boss Bar & Banners */}
        {hud.activeBoss && (
          <div className="mx-auto w-full max-w-xl animate-pop-in">
            <div className="storybook-panel-sm rounded-2xl px-3 py-2">
              <div className="mb-1 flex items-center justify-between text-xs font-black">
                <span className="text-phrolova">{hud.activeBoss.name}{hud.activeBoss.phase === 2 && ' · 狂暴二阶段'}</span>
                <span className="text-ink-soft">
                  {hud.activeBoss.hp} / {hud.activeBoss.maxHp}
                  {hud.activeBoss.shield > 0 && ` | 护盾 ${hud.activeBoss.shield}`}
                </span>
              </div>
              <div className="relative h-4 overflow-hidden rounded-full border-2 border-ink bg-[#3b2621]">
                <div className="h-full bg-gradient-to-r from-[#f43f5e] to-[#f97316]" style={{ width: `${(hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100}%` }} />
                {hud.activeBoss.shield > 0 && (
                  <div className="absolute inset-y-0 left-0 bg-[#38bdf8]/75" style={{ width: `${(hud.activeBoss.shield / Math.max(1, hud.activeBoss.maxShield)) * 100}%` }} />
                )}
              </div>
            </div>
          </div>
        )}

        {hud.biomeBanner && (
          <div className="mx-auto animate-pop-in">
            <div className="storybook-panel rounded-2xl bg-gradient-to-r from-[#fef08a] via-[#fdba74] to-[#fda4af] px-6 py-2 text-center">
              <div className="text-xs font-black text-ink-soft">{hud.biomeBanner.subtitle}</div>
              <div className="text-lg font-black text-ink">✨ 舞台切换：{hud.biomeBanner.name}！</div>
            </div>
          </div>
        )}

        {hud.evolutionToast && (
          <div className="mx-auto animate-pop-in">
            <div className="storybook-panel flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#fef08a] to-[#fda4af] px-5 py-2">
              <Sparkles className="h-5 w-5 text-[#b91c1c]" />
              <div className="text-sm font-black text-ink">超武进化：【{hud.evolutionToast.name}】</div>
            </div>
          </div>
        )}

        {hud.bossBanner && (
          <div className="mx-auto animate-pop-in">
            <div className="storybook-panel-sm rounded-2xl bg-[#fff1f2] px-5 py-1.5 text-center text-base font-black text-ink">
              ⚠️ {hud.bossBanner.name} 登场！
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM DOCK */}
      <div className="flex items-end justify-between gap-2">
        {/* Bottom-Left: Phoebe Portrait + Hyper + Dash */}
        <div className="relative flex items-end gap-2">
          {hud.phoebeBanter && (
            <div key={hud.phoebeBanter.id} className="storybook-panel-sm absolute -top-16 left-2 z-20 max-w-[240px] animate-pop-in rounded-2xl rounded-bl-sm bg-white px-3 py-1.5 text-xs font-black text-ink">
              {hud.phoebeBanter.text}
            </div>
          )}
          <div className="storybook-panel-sm relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-3xl bg-gradient-to-b from-[#e0ecff] to-[#fff9ed] p-1">
            <img
              key={hud.phoebeEmote}
              src={getEmoteUrl('phoebe', hud.phoebeEmote)}
              alt="菲比"
              className="h-full w-full object-contain transition-transform duration-150"
            />
            <span className="absolute bottom-1 left-1.5 rounded-full border border-ink bg-[#6e9be8] px-1.5 text-[10px] font-black text-white">菲比</span>
          </div>
          <div className="storybook-panel-sm hidden flex-col gap-1.5 rounded-2xl px-3 py-2 sm:flex">
            <div className="flex justify-between gap-3 text-[11px] font-black"><span className="text-[#3b6fd4]">没头脑槽</span><span>{hud.hyper}%</span></div>
            <div className="h-2.5 w-28 overflow-hidden rounded-full border-2 border-ink bg-[#efe3ce]">
              <div className="h-full bg-gradient-to-r from-[#fde047] to-[#f59e0b]" style={{ width: `${hud.hyper}%` }} />
            </div>
            <div className="flex items-center gap-2 text-[10px] font-black text-ink-soft">
              <span>Shift</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full border border-ink/70 bg-white">
                <div className="h-full bg-[#60a5fa]" style={{ width: `${hud.dashCdRatio * 100}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Center: Beat Parry Ring & Slingshot Charge */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="h-7">
            {hud.lastJudgment && (
              <div key={hud.lastJudgment.id} className="animate-pop-in text-lg font-black text-[#facc15] text-outline-ink">
                {hud.lastJudgment.text}
              </div>
            )}
          </div>

          {hud.slingshotCharge > 0 && (
            <div className="storybook-panel-sm flex items-center gap-2 rounded-full bg-[#fee2e2] px-3 py-0.5 text-xs font-black text-[#b91c1c]">
              <span>弹弓蓄力</span>
              <div className="h-2 w-24 overflow-hidden rounded-full border border-ink bg-white">
                <div className="h-full bg-[#dc2626]" style={{ width: `${Math.round(hud.slingshotCharge * 100)}%` }} />
              </div>
            </div>
          )}

          {overdriveReady && (
            <button type="button" onClick={onTriggerOverdrive} className="pointer-events-auto storybook-btn animate-pulse rounded-full bg-gradient-to-r from-[#facc15] via-[#fb7185] to-[#facc15] px-4 py-1 text-xs font-black text-ink">
              ⚡ 按 Q / E 开启双人协奏过载！
            </button>
          )}
          {hud.overdriveActive && (
            <div className="storybook-panel-sm rounded-full bg-gradient-to-r from-[#fef08a] to-[#fecdd3] px-4 py-0.5 text-xs font-black text-ink">
              协奏过载! {hud.overdriveRemaining.toFixed(1)}s
            </div>
          )}

          <div className="pointer-events-auto flex items-center gap-3">
            <button type="button" onClick={onTriggerBeat} className="storybook-panel-sm relative flex h-16 w-16 items-center justify-center rounded-full bg-cream" title="Space: 节拍弹反 / 斩杀">
              <div
                className={`pointer-events-none absolute inset-0 rounded-full border-4 ${isTargetBeat ? 'border-[#e11d48]' : 'border-[#f5b942]'}`}
                style={{ transform: `scale(${ringScale})`, opacity: isTargetBeat ? 0.9 : 0.45 }}
              />
              <div className="flex flex-col items-center leading-none">
                <span className={`text-xs font-black ${isTargetBeat ? 'text-phrolova' : 'text-ink'}`}>弹反!</span>
                <span className="mt-0.5 text-[9px] font-bold text-ink-soft">空格</span>
              </div>
            </button>
            <div className="storybook-panel-sm hidden flex-col items-center gap-1 rounded-2xl px-3 py-1.5 sm:flex">
              <div className="flex items-center gap-1.5">
                {[0, 1, 2, 3].map((b) => (
                  <div
                    key={b}
                    className={`h-3 w-3 rounded-full border-2 border-ink ${
                      hud.beatIndex === b ? (b === 3 ? 'scale-125 bg-[#e11d48]' : 'scale-110 bg-[#facc15]') : b === 3 ? 'bg-[#fda4af]' : 'bg-[#efe3ce]'
                    }`}
                  />
                ))}
              </div>
              <div className="text-[10px] font-black text-ink-soft">右键蓄力弹弓 · 连击 {hud.combo}</div>
            </div>
          </div>
        </div>

        {/* Bottom-Right: Phrolova Portrait + Conductor + Tether */}
        <div className="relative flex items-end gap-2">
          {hud.phrolovaBanter && (
            <div key={hud.phrolovaBanter.id} className="storybook-panel-sm absolute -top-16 right-2 z-20 max-w-[240px] animate-pop-in rounded-2xl rounded-br-sm bg-white px-3 py-1.5 text-xs font-black text-ink">
              {hud.phrolovaBanter.text}
            </div>
          )}
          <div className="storybook-panel-sm hidden flex-col gap-1.5 rounded-2xl px-3 py-2 sm:flex">
            <div className="flex justify-between gap-3 text-[11px] font-black"><span className="text-phrolova">指挥槽</span><span>{hud.conductor}%</span></div>
            <div className="h-2.5 w-28 overflow-hidden rounded-full border-2 border-ink bg-[#efe3ce]">
              <div className="h-full bg-gradient-to-r from-[#fb7185] to-[#e11d48]" style={{ width: `${hud.conductor}%` }} />
            </div>
            <div className="flex items-center justify-between gap-1 text-[10px] font-black">
              <span className={`rounded-full border border-ink/60 px-2 py-0.5 ${tm.cls}`}>{tm.label}</span>
              <span className="text-ink-soft">{hud.tetherDist}px</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <div className="pointer-events-auto hidden gap-1 md:flex">
              {([0, 1, 2, 3, 4, 5] as EmoteIndex[]).map((idx) => (
                <button key={idx} type="button" onClick={() => onTriggerEmote(idx)} className="h-5 w-5 rounded border border-ink bg-cream/90 text-[10px] font-black hover:bg-[#fde047]">
                  {idx + 1}
                </button>
              ))}
            </div>
            <div className="storybook-panel-sm relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-3xl bg-gradient-to-b from-[#fce7f3] to-[#fff9ed] p-1">
              <img
                key={hud.phrolovaEmote}
                src={getEmoteUrl('phrolova', hud.phrolovaEmote)}
                alt="弗诺诺"
                className="h-full w-full object-contain transition-transform duration-150"
              />
              <span className="absolute bottom-1 right-1.5 rounded-full border border-ink bg-phrolova px-1.5 text-[10px] font-black text-white">弗诺诺</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
