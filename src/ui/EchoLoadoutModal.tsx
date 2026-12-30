import React from 'react';
import { Sparkles, Wand2, X } from 'lucide-react';
import { getEchoUrl } from '../engine/AssetLoader';
import { ECHO_DEFS, SONATA_DEFS, STAT_LABELS } from '../game/EchoSystem';
import type { EchoInstance, SonataBonusSummary } from '../game/types';

interface EchoLoadoutModalProps {
  equipped: EchoInstance[];
  inventory: EchoInstance[];
  costUsed: number;
  costMax: number;
  activeSonatas: SonataBonusSummary[];
  onAutoEquip: () => void;
  onToggleEquip: (uid: string) => void;
  onPromoteMain: (uid: string) => void;
  onClose: () => void;
}

const RARITY_BG = {
  gold: 'bg-[#fef9c3] border-[#d97706]',
  purple: 'bg-[#f3e8ff] border-[#9333ea]',
  blue: 'bg-[#e0f2fe] border-[#0284c7]',
};

export const EchoLoadoutModal: React.FC<EchoLoadoutModalProps> = ({
  equipped,
  inventory,
  costUsed,
  costMax,
  activeSonatas,
  onAutoEquip,
  onToggleEquip,
  onPromoteMain,
  onClose,
}) => {
  const equippedIds = new Set(equipped.map((e) => e.uid));

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#261a24]/60 p-4 backdrop-blur-sm">
      <div className="storybook-panel flex max-h-[90vh] w-full max-w-4xl flex-col gap-4 rounded-[32px] p-5 md:p-6 animate-pop-in">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-black text-ink">声骸装配 · 12 COST 五槽面板</h2>
            <div className="text-xs font-bold text-ink-soft">
              已用 COST：<span className="font-black text-phrolova">{costUsed} / {costMax}</span> · 最多 5 枚 · 第 1 槽决定 <kbd className="rounded border border-ink bg-white px-1">Q</kbd> 键主动声骸技
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onAutoEquip}
              className="storybook-btn flex items-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#ffe066] to-[#f5b942] px-4 py-2 text-xs font-black text-ink"
            >
              <Wand2 className="h-4 w-4" />
              智能一键最优装配
            </button>
            <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-2">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 5 Equipped Slots */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[0, 1, 2, 3, 4].map((slotIdx) => {
            const e = equipped[slotIdx];
            if (!e) {
              return (
                <div
                  key={slotIdx}
                  className="flex h-36 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink/40 bg-cream/60 text-xs font-bold text-ink-soft"
                >
                  <span>{slotIdx === 0 ? '主声骸槽 (Q)' : `副槽 ${slotIdx + 1}`}</span>
                  <span className="mt-1 text-[10px]">空</span>
                </div>
              );
            }
            const def = ECHO_DEFS[e.id];
            return (
              <div
                key={e.uid}
                className={`relative flex flex-col items-center rounded-2xl border-[2.5px] p-2 text-center shadow-sm ${RARITY_BG[e.rarity]}`}
              >
                <span className="absolute left-1.5 top-1 rounded bg-ink px-1.5 text-[9px] font-black text-white">
                  {slotIdx === 0 ? '主Q' : `${e.cost}C`}
                </span>
                {e.shiny && (
                  <span className="absolute right-1 top-1 text-xs" title="异相闪光">🌈</span>
                )}
                <img src={getEchoUrl(e.id)} alt={def.name} className="mt-2 h-14 w-14 object-contain" />
                <div className="mt-1 truncate text-[11px] font-black text-ink">{def.name}</div>
                <div className="text-[10px] font-bold text-phrolova">
                  {STAT_LABELS[e.mainStat]} +{e.mainVal}%
                </div>
                <div className="mt-1 flex gap-1">
                  {slotIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => onPromoteMain(e.uid)}
                      className="rounded border border-ink bg-[#fde047] px-1.5 py-0.5 text-[9px] font-black"
                    >
                      设主槽
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleEquip(e.uid)}
                    className="rounded border border-ink bg-white px-1.5 py-0.5 text-[9px] font-black"
                  >
                    卸下
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Sonata Set Bonuses */}
        <div className="flex flex-wrap gap-2">
          {activeSonatas.map((s) => (
            <div key={s.id} className="rounded-xl border-2 border-ink bg-white px-3 py-1.5 text-[11px] font-black">
              <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.name} ({s.count}/5)
              {s.twoPc && <span className="ml-1.5 rounded bg-[#dcfce7] px-1 text-[#166534]">2件✓ {SONATA_DEFS[s.id].twoDesc}</span>}
              {s.fivePc && <span className="ml-1 rounded bg-[#fef08a] px-1 text-[#854d0e]">5件✓ {SONATA_DEFS[s.id].fiveDesc}</span>}
            </div>
          ))}
        </div>

        {/* Inventory Grid */}
        <div className="storybook-scroll flex-1 overflow-y-auto pr-1">
          <div className="mb-1.5 flex items-center gap-1 text-xs font-black text-ink-soft">
            <Sparkles className="h-3.5 w-3.5 text-[#d97706]" />
            声骸背包（点击装配/卸下 · {inventory.length} 枚）
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {inventory.map((e) => {
              const def = ECHO_DEFS[e.id];
              const isEq = equippedIds.has(e.uid);
              return (
                <button
                  key={e.uid}
                  type="button"
                  onClick={() => onToggleEquip(e.uid)}
                  className={`flex flex-col items-center rounded-2xl border-2 p-2 text-center transition-transform hover:-translate-y-0.5 ${RARITY_BG[e.rarity]} ${isEq ? 'ring-2 ring-[#e11d48]' : ''}`}
                >
                  <div className="flex w-full justify-between text-[9px] font-black">
                    <span>{e.cost}C {e.shiny ? '🌈' : ''}</span>
                    <span>{isEq ? '已装' : ''}</span>
                  </div>
                  <img src={getEchoUrl(e.id)} alt={def.name} className="h-12 w-12 object-contain" />
                  <div className="truncate text-[11px] font-black">{def.name}</div>
                  <div className="text-[10px] font-bold text-ink-soft">{STAT_LABELS[e.mainStat]} +{e.mainVal}%</div>
                  <div className="mt-0.5 truncate text-[9px] font-bold" style={{ color: SONATA_DEFS[e.sonata].color }}>
                    {SONATA_DEFS[e.sonata].name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
