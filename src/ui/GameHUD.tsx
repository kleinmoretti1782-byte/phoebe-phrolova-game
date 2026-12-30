import React from 'react';
import { Pause, Settings, Shield, Sparkles } from 'lucide-react';
import { getEmoteUrl } from '../engine/AssetLoader';
import { EVOLUTIONS, RELICS, WEAPONS } from '../game/UpgradePool';
import type { EmoteIndex, HudSnapshot } from '../game/types';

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

  const tetherMeta: Record<HudSnapshot['tetherState'], { label: string; cls: string }> = {
    relaxed: { label: '松弛', cls: 'bg-[#fef3c7] text-ink-soft' },
    taut: { label: '绷紧共振!', cls: 'bg-[#fde047] text-ink' },
    danger: { label: '快拉断啦!', cls: 'bg-[#fb7185] text-white animate-pulse' },
    overdrive: { label: '协奏激光!', cls: 'bg-gradient-to-r from-[#facc15] to-[#e11d48] text-white' },
  };
  const tm = tetherMeta[hud.tetherState];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 md:p-4">
      {/* TOP BAR */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          {/* Top-Left: HP + XP + Active Build Icons */}
          <div className="flex flex-col gap-1.5">
            <div className="storybook-panel-sm flex items-center gap-3 rounded-2xl px-3 py-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-ink bg-[#fde047] text-sm font-black">
                Lv.{hud.level}
              </div>
              <div className="flex w-44 flex-col gap-1 sm:w-52">
                <div className="relative h-4 overflow-hidden rounded-full border-2 border-ink bg-[#efe3ce]">
                  <div
                    className="h-full bg-gradient-to-r from-[#fb7185] to-[#e11d48] transition-all duration-150"
                    style={{ width: `${hpPct}%` }}
                  />
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white text-outline-ink">
                    {hud.hp} / {hud.maxHp}
                  </div>
                </div>
                <div className="relative h-2.5 overflow-hidden rounded-full border border-ink bg-[#e8eef7]">
                  <div
                    className="h-full bg-gradient-to-r from-[#60a5fa] to-[#3b82f6] transition-all duration-150"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>
              {hud.shieldReady && (
                <div className="flex items-center gap-0.5 rounded-lg border-2 border-ink bg-[#dbeafe] px-1.5 py-0.5 text-xs font-black text-[#1d4ed8]" title="超大防晒草帽护盾就绪">
                  <Shield className="h-3.5 w-3.5" />
                  盾
                </div>
              )}
            </div>

            {/* Compact weapon/evolution/relic strip */}
            <div className="flex flex-wrap gap-1 max-w-[320px]">
              {hud.evolutions.map((eid) => (
                <div
                  key={eid}
                  className="flex items-center gap-0.5 rounded-lg border-2 border-ink bg-[#fde047] px-1.5 py-0.5 text-xs font-black shadow-sm"
                  title={EVOLUTIONS[eid].name}
                >
                  <span>{EVOLUTIONS[eid].icon}</span>
                </div>
              ))}
              {hud.weapons.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center gap-0.5 rounded-lg border-2 border-ink bg-cream/95 px-1.5 py-0.5 text-[11px] font-black"
                  title={WEAPONS[w.id].name}
                >
                  <span>{WEAPONS[w.id].icon}</span>
                  <span>{w.level}</span>
                </div>
              ))}
              {hud.relics.slice(0, 8).map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-0.5 rounded-lg border border-ink/70 bg-[#fce7f3]/90 px-1 py-0.5 text-[10px] font-bold"
                  title={RELICS[r.id].name}
                >
                  <span>{RELICS[r.id].icon}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top-Center: Clock & Seed */}
          <div className="storybook-panel-sm flex flex-col items-center rounded-2xl px-4 py-1.5">
            <div className="font-mono text-xl font-black tracking-tight text-ink">
              {fmtTime(hud.timeSec)}
              {!hud.isEndless && (
                <span className="ml-1 text-xs font-bold text-ink-soft">/ {fmtTime(hud.maxTimeSec)}</span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-black text-ink-soft">
              <span>{hud.isEndless ? '无尽加班' : '标准协奏'}</span>
              <span>·</span>
              <span className="font-mono">{hud.seed}</span>
            </div>
          </div>

          {/* Top-Right: Kills / Tickets / Pause */}
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="storybook-panel-sm hidden items-center gap-3 rounded-2xl px-3 py-1.5 text-sm font-black sm:flex">
              <span>💥 {hud.kills}</span>
              <span>🎫 {hud.tickets}</span>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="storybook-btn rounded-xl bg-cream p-2 text-ink"
              title="设置"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onPause}
              className="storybook-btn rounded-xl bg-cream p-2 text-ink"
              title="暂停 (Esc)"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Active Boss Health Bar */}
        {hud.activeBoss && (
          <div className="mx-auto w-full max-w-xl animate-pop-in">
            <div className="storybook-panel-sm rounded-2xl px-3 py-2">
              <div className="mb-1 flex items-center justify-between text-xs font-black">
                <span className="text-phrolova">
                  {hud.activeBoss.name}
                  {hud.activeBoss.phase === 2 && ' · 狂暴二阶段'}
                </span>
                <span className="text-ink-soft">
                  {hud.activeBoss.hp} / {hud.activeBoss.maxHp}
                  {hud.activeBoss.shield > 0 && `  |  护盾 ${hud.activeBoss.shield} (踩拍破盾!)`}
                </span>
              </div>
              <div className="relative h-4 overflow-hidden rounded-full border-2 border-ink bg-[#3b2621]">
                <div
                  className="h-full bg-gradient-to-r from-[#f43f5e] to-[#f97316] transition-all duration-100"
                  style={{ width: `${(hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100}%` }}
                />
                {hud.activeBoss.shield > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 bg-[#38bdf8]/75 transition-all duration-100"
                    style={{ width: `${(hud.activeBoss.shield / Math.max(1, hud.activeBoss.maxShield)) * 100}%` }}
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Evolution Celebration Toast */}
        {hud.evolutionToast && (
          <div className="mx-auto mt-1 animate-pop-in">
            <div className="storybook-panel flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#fef08a] to-[#fda4af] px-5 py-2 text-center">
              <Sparkles className="h-5 w-5 text-[#b91c1c]" />
              <div>
                <div className="text-xs font-black text-ink-soft">{hud.evolutionToast.subtitle}</div>
                <div className="text-base font-black text-ink">超武进化：【{hud.evolutionToast.name}】</div>
              </div>
            </div>
          </div>
        )}

        {/* Boss Intro Banner */}
        {hud.bossBanner && (
          <div className="mx-auto mt-1 animate-pop-in">
            <div className="storybook-panel-sm rounded-2xl bg-[#fff1f2] px-5 py-2 text-center">
              <div className="text-[11px] font-black text-phrolova">{hud.bossBanner.subtitle}</div>
              <div className="text-lg font-black text-ink">⚠️ {hud.bossBanner.name} 登场！</div>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM DOCK */}
      <div className="flex items-end justify-between gap-2">
        {/* BOTTOM-LEFT: Phoebe Portrait + Hyper Gauge + Dash Ring */}
        <div className="relative flex items-end gap-2">
          {/* Speech Bubble */}
          {hud.phoebeBanter && (
            <div
              key={hud.phoebeBanter.id}
              className="storybook-panel-sm absolute -top-16 left-2 z-20 max-w-[240px] animate-pop-in rounded-2xl rounded-bl-sm bg-white px-3 py-1.5 text-xs font-black text-ink"
            >
              {hud.phoebeBanter.text}
            </div>
          )}

          <div
            key={`p-${hud.phoebeEmoteTick}`}
            className="storybook-panel-sm relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-3xl bg-gradient-to-b from-[#e0ecff] to-[#fff9ed] p-1 animate-emote-bounce sm:h-[104px] sm:w-[104px]"
          >
            <img
              src={getEmoteUrl('phoebe', hud.phoebeEmote)}
              alt="菲比啾比表情"
              className="h-full w-full object-contain"
            />
            <span className="absolute bottom-1 left-1.5 rounded-full border border-ink bg-[#6e9be8] px-1.5 text-[10px] font-black text-white">
              菲比
            </span>
          </div>

          <div className="storybook-panel-sm hidden flex-col gap-1.5 rounded-2xl px-3 py-2 sm:flex">
            <div className="flex items-center justify-between gap-3 text-[11px] font-black">
              <span className="text-[#3b6fd4]">没头脑槽</span>
              <span>{hud.hyper}%</span>
            </div>
            <div className="h-3 w-28 overflow-hidden rounded-full border-2 border-ink bg-[#efe3ce]">
              <div
                className="h-full bg-gradient-to-r from-[#fde047] to-[#f59e0b] transition-all duration-150"
                style={{ width: `${hud.hyper}%` }}
              />
            </div>
            <div className="flex items-center gap-2 text-[10px] font-black text-ink-soft">
              <span>Shift 滑铲</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full border border-ink/70 bg-white">
                <div
                  className="h-full bg-[#60a5fa]"
                  style={{ width: `${hud.dashCdRatio * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM-CENTER: Beat Resonance Ring & Overdrive Button */}
        <div className="flex flex-col items-center gap-1.5">
          {/* Judgment Popup */}
          <div className="h-7">
            {hud.lastJudgment && (
              <div
                key={hud.lastJudgment.id}
                className={`animate-pop-in text-lg font-black ${
                  hud.lastJudgment.kind === 'perfect'
                    ? 'text-[#facc15] text-outline-ink'
                    : hud.lastJudgment.kind === 'good'
                      ? 'text-[#4ade80] text-outline-ink'
                      : 'text-[#fda4af] text-outline-ink'
                }`}
              >
                {hud.lastJudgment.text}
              </div>
            )}
          </div>

          {/* Overdrive ready prompt */}
          {overdriveReady && (
            <button
              type="button"
              onClick={onTriggerOverdrive}
              className="pointer-events-auto storybook-btn animate-pulse rounded-full bg-gradient-to-r from-[#facc15] via-[#fb7185] to-[#facc15] px-4 py-1 text-xs font-black text-ink"
            >
              ⚡ 按 Q / E 开启双人协奏过载！
            </button>
          )}
          {hud.overdriveActive && (
            <div className="storybook-panel-sm rounded-full bg-gradient-to-r from-[#fef08a] to-[#fecdd3] px-4 py-0.5 text-xs font-black text-ink">
              双人协奏过载中! {hud.overdriveRemaining.toFixed(1)}s
            </div>
          )}

          {/* Synchronized 4-Beat Bar + Resonance Ring */}
          <div className="pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              onClick={onTriggerBeat}
              className="storybook-panel-sm relative flex h-16 w-16 items-center justify-center rounded-full bg-cream"
              title="按空格或右键踩拍重击!"
            >
              {/* Shrinking outer ring */}
              <div
                className={`pointer-events-none absolute inset-0 rounded-full border-4 ${
                  isTargetBeat ? 'border-[#e11d48]' : 'border-[#f5b942]'
                }`}
                style={{
                  transform: `scale(${ringScale})`,
                  opacity: isTargetBeat ? 0.9 : 0.45,
                }}
              />
              <div className="flex flex-col items-center leading-none">
                <span className={`text-sm font-black ${isTargetBeat ? 'text-phrolova' : 'text-ink'}`}>
                  {hud.anyBeatUnlocked || hud.overdriveActive ? '拍!' : hud.beatIndex === 3 ? '第4拍!' : `${hud.beatIndex + 1}`}
                </span>
                <span className="mt-0.5 text-[9px] font-bold text-ink-soft">空格</span>
              </div>
            </button>

            <div className="storybook-panel-sm hidden flex-col items-center gap-1 rounded-2xl px-3 py-1.5 sm:flex">
              <div className="flex items-center gap-1.5">
                {[0, 1, 2, 3].map((b) => (
                  <div
                    key={b}
                    className={`h-3.5 w-3.5 rounded-full border-2 border-ink transition-transform ${
                      hud.beatIndex === b
                        ? b === 3
                          ? 'scale-125 bg-[#e11d48]'
                          : 'scale-110 bg-[#facc15]'
                        : b === 3
                          ? 'bg-[#fda4af]'
                          : 'bg-[#efe3ce]'
                    }`}
                  />
                ))}
              </div>
              <div className="text-[10px] font-black text-ink-soft">
                连击 <span className="text-phrolova">{hud.combo}</span> · P:{hud.perfectCount}
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM-RIGHT: Phrolova Portrait + Conductor Gauge + Emote Keys */}
        <div className="relative flex items-end gap-2">
          {hud.phrolovaBanter && (
            <div
              key={hud.phrolovaBanter.id}
              className="storybook-panel-sm absolute -top-16 right-2 z-20 max-w-[240px] animate-pop-in rounded-2xl rounded-br-sm bg-white px-3 py-1.5 text-xs font-black text-ink"
            >
              {hud.phrolovaBanter.text}
            </div>
          )}

          <div className="storybook-panel-sm hidden flex-col gap-1.5 rounded-2xl px-3 py-2 sm:flex">
            <div className="flex items-center justify-between gap-3 text-[11px] font-black">
              <span className="text-phrolova">指挥槽</span>
              <span>{hud.conductor}%</span>
            </div>
            <div className="h-3 w-28 overflow-hidden rounded-full border-2 border-ink bg-[#efe3ce]">
              <div
                className="h-full bg-gradient-to-r from-[#fb7185] to-[#e11d48] transition-all duration-150"
                style={{ width: `${hud.conductor}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-1 text-[10px] font-black">
              <span className={`rounded-full border border-ink/60 px-2 py-0.5 ${tm.cls}`}>
                弦:{tm.label}
              </span>
              <span className="text-ink-soft">{hud.tetherDist}px</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            {/* Clickable quick emote strip 1~6 */}
            <div className="pointer-events-auto hidden gap-1 md:flex">
              {([0, 1, 2, 3, 4, 5] as EmoteIndex[]).map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onTriggerEmote(idx)}
                  className="h-5 w-5 rounded border border-ink bg-cream/90 text-[10px] font-black hover:bg-[#fde047]"
                  title={`弹出表情包 ${idx + 1}`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
            <div
              key={`r-${hud.phrolovaEmoteTick}`}
              className="storybook-panel-sm relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-3xl bg-gradient-to-b from-[#fce7f3] to-[#fff9ed] p-1 animate-emote-bounce sm:h-[104px] sm:w-[104px]"
            >
              <img
                src={getEmoteUrl('phrolova', hud.phrolovaEmote)}
                alt="弗诺诺表情"
                className="h-full w-full object-contain"
              />
              <span className="absolute bottom-1 right-1.5 rounded-full border border-ink bg-phrolova px-1.5 text-[10px] font-black text-white">
                弗诺诺
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
