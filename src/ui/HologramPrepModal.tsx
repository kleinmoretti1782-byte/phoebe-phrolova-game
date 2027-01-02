import React, { useState } from 'react';
import { Flame, Ghost, Play, X } from 'lucide-react';
import { getEchoUrl } from '../engine/AssetLoader';
import { ALL_BOSS_IDS, getBossDef } from '../game/BossRegistry';
import { CRISIS_MODIFIERS, calcCrisisStars } from '../game/ModeController';
import { METAMORPHOSIS_IDS, METAPHOR_DEFS } from '../game/UpgradePool';
import { decodeGhostCode } from '../modes/GhostReplay';
import type { BossId, MetaSave, UpgradeMetaphorId } from '../game/types';

interface HologramPrepModalProps {
  metaSave: MetaSave;
  onLaunch: (
    crisisIds: string[],
    metamorphIds: UpgradeMetaphorId[],
    targetBoss: BossId | 'classic_trio',
    ghostCode?: string
  ) => void;
  onClose: () => void;
}

export const HologramPrepModal: React.FC<HologramPrepModalProps> = ({ metaSave, onLaunch, onClose }) => {
  const [targetBoss, setTargetBoss] = useState<BossId | 'classic_trio'>('classic_trio');
  const [crisisIds, setCrisisIds] = useState<string[]>(['boss_hp_up', 'boss_aggro_up']);
  const [metamorphIds, setMetamorphIds] = useState<UpgradeMetaphorId[]>([
    'triple_prism',
    'radiant_railgun',
    'trio_hecate',
    'perpetual_tuner',
  ]);
  const [ghostInput, setGhostInput] = useState('');
  const [ghostStatus, setGhostStatus] = useState<{ ok: boolean; text: string; code?: string } | null>(null);

  const pbGhostCode =
    targetBoss === 'classic_trio'
      ? metaSave.hologramBestGhostCode
      : (metaSave.hologramBossRecords?.[targetBoss]?.ghostCode ?? metaSave.hologramBestGhostCode);

  const applyGhostCode = (raw: string) => {
    setGhostInput(raw);
    if (!raw.trim()) {
      setGhostStatus(null);
      return;
    }
    const res = decodeGhostCode(raw);
    if (res.ok) {
      setGhostStatus({
        ok: true,
        text: `👻 已锁定幽灵「${res.ghost.label}」· 目标 ${res.ghost.totalTimeSec.toFixed(2)}s (${res.ghost.frames.length} 帧)`,
        code: raw.trim(),
      });
    } else {
      setGhostStatus({ ok: false, text: `⚠ ${res.error}` });
    }
  };

  const visibleCrisis = CRISIS_MODIFIERS.filter((m) => !m.bossFilter || m.bossFilter === targetBoss);
  const activeCrisisIds = crisisIds.filter((id) => visibleCrisis.some((m) => m.id === id));
  const stars = calcCrisisStars(activeCrisisIds);
  const maxStars = visibleCrisis.reduce((a, b) => a + b.stars, 0);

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

  const selectedLabel =
    targetBoss === 'classic_trio'
      ? '经典三连战（异构武装 → 叹息古龙 → 梦魇·赫卡忒）'
      : `全息单挑 · ${getBossDef(targetBoss)?.name ?? targetBoss}`;

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#1e121e]/82 p-3 sm:p-4">
      <div className="storybook-panel flex max-h-[92vh] w-full max-w-5xl flex-col gap-3 rounded-[32px] p-4 sm:p-5 animate-pop-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-ink sm:text-xl">👑 全息战略 · 终极六阶（全部 6 大周本 Boss 自选）</h2>
            <div className="text-xs font-bold text-ink-soft">
              已预配满级 12 COST 金色声骸 · 当前目标：{selectedLabel}（精确计时 0.01s）
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border-2 border-ink bg-[#fde047] px-3 py-1 text-sm font-black">
              危境星级：{stars} / {maxStars} ★
            </span>
            <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-1.5">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 6 Boss + Classic Trio Picker */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
          <button
            type="button"
            onClick={() => setTargetBoss('classic_trio')}
            className={`storybook-btn flex flex-col items-center justify-center rounded-2xl p-2 text-center transition ${
              targetBoss === 'classic_trio' ? 'bg-[#fde047] ring-2 ring-ink' : 'bg-white'
            }`}
          >
            <span className="text-lg">👑</span>
            <span className="text-[11px] font-black text-ink">经典三连战</span>
            <span className="text-[9px] font-bold text-ink-soft">最高 {metaSave.hologramBestStars}★</span>
          </button>
          {ALL_BOSS_IDS.map((bid) => {
            const def = getBossDef(bid)!;
            const rec = metaSave.hologramBossRecords?.[bid];
            const active = targetBoss === bid;
            const isNew = bid === 'lorelei' || bid === 'crownless' || bid === 'jue';
            return (
              <button
                key={bid}
                type="button"
                onClick={() => setTargetBoss(bid)}
                className={`storybook-btn relative flex flex-col items-center rounded-2xl p-1.5 text-center transition ${
                  active ? 'bg-[#fef08a] ring-2 ring-ink' : 'bg-white'
                }`}
              >
                {isNew && (
                  <span className="absolute right-1 top-1 rounded bg-[#dc2626] px-1 text-[8px] font-black text-white">NEW</span>
                )}
                <img src={getEchoUrl(bid)} alt={def.name} className="h-10 w-10 object-contain" />
                <span className="text-[10px] font-black text-ink">{def.name}</span>
                <span className="text-[9px] font-bold text-phrolova">
                  {rec ? `${rec.stars}★ · ${rec.bestTimeSec.toFixed(1)}s` : '未通关'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="storybook-scroll grid flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 md:grid-cols-2">
          {/* Universal + Boss-Specific Crisis Modifiers */}
          <div>
            <div className="mb-1.5 flex items-center gap-1 text-sm font-black text-phrolova">
              <Flame className="h-4 w-4" />危机词条（含所选 Boss 专属词条）
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {visibleCrisis.map((m) => {
                const active = activeCrisisIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleCrisis(m.id)}
                    className={`flex flex-col items-start rounded-xl border-2 px-2.5 py-1.5 text-left transition ${
                      active
                        ? 'border-[#dc2626] bg-[#fee2e2] ring-1 ring-[#ef4444]'
                        : m.bossFilter
                          ? 'border-[#9333ea] bg-[#faf5ff] hover:bg-[#f3e8ff]'
                          : 'border-ink/40 bg-white hover:bg-cream'
                    }`}
                  >
                    <div className="flex w-full justify-between text-[11px] font-black">
                      <span>{m.bossFilter ? '★ ' : ''}{m.name}</span>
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

        {/* Ghost Replay Racing Code Input */}
        <div className="flex flex-col gap-1.5 rounded-2xl border-2 border-[#ca8a04] bg-[#fefce8] p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-black text-[#854d0e]">
              <Ghost className="h-4 w-4 text-[#ca8a04]" />👻 全息幽灵竞速（粘贴自己或好友的 GH33-... 幽灵码，开启流光金影同台竞速！）
            </span>
            {pbGhostCode && (
              <button
                type="button"
                data-testid="hologram-load-pb-ghost"
                onClick={() => applyGhostCode(pbGhostCode)}
                className="storybook-btn min-h-[34px] rounded-xl bg-[#fde047] px-2.5 py-1 text-[10px] font-black text-ink"
              >
                ⚡ 载入我的最佳幽灵
              </button>
            )}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              data-testid="hologram-ghost-input"
              value={ghostInput}
              onChange={(e) => applyGhostCode(e.target.value)}
              placeholder="可选：粘贴 GH33-... 幽灵竞速码（开战后场地实时重演金色残影与 ±0.01s 进度差）"
              className="min-h-[38px] flex-1 rounded-xl border-2 border-ink bg-white px-2.5 font-mono text-[11px] font-bold outline-none"
            />
            {ghostInput && (
              <button
                type="button"
                onClick={() => applyGhostCode('')}
                className="storybook-btn min-h-[38px] rounded-xl bg-cream px-2.5 text-[11px] font-black"
              >
                清除
              </button>
            )}
          </div>
          {ghostStatus && (
            <div className={`text-[11px] font-black ${ghostStatus.ok ? 'text-[#15803d]' : 'text-[#dc2626]'}`}>
              {ghostStatus.text}
            </div>
          )}
        </div>

        <button
          type="button"
          data-testid="hologram-launch-btn"
          onClick={() => onLaunch(activeCrisisIds, metamorphIds, targetBoss, ghostStatus?.ok ? ghostStatus.code : undefined)}
          className="storybook-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#eab308] via-[#f59e0b] to-[#dc2626] py-3 text-base font-black text-white"
        >
          <Play className="h-5 w-5 fill-white" />出击！{selectedLabel}（{stars}★{ghostStatus?.ok ? ' · 👻 幽灵竞速' : ''}）
        </button>
      </div>
    </div>
  );
};
