import React, { useState } from 'react';
import { Flame, Play, X } from 'lucide-react';
import { CRISIS_MODIFIERS, MAX_CRISIS_STARS, calcCrisisStars } from '../game/ModeController';
import { METAMORPHOSIS_IDS, METAPHOR_DEFS } from '../game/UpgradePool';
import type { UpgradeMetaphorId } from '../game/types';

interface HologramPrepModalProps {
  onLaunch: (crisisIds: string[], metamorphIds: UpgradeMetaphorId[]) => void;
  onClose: () => void;
}

export const HologramPrepModal: React.FC<HologramPrepModalProps> = ({ onLaunch, onClose }) => {
  const [crisisIds, setCrisisIds] = useState<string[]>(['boss_hp_up', 'boss_aggro_up']);
  const [metamorphIds, setMetamorphIds] = useState<UpgradeMetaphorId[]>([
    'triple_prism',
    'radiant_railgun',
    'trio_hecate',
    'perpetual_tuner',
  ]);

  const stars = calcCrisisStars(crisisIds);

  const toggleCrisis = (id: string) => {
    setCrisisIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleMetamorph = (id: UpgradeMetaphorId) => {
    setMetamorphIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#1e121e]/82 p-4">
      <div className="storybook-panel flex max-h-[92vh] w-full max-w-5xl flex-col gap-3 rounded-[32px] p-5 animate-pop-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-black text-ink">👑 全息战略 · 终极六阶（Boss Rush 战前配置）</h2>
            <div className="text-xs font-bold text-ink-soft">
              已预配满级 12 COST 金色声骸 · 连战 异构武装 → 叹息古龙 → 梦魇·赫卡忒（精确计时 0.01s）
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border-2 border-ink bg-[#fde047] px-3 py-1 text-sm font-black">
              危境星级：{stars} / {MAX_CRISIS_STARS} ★
            </span>
            <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-1.5">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="storybook-scroll grid flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 md:grid-cols-2">
          {/* 12 Crisis Modifiers */}
          <div>
            <div className="mb-1.5 flex items-center gap-1 text-sm font-black text-phrolova">
              <Flame className="h-4 w-4" />12 项自选危机词条（自由勾选提升星级）
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {CRISIS_MODIFIERS.map((m) => {
                const active = crisisIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleCrisis(m.id)}
                    className={`flex flex-col items-start rounded-xl border-2 px-2.5 py-1.5 text-left transition ${
                      active
                        ? 'border-[#dc2626] bg-[#fee2e2] ring-1 ring-[#ef4444]'
                        : 'border-ink/40 bg-white hover:bg-cream'
                    }`}
                  >
                    <div className="flex w-full justify-between text-[11px] font-black">
                      <span>{m.name}</span>
                      <span className="text-[#b45309]">{m.stars}★</span>
                    </div>
                    <div className="text-[9px] font-bold text-ink-soft">{m.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Golden Metamorphoses Picker */}
          <div>
            <div className="mb-1.5 text-sm font-black text-[#b45309]">
              ★ 自选 4 项金色【心象蜕变】快速成型 ({metamorphIds.length}/4)
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {METAMORPHOSIS_IDS.map((id) => {
                const d = METAPHOR_DEFS[id];
                const picked = metamorphIds.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleMetamorph(id)}
                    className={`flex flex-col items-start rounded-xl border-2 px-2.5 py-1.5 text-left transition ${
                      picked
                        ? 'border-[#ca8a04] bg-[#fef08a] ring-1 ring-[#eab308]'
                        : 'border-ink/40 bg-white hover:bg-cream'
                    }`}
                  >
                    <div className="flex w-full items-center gap-1 text-[11px] font-black">
                      <span>{d.icon}</span>
                      <span>{d.name}</span>
                    </div>
                    <div className="line-clamp-2 text-[9px] font-bold text-ink-soft">{d.description}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onLaunch(crisisIds, metamorphIds)}
          className="storybook-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#eab308] via-[#f59e0b] to-[#dc2626] py-3 text-base font-black text-white"
        >
          <Play className="h-5 w-5 fill-white" />出击！全息战略六阶（{stars}★）
        </button>
      </div>
    </div>
  );
};
