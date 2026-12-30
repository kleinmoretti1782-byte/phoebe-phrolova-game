import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Swords, Trash2 } from 'lucide-react';
import { ALL_ECHO_IDS, ECHO_DEFS } from '../game/EchoSystem';
import type { EchoId } from '../game/types';

interface TrainingPanelProps {
  flags: { infiniteHp: boolean; infiniteEnergy: boolean; fullConcerto: boolean; zeroEchoCd: boolean };
  dummyActive: boolean;
  dummyDps3s: number;
  dummyPeakDps: number;
  dummyTotalDmg: number;
  hecateDrillActive: boolean;
  drillParryStreak: number;
  onToggleFlag: (key: 'infiniteHp' | 'infiniteEnergy' | 'fullConcerto' | 'zeroEchoCd') => void;
  onToggleDummy: () => void;
  onSpawnEcho: (id: EchoId) => void;
  onStartHecateDrill: () => void;
  onClearArena: () => void;
}

export const TrainingPanel: React.FC<TrainingPanelProps> = ({
  flags,
  dummyActive,
  dummyDps3s,
  dummyPeakDps,
  dummyTotalDmg,
  hecateDrillActive,
  drillParryStreak,
  onToggleFlag,
  onToggleDummy,
  onSpawnEcho,
  onStartHecateDrill,
  onClearArena,
}) => {
  const [open, setOpen] = useState(true);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto storybook-btn absolute right-3 top-1/2 z-20 flex -translate-y-1/2 items-center rounded-xl bg-[#fef08a] px-2 py-3 text-xs font-black"
      >
        <ChevronLeft className="h-4 w-4" />演练面板
      </button>
    );
  }

  return (
    <div className="pointer-events-auto storybook-panel absolute right-3 top-[178px] z-20 flex max-h-[68vh] w-60 flex-col gap-2 overflow-y-auto rounded-2xl p-3 text-xs">
      <div className="flex items-center justify-between border-b border-ink/20 pb-1">
        <span className="font-black text-ink">🎯 共鸣演练控制台</span>
        <button type="button" onClick={() => setOpen(false)} className="rounded bg-cream p-0.5"><ChevronRight className="h-3.5 w-3.5" /></button>
      </div>

      {/* Live DPS & Parry Drill Dashboard */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-ink bg-white p-2 text-center font-black">
        <div><div className="text-[9px] text-ink-soft">3秒瞬时 DPS</div><div className="text-sm text-phrolova">{Math.round(dummyDps3s)}</div></div>
        <div><div className="text-[9px] text-ink-soft">峰值 DPS</div><div className="text-sm text-[#d97706]">{Math.round(dummyPeakDps)}</div></div>
        <div><div className="text-[9px] text-ink-soft">木桩总伤</div><div className="text-xs">{Math.round(dummyTotalDmg)}</div></div>
        <div><div className="text-[9px] text-ink-soft">连续完美弹反</div><div className="text-sm text-[#0284c7]">{drillParryStreak}</div></div>
      </div>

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
            onClick={() => onToggleFlag(key)}
            className={`rounded-lg border px-1.5 py-1 text-[10px] font-black ${flags[key] ? 'border-ink bg-[#86efac]' : 'border-ink/40 bg-white'}`}
          >
            {flags[key] ? '✓ ' : ''}{label}
          </button>
        ))}
      </div>

      {/* Signature Drills */}
      <button
        type="button"
        onClick={onStartHecateDrill}
        className={`storybook-btn flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-black ${hecateDrillActive ? 'bg-[#e11d48] text-white' : 'bg-[#fda4af] text-ink'}`}
      >
        <Swords className="h-3.5 w-3.5" />赫卡忒四连鞭弹反特训
      </button>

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
    </div>
  );
};
