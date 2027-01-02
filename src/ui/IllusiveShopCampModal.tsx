import React, { useState } from 'react';
import { ArrowRight, Coins, Flame, Heart, ShoppingBag, Sparkles } from 'lucide-react';
import type { IllusiveHudState } from '../game/types';
import { ILLUSIVE_RELIC_MAP } from '../modes/IllusiveRelics';

interface IllusiveShopCampModalProps {
  illusive: IllusiveHudState;
  hp: number;
  maxHp: number;
  coopActive: boolean;
  coopRole: 'none' | 'host' | 'client';
  onBuyMarketItem: (itemId: string) => void;
  onCampAction: (kind: 'heal' | 'upgrade', relicId?: string) => void;
  onFinishShopOrCamp: () => void;
  onPickRewardRelic: (relicId: string) => void;
}

export const IllusiveShopCampModal: React.FC<IllusiveShopCampModalProps> = ({
  illusive,
  hp,
  maxHp,
  coopActive,
  coopRole,
  onBuyMarketItem,
  onCampAction,
  onFinishShopOrCamp,
  onPickRewardRelic,
}) => {
  const [selectedUpgradeId, setSelectedUpgradeId] = useState<string>('');
  const myReady = coopActive ? (coopRole === 'client' ? illusive.readyP2 : illusive.readyP1) : false;

  // === 1. POST-COMBAT 3-CHOICE RELIC / METAPHOR REWARD ===
  if (illusive.overlay === 'reward') {
    return (
      <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#1e1226]/85 p-3">
        <div className="storybook-panel picnic-stripe flex max-h-[92vh] w-full max-w-4xl flex-col gap-3 overflow-y-auto rounded-[28px] p-4 sm:p-6 animate-pop-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className={`rounded-full border border-ink px-3 py-0.5 text-xs font-black ${illusive.rewardGoldBanner ? 'bg-[#fde047] text-ink' : 'bg-[#dbeafe] text-ink'}`}>
                {illusive.rewardGoldBanner ? '★ 高危胜利 · 金色心象遗物三选一！' : '✦ 声骸清剿完成 · 异想隐喻三选一'}
              </span>
              <h2 className="mt-1 text-xl font-black text-ink">选择 1 枚构筑遗物加入远征</h2>
            </div>
            <span className="rounded-full border-2 border-ink bg-[#fef9c3] px-3 py-1 text-sm font-black">🪙 {illusive.coins} 奇境币</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {illusive.rewardChoices.map((rid) => {
              const def = ILLUSIVE_RELIC_MAP[rid];
              if (!def) return null;
              const owned = illusive.relics.find((r) => r.id === rid);
              return (
                <button
                  key={rid}
                  type="button"
                  onClick={() => onPickRewardRelic(rid)}
                  className={`storybook-btn flex min-h-[168px] flex-col justify-between rounded-2xl border-2 p-3.5 text-left transition hover:-translate-y-1 ${
                    def.rarity === 'gold'
                      ? 'border-[#ca8a04] bg-gradient-to-b from-[#fef9c3] to-[#fde68a]'
                      : 'border-[#7c3aed] bg-gradient-to-b from-[#f5f3ff] to-[#e9d5ff]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-3xl">{def.icon}</span>
                      <span className={`rounded-full border border-ink px-2 py-0.5 text-[10px] font-black ${def.rarity === 'gold' ? 'bg-[#f59e0b] text-white' : 'bg-[#7c3aed] text-white'}`}>
                        {def.rarity === 'gold' ? '★ 金色遗物' : '✦ 紫色隐喻'}
                      </span>
                    </div>
                    <div className="mt-2 text-base font-black text-ink">
                      {def.name}
                      {owned && <span className="ml-1 text-xs text-phrolova">Lv.{owned.level} → {Math.min(def.maxLevel, owned.level + 1)}</span>}
                    </div>
                    <p className="mt-1 text-xs font-bold leading-snug text-ink-soft">{def.desc}</p>
                  </div>
                  <div className="mt-2 border-t border-ink/20 pt-1.5 text-[10px] font-bold italic text-ink-soft">{def.flavor}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // === 2. BLACK MARKET (调谐黑市) ===
  if (illusive.overlay === 'market') {
    const curses = illusive.relics.filter((r) => ILLUSIVE_RELIC_MAP[r.id]?.rarity === 'curse');
    return (
      <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#1e1226]/85 p-3">
        <div className="storybook-panel picnic-stripe flex max-h-[92vh] w-full max-w-4xl flex-col gap-3 overflow-y-auto rounded-[28px] p-4 sm:p-6 animate-pop-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-ink bg-[#fde047]">
                <ShoppingBag className="h-5 w-5 text-ink" />
              </div>
              <div>
                <h2 className="text-lg font-black text-ink sm:text-xl">🪙 调谐黑市 · 暗影商行</h2>
                <div className="text-xs font-bold text-ink-soft">
                  ❤ {hp}/{maxHp} · 当前诅咒：{curses.length} 枚 · 买完随时继续推进路线！
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 rounded-full border-2 border-ink bg-[#fef08a] px-3 py-1 text-sm font-black">
                <Coins className="h-4 w-4 text-[#b45309]" />{illusive.coins} 奇境币
              </span>
              {coopActive && (
                <div className="flex gap-1 text-[10px] font-black">
                  <span className={`rounded-full border border-ink px-2 py-0.5 ${illusive.readyP1 ? 'bg-[#4ade80]' : 'bg-white'}`}>P1 {illusive.readyP1 ? '✓' : '...'}</span>
                  <span className={`rounded-full border border-ink px-2 py-0.5 ${illusive.readyP2 ? 'bg-[#4ade80]' : 'bg-white'}`}>P2 {illusive.readyP2 ? '✓' : '...'}</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {illusive.marketItems.map((it) => {
              const canAfford = !it.bought && illusive.coins >= it.price;
              return (
                <div key={it.id} className={`flex flex-col justify-between rounded-2xl border-2 border-ink p-3 ${it.bought ? 'bg-[#e5e7eb] opacity-60' : 'bg-white'}`}>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{it.icon}</span>
                      <span className="rounded-full border border-ink bg-[#fef9c3] px-2 py-0.5 text-xs font-black text-[#b45309]">🪙 {it.price}</span>
                    </div>
                    <div className="mt-1.5 text-sm font-black text-ink">{it.title}</div>
                    <p className="mt-0.5 text-[11px] font-bold text-ink-soft">{it.desc}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyMarketItem(it.id)}
                    className="storybook-btn mt-2.5 min-h-[40px] w-full rounded-xl bg-[#fde047] py-1.5 text-xs font-black text-ink disabled:opacity-45"
                  >
                    {it.bought ? '✓ 已购入' : canAfford ? `购买 (${it.price} 币)` : '奇境币不足'}
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={myReady}
            onClick={onFinishShopOrCamp}
            className="storybook-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563eb] to-[#9333ea] py-2.5 text-sm font-black text-white disabled:opacity-60"
          >
            <span>{myReady ? '✓ 已准备出发（等待队友）' : '离开黑市 · 返回分支地图'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // === 3. SKEWER CAMP (烤串营地) ===
  if (illusive.overlay === 'camp') {
    const upgradable = illusive.relics.filter((r) => {
      const def = ILLUSIVE_RELIC_MAP[r.id];
      return def && def.rarity !== 'curse' && r.level < def.maxLevel;
    });
    const pickedId = selectedUpgradeId || upgradable[0]?.id || '';

    return (
      <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#1e1226]/85 p-3">
        <div className="storybook-panel picnic-stripe flex max-h-[92vh] w-full max-w-3xl flex-col gap-3 overflow-y-auto rounded-[28px] p-4 sm:p-6 animate-pop-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-ink">🍢 烤串营地 · 休整二选一</h2>
              <div className="text-xs font-bold text-ink-soft">当前生命 ❤ {hp}/{maxHp} · 围着暖炉休整或把核心隐喻强化至满级！</div>
            </div>
            {coopActive && (
              <div className="flex gap-1 text-[10px] font-black">
                <span className={`rounded-full border border-ink px-2 py-0.5 ${illusive.readyP1 ? 'bg-[#4ade80]' : 'bg-white'}`}>P1 {illusive.readyP1 ? '✓' : '...'}</span>
                <span className={`rounded-full border border-ink px-2 py-0.5 ${illusive.readyP2 ? 'bg-[#4ade80]' : 'bg-white'}`}>P2 {illusive.readyP2 ? '✓' : '...'}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Option 1: 60% Squad Heal */}
            <button
              type="button"
              disabled={illusive.campUsed}
              onClick={() => onCampAction('heal')}
              className="storybook-btn flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#dcfce7] to-[#86efac] p-4 text-center disabled:opacity-50"
            >
              <Heart className="h-9 w-9 text-[#15803d]" />
              <div className="text-base font-black text-[#14532d]">🍢 大口炫烤串 · 全队回血 60%</div>
              <div className="text-xs font-bold text-[#166534]">安全恢复大量生命，稳健备战红名与周本 Boss！</div>
            </button>

            {/* Option 2: Max-Upgrade Any Owned Relic */}
            <div className="flex flex-col justify-between gap-2 rounded-2xl border-2 border-ink bg-gradient-to-b from-[#fef9c3] to-[#fdba74] p-4">
              <div className="flex items-center gap-2">
                <Flame className="h-6 w-6 text-[#c2410c]" />
                <div>
                  <div className="text-base font-black text-ink">强化任意 1 枚遗物至满级！</div>
                  <div className="text-[11px] font-bold text-[#7c2d12]">
                    {upgradable.length > 0 ? '点选下方要直升满级的遗物：' : '暂无未满级遗物（改为全队永久攻击 +25%）'}
                  </div>
                </div>
              </div>
              {upgradable.length > 0 && (
                <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                  {upgradable.map((r) => {
                    const def = ILLUSIVE_RELIC_MAP[r.id];
                    if (!def) return null;
                    const active = pickedId === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedUpgradeId(r.id)}
                        className={`rounded-xl border border-ink px-2 py-1 text-[10px] font-black ${active ? 'bg-[#e11d48] text-white' : 'bg-white text-ink'}`}
                      >
                        {def.icon} {def.name} Lv.{r.level}→{def.maxLevel}
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                disabled={illusive.campUsed}
                onClick={() => onCampAction('upgrade', pickedId)}
                className="storybook-btn flex min-h-[42px] w-full items-center justify-center gap-1 rounded-xl bg-[#ea580c] py-2 text-xs font-black text-white disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {upgradable.length > 0 ? '一键强化至满级！' : '锻造全队攻击 +25%！'}
              </button>
            </div>
          </div>

          {(illusive.campUsed || coopActive) && (
            <button
              type="button"
              disabled={myReady}
              onClick={onFinishShopOrCamp}
              className="storybook-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563eb] to-[#9333ea] py-2.5 text-sm font-black text-white disabled:opacity-60"
            >
              <span>{myReady ? '✓ 已准备出发（等待队友）' : '拔营出发 · 返回分支地图'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return null;
};
