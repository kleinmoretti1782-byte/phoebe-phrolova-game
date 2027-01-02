import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Swords, Trash2 } from 'lucide-react';
import { ALL_ECHO_IDS, ECHO_DEFS } from '../game/EchoSystem';
import type { EchoId } from '../game/types';

interface TrainingPanelProps {
  isTouchMode?: boolean;
  readOnlyGuest?: boolean;
  flags: { infiniteHp: boolean; infiniteEnergy: boolean; fullConcerto: boolean; zeroEchoCd: boolean; maxResonanceS6: boolean };
  dummyActive: boolean;
  dummyDps3s: number;
  dummyPeakDps: number;
  dummyTotalDmg: number;
  coopTrainingDps?: { p1Dps3s: number; p1Total: number; p2Dps3s: number; p2Total: number; p3Dps3s?: number; p3Total?: number; teamDps3s: number; teamTotal: number } | null;
  hecateDrillActive: boolean;
  drillParryStreak: number;
  onToggleFlag: (key: 'infiniteHp' | 'infiniteEnergy' | 'fullConcerto' | 'zeroEchoCd' | 'maxResonanceS6') => void;
  onToggleDummy: () => void;
  onSpawnEcho: (id: EchoId) => void;
  onStartHecateDrill: () => void;
  onStartLoreleiDrill: () => void;
  onStartCrownlessDrill: () => void;
  onStartJueDrill: () => void;
  onClearArena: () => void;
}

