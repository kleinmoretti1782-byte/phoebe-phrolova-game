import React, { useMemo, useState } from 'react';
import { Award, Check, Crown, Gift, Sparkles, Trophy, X } from 'lucide-react';
import {
  ACHIEVEMENTS_50,
  ACHIEVEMENT_CATEGORIES,
  DYNAMIC_TITLES,
  DYNAMIC_TITLE_MAP,
  getUnlockedTitleIds,
  type AchievementCategory,
} from '../systems/Achievements';
import type { MetaSave } from '../game/types';

interface AchievementHallModalProps {
  save: MetaSave;
  onClaimAchievement: (id: string) => void;
  onClaimAllAchievements: () => void;
  onEquipTitle: (titleId: string | null) => void;
  onClose: () => void;
}

type HallTab = 'all' | AchievementCategory | 'titles';

export const AchievementHallModal: React.FC<AchievementHallModalProps> = ({
  save,
  onClaimAchievement,
  onClaimAllAchievements,
  onEquipTitle,
  onClose,
}) => {
  const [tab, setTab] = useState<HallTab>('all');

  const unlockedSet = useMemo(() => new Set(save.unlockedAchievements), [save.unlockedAchievements]);
  const claimedSet = useMemo(() => new Set(save.claimedAchievements), [save.claimedAchievements]);
  const unlockedTitleIds = useMemo(() => new Set(getUnlockedTitleIds(save)), [save]);

  const unlockedCount = useMemo(
    () => ACHIEVEMENTS_50.filter((a) => unlockedSet.has(a.id)).length,
    [unlockedSet]
  );
  const claimableList = useMemo(
    () => ACHIEVEMENTS_50.filter((a) => unlockedSet.has(a.id) && !claimedSet.has(a.id)),
    [unlockedSet, claimedSet]
  );
  const claimableAstrite = useMemo(
    () => claimableList.reduce((acc, a) => acc + a.rewardAstrite, 0),
    [claimableList]
  );

  const visibleAchievements = useMemo(() => {
    if (tab === 'all') return ACHIEVEMENTS_50;
    if (tab === 'titles') return [];
    return ACHIEVEMENTS_50.filter((a) => a.category === tab);
  }, [tab]);

  const activeTitle = save.equippedTitleId ? DYNAMIC_TITLE_MAP[save.equippedTitleId] : null;

  return (
    <div className="pointer-events-auto safe-area-pad fixed inset-0 z-40 flex items-center justify-center bg-[#1e1226]/85 p-2 sm:p-4">
      <div className="storybook-panel picnic-stripe flex max-h-[94vh] w-full max-w-6xl flex-col gap-2.5 rounded-[28px] p-3.5 sm:p-5 animate-pop-in">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-ink bg-gradient-to-br from-[#fde047] to-[#fb923c]">
              <Trophy className="h-6 w-6 text-ink" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black text-ink sm:text-xl">🏆 成就殿堂 · 50 项荣耀与动态称号</h2>
                <span className="rounded-full border border-ink bg-[#fde047] px-2.5 py-0.5 text-xs font-black">
                  已完成 {unlockedCount} / {ACHIEVEMENTS_50.length}
                </span>
                {activeTitle && (
                  <span
                    className="rounded-full border-2 bg-[#1c1324] px-2.5 py-0.5 text-[11px] font-black"
                    style={{ borderColor: activeTitle.glowColor }}
                  >
                    <span
                      className="animated-title-text"
                      style={{
                        backgroundImage: `linear-gradient(90deg, ${activeTitle.gradient[0]}, ${activeTitle.gradient[1]}, ${activeTitle.gradient[2]}, ${activeTitle.gradient[0]})`,
                      }}
                    >
                      {activeTitle.name}
                    </span>
                  </span>
                )}
              </div>
              <div className="text-[11px] font-bold text-ink-soft">
                持有星声 <span className="font-black text-[#d97706]">⭐ {save.astrite}</span> · 已解锁动态称号{' '}
                <span className="font-black text-[#7c3aed]">{unlockedTitleIds.size} / {DYNAMIC_TITLES.length}</span> · 佩戴后实时显示在角色头顶、2P 大厅与典藏海报！
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {claimableList.length > 0 && (
              <button
                type="button"
                onClick={onClaimAllAchievements}
                className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-gradient-to-r from-[#fde047] to-[#fb923c] px-3.5 py-1.5 text-xs font-black text-ink"
              >
                <Gift className="h-4 w-4" />一键领取 ({claimableList.length} 项 · +{claimableAstrite}⭐)
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="storybook-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-cream p-2"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="h-2.5 overflow-hidden rounded-full border-2 border-ink bg-[#efe3ce]">
          <div
            className="h-full bg-gradient-to-r from-[#facc15] via-[#fb7185] to-[#a855f7] transition-all"
            style={{ width: `${Math.round((unlockedCount / ACHIEVEMENTS_50.length) * 100)}%` }}
          />
        </div>

        {/* Category Filter Tabs (all >= 40px touch friendly!) */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`storybook-btn min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-black ${tab === 'all' ? 'bg-[#fde047] ring-2 ring-ink' : 'bg-white'}`}
          >
            全部 ({ACHIEVEMENTS_50.length})
          </button>
          {ACHIEVEMENT_CATEGORIES.map((cat) => {
            const catDone = ACHIEVEMENTS_50.filter((a) => a.category === cat.id && unlockedSet.has(a.id)).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setTab(cat.id)}
                className={`storybook-btn min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-black ${tab === cat.id ? 'bg-[#fef08a] ring-2 ring-ink' : 'bg-white'}`}
              >
                {cat.icon} {cat.label} ({catDone}/10)
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setTab('titles')}
            className={`storybook-btn ml-auto flex min-h-[40px] items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-black ${
              tab === 'titles' ? 'bg-gradient-to-r from-[#e9d5ff] to-[#fbcfe8] ring-2 ring-ink' : 'bg-[#f3e8ff]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#7c3aed]" />动态称号 ({unlockedTitleIds.size}/{DYNAMIC_TITLES.length})
          </button>
        </div>

        {/* Content Scroll Body */}
        <div className="storybook-scroll flex-1 overflow-y-auto pr-1">
          {tab === 'titles' ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-white/95 px-3 py-2 text-xs font-black">
                <span className="flex items-center gap-1.5">
                  <Crown className="h-4 w-4 text-[#d97706]" />
                  当前佩戴称号：
                  {activeTitle ? (
                    <span className="rounded-full bg-[#1c1324] px-2.5 py-0.5">
                      <span
                        className="animated-title-text"
                        style={{
                          backgroundImage: `linear-gradient(90deg, ${activeTitle.gradient[0]}, ${activeTitle.gradient[1]}, ${activeTitle.gradient[2]}, ${activeTitle.gradient[0]})`,
                        }}
                      >
                        {activeTitle.name}
                      </span>
                    </span>
                  ) : (
                    <span className="text-ink-soft">未佩戴</span>
                  )}
                </span>
                {save.equippedTitleId && (
                  <button
                    type="button"
                    onClick={() => onEquipTitle(null)}
                    className="storybook-btn min-h-[38px] rounded-xl bg-cream px-3 py-1 text-[11px] font-black"
                  >
                    卸下称号
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {DYNAMIC_TITLES.map((t) => {
                  const unlocked = unlockedTitleIds.has(t.id);
                  const equipped = save.equippedTitleId === t.id;
                  return (
                    <div
                      key={t.id}
                      className={`flex flex-col justify-between gap-2 rounded-2xl border-[2.5px] p-3 ${
                        equipped
                          ? 'border-[#ca8a04] bg-[#fefce8] ring-2 ring-[#fde047]'
                          : unlocked
                            ? 'border-ink bg-white'
                            : 'border-ink/30 bg-white/60 opacity-75'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-block rounded-full border-2 bg-[#1a1122] px-3 py-1 text-xs font-black"
                            style={{ borderColor: unlocked ? t.glowColor : '#64748b' }}
                          >
                            <span
                              className="animated-title-text"
                              style={{
                                backgroundImage: `linear-gradient(90deg, ${t.gradient[0]}, ${t.gradient[1]}, ${t.gradient[2]}, ${t.gradient[0]})`,
                              }}
                            >
                              {t.name}
                            </span>
                          </span>
                          <span className={`rounded px-1.5 py-0.5 text-[9px] font-black ${unlocked ? 'bg-[#dcfce7] text-[#166534]' : 'bg-gray-200 text-gray-600'}`}>
                            {unlocked ? '已解锁' : '未解锁'}
                          </span>
                        </div>
                        <p className="mt-2 text-[11px] font-bold text-ink-soft">{t.desc}</p>
                      </div>

                      <button
                        type="button"
                        disabled={!unlocked || equipped}
                        onClick={() => onEquipTitle(t.id)}
                        className={`storybook-btn min-h-[40px] w-full rounded-xl py-1.5 text-xs font-black ${
                          equipped ? 'bg-[#4ade80] text-[#14532d]' : unlocked ? 'bg-[#fde047] text-ink' : 'bg-gray-200 text-gray-500'
                        }`}
                      >
                        {equipped ? '✓ 佩戴中（头顶/大厅/海报生效）' : unlocked ? '佩戴此动态称号' : '达成对应成就解锁'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {visibleAchievements.map((a) => {
                const unlocked = unlockedSet.has(a.id);
                const claimed = claimedSet.has(a.id);
                const linkedTitle = a.titleId ? DYNAMIC_TITLE_MAP[a.titleId] : null;
                const catMeta = ACHIEVEMENT_CATEGORIES.find((c) => c.id === a.category);
                return (
                  <div
                    key={a.id}
                    className={`flex flex-col justify-between gap-2 rounded-2xl border-2 p-3 ${
                      unlocked && !claimed
                        ? 'border-[#ca8a04] bg-[#fef9c3] ring-2 ring-[#fde047]'
                        : unlocked
                          ? 'border-[#16a34a] bg-[#f0fdf4]'
                          : 'border-ink/30 bg-white/75 opacity-80'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-black text-ink">
                          <span className="text-base">{a.icon}</span>
                          <span>{a.name}</span>
                        </div>
                        <span className="shrink-0 rounded-lg bg-white px-1.5 py-0.5 text-[10px] font-black text-[#d97706] border border-ink/20">
                          +{a.rewardAstrite}⭐
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-bold text-ink-soft">{a.desc}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {catMeta && (
                          <span className="rounded px-1.5 py-0.5 text-[9px] font-black text-white" style={{ backgroundColor: catMeta.accent }}>
                            {catMeta.label}
                          </span>
                        )}
                        {linkedTitle && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded-full border bg-[#1c1324] px-2 py-0.5 text-[9px] font-black"
                            style={{ borderColor: linkedTitle.glowColor }}
                          >
                            <Award className="h-2.5 w-2.5 text-[#fde047]" />
                            <span
                              className="animated-title-text"
                              style={{
                                backgroundImage: `linear-gradient(90deg, ${linkedTitle.gradient[0]}, ${linkedTitle.gradient[1]}, ${linkedTitle.gradient[2]}, ${linkedTitle.gradient[0]})`,
                              }}
                            >
                              {linkedTitle.name}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5">
                      {unlocked && !claimed ? (
                        <button
                          type="button"
                          onClick={() => onClaimAchievement(a.id)}
                          className="storybook-btn min-h-[40px] flex-1 rounded-xl bg-[#fde047] py-1.5 text-xs font-black text-ink"
                        >
                          🎁 领取 ⭐{a.rewardAstrite}
                        </button>
                      ) : claimed ? (
                        <div className="flex flex-1 items-center justify-between text-[10px] font-black text-[#15803d]">
                          <span className="flex items-center gap-1"><Check className="h-3.5 w-3.5" />已领取星声</span>
                          {linkedTitle && save.equippedTitleId !== linkedTitle.id && (
                            <button
                              type="button"
                              onClick={() => onEquipTitle(linkedTitle.id)}
                              className="storybook-btn min-h-[34px] rounded-lg bg-[#e9d5ff] px-2 py-0.5 text-[10px] font-black text-[#581c87]"
                            >
                              佩戴称号
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="text-[10px] font-bold text-ink-soft">尚未达成</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
