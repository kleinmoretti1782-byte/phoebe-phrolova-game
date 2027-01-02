import React, { useState } from 'react';
import { BookOpen, Sparkles, Swords, Trophy, X } from 'lucide-react';
import { getEchoUrl, getWeaponUrl } from '../engine/AssetLoader';
import { ALL_ECHO_IDS, ECHO_DEFS } from '../game/EchoSystem';
import { ACHIEVEMENTS, ALL_WEAPON_IDS, WEAPON_DEFS, computeDataBank } from '../game/GachaDataBank';
import { META_UPGRADE_DEFS, getUpgradeCost } from '../game/MetaStorage';
import type { MetaSave, MetaUpgrades } from '../game/types';

interface MetaShopModalProps {
  save: MetaSave;
  onBuyUpgrade: (key: keyof MetaUpgrades) => void;
  onClaimAchievement: (id: string) => void;
  onClaimAllAchievements: () => void;
  onClose: () => void;
}

export const MetaShopModal: React.FC<MetaShopModalProps> = ({
  save,
  onBuyUpgrade,
  onClaimAchievement,
  onClaimAllAchievements,
  onClose,
}) => {
  const [tab, setTab] = useState<'echoes' | 'weapons' | 'ach' | 'shop' | 'scores'>('echoes');
  const [shinyPreview, setShinyPreview] = useState(false);
  const db = computeDataBank(save);
  const claimableCount = save.unlockedAchievements.filter((id) => !save.claimedAchievements.includes(id)).length;

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#281b28]/80 p-4">
      <div className="storybook-panel picnic-stripe flex max-h-[90vh] w-full max-w-5xl flex-col gap-3 rounded-[32px] p-5 animate-pop-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-ink bg-[#fde047]"><BookOpen className="h-5 w-5 text-ink" /></div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-ink">数据坞 Lv.{db.level} · 图鉴与成就</h2>
                {db.titleBadge && <span className="rounded-full border border-ink px-2 py-0.5 text-[10px] font-black text-white" style={{ backgroundColor: db.titleColor }}>{db.titleBadge}</span>}
              </div>
              <div className="text-[11px] font-bold text-ink-soft">
                ⭐ {save.astrite} · 🎫 {save.tickets} · 永久增益：金掉率+{db.goldBonusPct}% / 异相+{db.shinyBonusPct}% / 开局调谐器+{db.starterBonusTuners}
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-2"><X className="h-5 w-5" /></button>
        </div>

        {/* Data Bank Progress Bar */}
        <div className="h-2.5 overflow-hidden rounded-full border-2 border-ink bg-[#efe3ce]">
          <div className="h-full bg-gradient-to-r from-[#38bdf8] via-[#a855f7] to-[#facc15]" style={{ width: `${db.level >= 20 ? 100 : db.exp}%` }} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setTab('echoes')} className={`storybook-btn flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black ${tab === 'echoes' ? 'bg-[#fde047]' : 'bg-cream'}`}><Sparkles className="h-3.5 w-3.5" />声骸 ({save.discoveredEchoes.length}/{ALL_ECHO_IDS.length})</button>
          <button type="button" onClick={() => setTab('weapons')} className={`storybook-btn flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black ${tab === 'weapons' ? 'bg-[#fed7aa]' : 'bg-cream'}`}><Swords className="h-3.5 w-3.5" />武器 ({ALL_WEAPON_IDS.length})</button>
          <button type="button" onClick={() => setTab('ach')} className={`storybook-btn rounded-xl px-3 py-1.5 text-xs font-black ${tab === 'ach' ? 'bg-[#fbcfe8]' : 'bg-cream'}`}>成就 ({save.unlockedAchievements.length}/{ACHIEVEMENTS.length}){claimableCount > 0 ? ` 🎁${claimableCount}` : ''}</button>
          <button type="button" onClick={() => setTab('shop')} className={`storybook-btn flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black ${tab === 'shop' ? 'bg-[#dbeafe]' : 'bg-cream'}`}><Trophy className="h-3.5 w-3.5" />永久成长</button>
          <button type="button" onClick={() => setTab('scores')} className={`storybook-btn rounded-xl px-3 py-1.5 text-xs font-black ${tab === 'scores' ? 'bg-[#ffe4e6]' : 'bg-cream'}`}>战绩记录</button>
        </div>

        <div className="storybook-scroll flex-1 overflow-y-auto pr-1">
          {tab === 'echoes' && (
            <div>
              <div className="mb-2 flex justify-end">
                <button type="button" onClick={() => setShinyPreview((v) => !v)} className={`storybook-btn rounded-xl px-3 py-1 text-xs font-black ${shinyPreview ? 'bg-gradient-to-r from-[#fef08a] to-[#fbcfe8]' : 'bg-white'}`}>
                  {shinyPreview ? '🌈 异相预览中（点击切普通）' : '切换异相闪光预览'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {ALL_ECHO_IDS.map((id) => {
                  const def = ECHO_DEFS[id];
                  const got = save.discoveredEchoes.includes(id);
                  const shiny = save.discoveredShinyEchoes.includes(id);
                  return (
                    <div key={id} className={`flex flex-col items-center rounded-2xl border-2 p-3 text-center ${shinyPreview && shiny ? 'border-[#ca8a04] bg-gradient-to-br from-[#fef08a] via-[#fbcfe8] to-[#bae6fd]' : got ? 'border-ink bg-white' : 'border-ink/40 bg-[#ede5d8] opacity-75'}`}>
                      <div className="flex w-full justify-between text-[10px] font-black">
                        <span className="rounded bg-cream px-1.5">{def.cost}C · {def.tier}</span>
                        {shiny && <span>🌈 异相已录</span>}
                      </div>
                      <img src={getEchoUrl(id)} alt={def.name} className="my-1.5 h-20 w-20 object-contain" />
                      <div className="text-sm font-black text-ink">{shinyPreview ? '🌈 ' : ''}{def.name}</div>
                      <div className="mt-1 text-[10px] font-bold text-phrolova">Q: {def.qSkillName}</div>
                      <p className="mt-0.5 text-[10px] font-bold text-ink-soft">{def.qSkillDesc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'weapons' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {ALL_WEAPON_IDS.map((wid) => {
                const def = WEAPON_DEFS[wid];
                const refine = save.weapons[wid] ?? 0;
                return (
                  <div key={wid} className={`rounded-2xl border-2 p-3 ${refine > 0 ? 'border-ink bg-white' : 'border-ink/30 bg-[#ede5d8] opacity-75'}`}>
                    <div className="flex items-center justify-between">
                      <img src={getWeaponUrl(wid)} alt={def.name} className="h-14 w-14 rounded-xl bg-cream/60 object-contain p-1" />
                      <span className="rounded bg-cream px-1.5 text-[10px] font-black">{def.rarity}★ {refine > 0 ? `R${refine}` : '未解锁'}</span>
                    </div>
                    <div className="mt-1 text-sm font-black">{def.name}</div>
                    <div className="text-[10px] font-black text-phrolova">
                      {def.char === 'phoebe' ? '菲比专属' : def.char === 'phrolova' ? '弗洛洛专属' : def.char === 'zani' ? '赞妮专属' : '守岸人专属'} · {def.passiveTitle}
                    </div>
                    <p className="mt-1 text-[10px] font-bold text-ink-soft">{def.passiveDesc}</p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'ach' && (
            <div className="flex flex-col gap-2">
              {claimableCount > 0 && (
                <button type="button" onClick={onClaimAllAchievements} className="storybook-btn self-end rounded-xl bg-[#fde047] px-4 py-1.5 text-xs font-black">
                  一键领取全部奖励 ({claimableCount})
                </button>
              )}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ACHIEVEMENTS.map((a) => {
                  const unlocked = save.unlockedAchievements.includes(a.id);
                  const claimed = save.claimedAchievements.includes(a.id);
                  return (
                    <div key={a.id} className={`flex flex-col justify-between rounded-2xl border-2 p-2.5 ${unlocked ? 'border-[#ca8a04] bg-[#fefce8]' : 'border-ink/30 bg-white/60 opacity-70'}`}>
                      <div>
                        <div className="flex items-center justify-between text-xs font-black">
                          <span>{a.icon} {a.name}</span>
                          <span className="text-[#d97706]">+{a.rewardAstrite}⭐</span>
                        </div>
                        <p className="mt-0.5 text-[10px] font-bold text-ink-soft">{a.desc}</p>
                      </div>
                      {unlocked && !claimed && (
                        <button type="button" onClick={() => onClaimAchievement(a.id)} className="storybook-btn mt-1.5 w-full rounded-lg bg-[#fde047] py-1 text-[10px] font-black">领取 ⭐{a.rewardAstrite}</button>
                      )}
                      {claimed && <div className="mt-1 text-right text-[9px] font-black text-green-700">✓ 已领取</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'shop' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {META_UPGRADE_DEFS.map((def) => {
                const rank = save.upgrades[def.key];
                const maxed = rank >= def.maxRank;
                const cost = getUpgradeCost(def, rank);
                return (
                  <div key={def.key} className="flex flex-col justify-between rounded-2xl border-2 border-ink bg-white p-4">
                    <div>
                      <div className="flex justify-between"><span className="text-2xl">{def.icon}</span><span className="rounded-full bg-cream px-2 text-xs font-black">Lv.{rank}/{def.maxRank}</span></div>
                      <h3 className="mt-2 text-base font-black">{def.name}</h3>
                      <p className="mt-1 text-xs font-bold text-ink-soft">{def.desc}</p>
                      <div className="mt-1 text-xs font-black text-[#4a7bd8]">{def.perRank}</div>
                    </div>
                    <button type="button" disabled={maxed || save.tickets < cost} onClick={() => onBuyUpgrade(def.key)} className={`storybook-btn mt-3 w-full rounded-xl py-2 text-xs font-black ${maxed ? 'bg-[#dcfce7]' : 'bg-[#fde047]'}`}>
                      {maxed ? '已满级' : `升级 · 🎫 ${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'scores' && (
            <div className="flex flex-col gap-2">
              {save.highScores.length === 0 ? <p className="text-xs font-bold text-ink-soft">暂无记录</p> : save.highScores.map((hs, i) => (
                <div key={i} className="flex flex-wrap justify-between rounded-xl border border-ink/40 bg-white px-3 py-2 text-xs font-bold">
                  <span>#{i + 1} 「{hs.title}」 ({hs.difficulty})</span>
                  <span className="font-mono">{hs.styleRank} · 击杀 {hs.kills} · 红名 {hs.redKills} · {hs.seed}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