export const TrainingPanel: React.FC<TrainingPanelProps> = ({
  isTouchMode = false,
  readOnlyGuest = false,
  flags,
  dummyActive,
  dummyDps3s,
  dummyPeakDps,
  dummyTotalDmg,
  coopTrainingDps,
  hecateDrillActive,
  drillParryStreak,
  onToggleFlag,
  onToggleDummy,
  onSpawnEcho,
  onStartHecateDrill,
  onStartLoreleiDrill,
  onStartCrownlessDrill,
  onStartJueDrill,
  onClearArena,
}) => {
  const [open, setOpen] = useState(() => !isTouchMode && (typeof window !== 'undefined' ? window.innerHeight >= 560 : true));

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto storybook-btn absolute left-3 top-[92px] z-30 flex min-h-[40px] items-center rounded-xl bg-[#fef08a] px-2.5 py-2 text-xs font-black"
      >
        <ChevronLeft className="h-4 w-4" />演练面板
      </button>
    );
  }

  return (
    <div className={`pointer-events-auto storybook-panel storybook-scroll absolute right-3 z-30 flex max-h-[64vh] w-60 flex-col gap-2 overflow-y-auto rounded-2xl p-3 text-xs ${isTouchMode ? 'top-[58px]' : 'top-[218px]'}`}>
      <div className="flex items-center justify-between border-b border-ink/20 pb-1">
        <span className="font-black text-ink">🎯 {readOnlyGuest ? '2P 演练状态 (房主控制)' : '共鸣演练控制台'}</span>
        <button type="button" onClick={() => setOpen(false)} className="rounded bg-cream p-0.5"><ChevronRight className="h-3.5 w-3.5" /></button>
      </div>

      {/* Live DPS & Parry Drill Dashboard */}
      {coopTrainingDps ? (
        <div className={`grid gap-1 rounded-xl border border-ink bg-white p-1.5 text-center font-black ${coopTrainingDps.p3Dps3s !== undefined ? 'grid-cols-2' : 'grid-cols-3'}`}>
          <div><div className="text-[8px] text-[#0284c7]">P1 DPS</div><div className="text-xs text-[#0c4a6e]">{coopTrainingDps.p1Dps3s}</div><div className="text-[8px] text-ink-soft">{coopTrainingDps.p1Total}</div></div>
          <div><div className="text-[8px] text-[#be185d]">P2 DPS</div><div className="text-xs text-[#831843]">{coopTrainingDps.p2Dps3s}</div><div className="text-[8px] text-ink-soft">{coopTrainingDps.p2Total}</div></div>
          {coopTrainingDps.p3Dps3s !== undefined && (
            <div><div className="text-[8px] text-[#059669]">P3 DPS</div><div className="text-xs text-[#064e3b]">{coopTrainingDps.p3Dps3s}</div><div className="text-[8px] text-ink-soft">{coopTrainingDps.p3Total ?? 0}</div></div>
          )}
          <div><div className="text-[8px] text-[#b45309]">队伍总计</div><div className="text-xs text-phrolova">{coopTrainingDps.teamDps3s}</div><div className="text-[8px] text-ink-soft">{coopTrainingDps.teamTotal}</div></div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-ink bg-white p-2 text-center font-black">
          <div><div className="text-[9px] text-ink-soft">3秒瞬时 DPS</div><div className="text-sm text-phrolova">{Math.round(dummyDps3s)}</div></div>
          <div><div className="text-[9px] text-ink-soft">峰值 DPS</div><div className="text-sm text-[#d97706]">{Math.round(dummyPeakDps)}</div></div>
          <div><div className="text-[9px] text-ink-soft">木桩总伤</div><div className="text-xs">{Math.round(dummyTotalDmg)}</div></div>
          <div><div className="text-[9px] text-ink-soft">连续完美弹反</div><div className="text-sm text-[#0284c7]">{drillParryStreak}</div></div>
        </div>
      )}

      {/* Cheat Switches */}
      <div className="grid grid-cols-2 gap-1">
        {(
          [
            ['infiniteHp', '无限生命'],
            ['infiniteEnergy', '无限大招/乐声'],
            ['fullConcerto', '满协奏能量'],
            ['zeroEchoCd', '声骸零冷却'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            disabled={readOnlyGuest}
            onClick={() => onToggleFlag(key)}
            className={`rounded-lg border px-1.5 py-1 text-[10px] font-black disabled:opacity-70 ${flags[key] ? 'border-ink bg-[#86efac]' : 'border-ink/40 bg-white'}`}
          >
            {flags[key] ? '✓ ' : ''}{label}
          </button>
        ))}
      </div>

      {/* S6 Max Resonance Chain Trial Switch */}
      <button
        type="button"
        disabled={readOnlyGuest}
        onClick={() => onToggleFlag('maxResonanceS6')}
        className={`storybook-btn flex min-h-[38px] flex-col items-center justify-center rounded-xl px-2 py-1 text-[10px] font-black disabled:opacity-70 ${
          flags.maxResonanceS6
            ? 'bg-gradient-to-r from-[#fde047] via-[#fb923c] to-[#f472b6] text-ink ring-2 ring-ink'
            : 'bg-[#f3e8ff] text-[#581c87]'
        }`}
      >
        <span>{flags.maxResonanceS6 ? '🌟 已开启：全员 S6 满链体验!' : '🌟 临时体验全员 S6 满链'}</span>
        {flags.maxResonanceS6 && (
          <span className="text-[8px] font-bold">双镜环 / 双赫卡忒 / 烈焰剑气 / 二阶星域</span>
        )}
      </button>

      {/* Signature Drills */}
      {!readOnlyGuest && (
        <>
          <button
            type="button"
            onClick={onStartHecateDrill}
            className={`storybook-btn flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-black ${hecateDrillActive ? 'bg-[#e11d48] text-white' : 'bg-[#fda4af] text-ink'}`}
          >
            <Swords className="h-3.5 w-3.5" />赫卡忒四连鞭弹反特训
          </button>

          <div className="grid grid-cols-1 gap-1">
            <button
              type="button"
              onClick={onStartLoreleiDrill}
              className="storybook-btn rounded-xl bg-[#bae6fd] py-1 text-[10px] font-black text-[#0c4a6e]"
            >
              🫧 洛蕾莱 · 弹幕反弹特训
            </button>
            <button
              type="button"
              onClick={onStartCrownlessDrill}
              className="storybook-btn rounded-xl bg-[#e9d5ff] py-1 text-[10px] font-black text-[#581c87]"
            >
              ⚔ 无冠者 · 五连拼刀特训
            </button>
            <button
              type="button"
              onClick={onStartJueDrill}
              className="storybook-btn rounded-xl bg-[#fef08a] py-1 text-[10px] font-black text-[#78350f]"
            >
              ⚡ 岁主·角 · 雷息躲避特训
            </button>
          </div>

          <div className="flex gap-1">
            <button type="button" onClick={onToggleDummy} className="storybook-btn flex-1 rounded-xl bg-[#fef08a] py-1 text-[10px] font-black">
              {dummyActive ? '重置不死木桩' : '召唤不死木桩'}
            </button>
            <button type="button" onClick={onClearArena} className="storybook-btn flex items-center gap-0.5 rounded-xl bg-white px-2 py-1 text-[10px] font-black">
              <Trash2 className="h-3 w-3" />清空
            </button>
          </div>

          {/* Spawn Any Echo */}
          <div>
            <div className="mb-1 text-[10px] font-black text-ink-soft">一键召唤任意声骸：</div>
            <div className="grid grid-cols-3 gap-1">
              {ALL_ECHO_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSpawnEcho(id)}
                  className="truncate rounded-lg border border-ink/50 bg-white px-1 py-1 text-[9px] font-black hover:bg-[#fef9c3]"
                  title={ECHO_DEFS[id].name}
                >
                  {ECHO_DEFS[id].name.slice(0, 4)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
