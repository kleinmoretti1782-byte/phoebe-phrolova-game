import React, { useState } from 'react';
import { BookOpen, Flame, ShieldAlert, Trophy, X } from 'lucide-react';
import { META_UPGRADE_DEFS, getUpgradeCost } from '../game/MetaStorage';
import { ALL_BOSS_KINDS, ALL_EVOLUTION_IDS, ALL_RELIC_IDS, ALL_WEAPON_IDS, BOSS_DEFS, EVOLUTIONS, RELICS, WEAPONS } from '../game/UpgradePool';
import type { MetaSave, MetaUpgrades } from '../game/types';

interface MetaShopModalProps {
  save: MetaSave;
  onBuyUpgrade: (key: keyof MetaUpgrades) => void;
  onClose: () => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MetaShopModal: React.FC<MetaShopModalProps> = ({ save, onBuyUpgrade, onClose }) => {
  const [tab, setTab] = useState<'shop' | 'codex' | 'bosses'>('shop');

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#3b2820]/45 p-4 backdrop-blur-sm">
      <div className="storybook-panel picnic-stripe flex max-h-[88vh] w-full max-w-4xl flex-col gap-4 rounded-[32px] p-5 md:p-6 animate-pop-in">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-ink bg-[#fde047]">
              <BookOpen className="h-5 w-5 text-ink" />
            </div>
            <div>
              <h2 className="text-xl font-black text-ink">野餐手账 · 演出票与图鉴</h2>
              <div className="text-xs font-bold text-ink-soft">
                持有演出票：<span className="font-black text-phrolova">🎫 {save.tickets}</span> · 累计击杀 {save.totalKills}
              </div>
            </div>
          </div>

          <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('shop')}
            className={`storybook-btn flex items-center gap-1.5 rounded-2xl px-4 py-2 text-sm font-black ${
              tab === 'shop' ? 'bg-[#fde047]' : 'bg-cream'
            }`}
          >
            <Trophy className="h-4 w-4" />
            永久成长
          </button>
          <button
            type="button"
            onClick={() => setTab('codex')}
            className={`storybook-btn flex items-center gap-1.5 rounded-2xl px-4 py-2 text-sm font-black ${
              tab === 'codex' ? 'bg-[#dbeafe]' : 'bg-cream'
            }`}
          >
            <Flame className="h-4 w-4" />
            武器 / 超武 / 遗物
          </button>
          <button
            type="button"
            onClick={() => setTab('bosses')}
            className={`storybook-btn flex items-center gap-1.5 rounded-2xl px-4 py-2 text-sm font-black ${
              tab === 'bosses' ? 'bg-[#ffe4e6]' : 'bg-cream'
            }`}
          >
            <ShieldAlert className="h-4 w-4" />
            Boss 档案 &amp; 战绩
          </button>
        </div>

        {/* Scroll Body */}
        <div className="storybook-scroll flex-1 overflow-y-auto pr-1">
          {tab === 'shop' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {META_UPGRADE_DEFS.map((def) => {
                const rank = save.upgrades[def.key];
                const maxed = rank >= def.maxRank;
                const cost = getUpgradeCost(def, rank);
                const canAfford = save.tickets >= cost && !maxed;
                return (
                  <div
                    key={def.key}
                    className="flex flex-col justify-between rounded-2xl border-[2.5px] border-ink bg-white p-4 shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{def.icon}</span>
                        <span className="rounded-full border border-ink bg-cream px-2 py-0.5 text-[11px] font-black">
                          Lv.{rank} / {def.maxRank}
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-black text-ink">{def.name}</h3>
                      <p className="mt-1 text-xs font-bold text-ink-soft">{def.desc}</p>
                      <div className="mt-1.5 text-xs font-black text-[#4a7bd8]">{def.perRank}</div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyUpgrade(def.key)}
                      className={`storybook-btn mt-3 w-full rounded-xl py-2 text-xs font-black ${
                        maxed
                          ? 'bg-[#dcfce7] text-[#166534]'
                          : canAfford
                            ? 'bg-[#fde047] text-ink'
                            : 'bg-[#f3e8d8] text-ink-soft'
                      }`}
                    >
                      {maxed ? '已满级!' : `升级 · 🎫 ${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'codex' && (
            <div className="flex flex-col gap-5">
              <div>
                <h3 className="mb-2 text-sm font-black text-ink">双人羁绊超武（{save.unlockedEvolutions.length} / {ALL_EVOLUTION_IDS.length}）</h3>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  {ALL_EVOLUTION_IDS.map((eid) => {
                    const ev = EVOLUTIONS[eid];
                    const unlocked = save.unlockedEvolutions.includes(eid);
                    return (
                      <div
                        key={eid}
                        className={`rounded-2xl border-2 border-ink p-3 ${unlocked ? 'bg-[#fef9c3]' : 'bg-white/70 opacity-85'}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">{ev.icon}</span>
                          <div>
                            <div className="text-sm font-black text-ink">{ev.name}</div>
                            <div className="text-[10px] font-bold text-ink-soft">{ev.subtitle}</div>
                          </div>
                        </div>
                        <p className="mt-1.5 text-xs font-bold text-ink">{ev.description}</p>
                        <p className="mt-1 text-[10px] italic text-ink-soft">
                          配方：{WEAPONS[ev.weaponA].name} + {WEAPONS[ev.weaponB].name}（任一满级即进化）
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-black text-ink">6 种基础武器（{save.unlockedWeapons.length} / {ALL_WEAPON_IDS.length}）</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {ALL_WEAPON_IDS.map((wid) => {
                    const w = WEAPONS[wid];
                    return (
                      <div key={wid} className="rounded-2xl border-2 border-ink bg-white p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black">{w.icon} {w.name}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${w.owner === 'phoebe' ? 'bg-[#dbeafe] text-[#1e40af]' : 'bg-[#ffe4e6] text-phrolova'}`}>
                            {w.owner === 'phoebe' ? '菲比' : '弗诺诺'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-bold text-ink-soft">{w.baseDesc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-black text-ink">16 件带梗遗物（{save.unlockedRelics.length} / {ALL_RELIC_IDS.length}）</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {ALL_RELIC_IDS.map((rid) => {
                    const r = RELICS[rid];
                    return (
                      <div key={rid} className="rounded-xl border-2 border-ink/70 bg-white/95 p-2.5">
                        <div className="text-xs font-black">{r.icon} {r.name}</div>
                        <p className="mt-1 text-[11px] font-bold text-ink-soft">{r.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'bosses' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {ALL_BOSS_KINDS.map((bk) => {
                  const def = BOSS_DEFS[bk];
                  const defeated = save.defeatedBosses.includes(bk);
                  return (
                    <div key={bk} className="rounded-2xl border-2 border-ink bg-white p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-3xl">{def.icon}</span>
                        <span className={`rounded-full border border-ink px-2 py-0.5 text-[10px] font-black ${defeated ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#f3e8d8] text-ink-soft'}`}>
                          {defeated ? '已击败 ✓' : '待挑战'}
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-black text-ink">{def.name}</h3>
                      <div className="text-[11px] font-black text-phrolova">{def.subtitle}</div>
                      <p className="mt-1.5 text-xs font-bold text-ink-soft">{def.mechanic}</p>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border-2 border-ink bg-white p-4">
                <h3 className="mb-2 text-sm font-black text-ink">历史最佳战绩</h3>
                {save.highScores.length === 0 ? (
                  <p className="text-xs font-bold text-ink-soft">还没有演出记录呢，快去打一局吧！</p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {save.highScores.map((hs, i) => (
                      <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/25 bg-cream px-3 py-1.5 text-xs font-bold">
                        <span>
                          <span className="mr-2 font-black text-phrolova">#{i + 1}</span>
                          <span className="font-black text-ink">「{hs.title}」</span>
                          {hs.victory && <span className="ml-1.5 rounded bg-[#fde047] px-1.5 text-[10px] font-black">通关</span>}
                        </span>
                        <span className="font-mono text-ink-soft">
                          {fmtTime(hs.survivalSec)} · 击杀 {hs.kills} · P率 {hs.perfectRate}% · {hs.seed}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
