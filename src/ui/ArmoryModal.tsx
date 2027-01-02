import React, { useMemo, useState } from 'react';
import { Award, Check, Sparkles, Swords, X } from 'lucide-react';
import { getSkinUrl, getWeaponUrl } from '../engine/AssetLoader';
import { ALL_WEAPON_IDS, SKIN_DEFS, WEAPON_DEFS } from '../game/GachaDataBank';
import { RESONANCE_CHAINS, WAVEBAND_EXCHANGE_ASTRITE } from '../systems/ResonanceChain';
import { DYNAMIC_TITLES, DYNAMIC_TITLE_MAP, getUnlockedTitleIds } from '../systems/Achievements';
import type { CharacterId, MetaSave, SkinId, WeaponId } from '../game/types';

interface ArmoryModalProps {
  save: MetaSave;
  onEquipWeapon: (char: CharacterId, wid: WeaponId) => void;
  onEquipSkin: (char: CharacterId, sid: SkinId) => void;
  onTrialUnlockSkin: (char: CharacterId, sid: SkinId) => void;
  onTrialUnlockWeapon: (char: CharacterId, wid: WeaponId) => void;
  onUnlockResonanceNode: (char: CharacterId) => void;
  onExchangeWaveband: (char: CharacterId) => void;
  onEquipTitle: (titleId: string | null) => void;
  onClose: () => void;
}

const CHAR_TABS: Array<{ id: CharacterId; label: string; activeBg: string }> = [
  { id: 'phoebe', label: '✨ 菲比 (衍射)', activeBg: 'bg-[#fde047]' },
  { id: 'phrolova', label: '🌺 弗洛洛 (湮灭)', activeBg: 'bg-[#fda4af]' },
  { id: 'zani', label: '🛡️ 赞妮 (炽焰大剑)', activeBg: 'bg-[#fdba74]' },
  { id: 'shorekeeper', label: '🦋 守岸人 (终极星域)', activeBg: 'bg-[#7dd3fc]' },
];

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  save,
  onEquipWeapon,
  onEquipSkin,
  onTrialUnlockSkin,
  onTrialUnlockWeapon,
  onUnlockResonanceNode,
  onExchangeWaveband,
  onEquipTitle,
  onClose,
}) => {
  const [charTab, setCharTab] = useState<CharacterId>('phoebe');
  const [section, setSection] = useState<'gear' | 'chain' | 'titles'>('gear');
  const [selectedNodeLv, setSelectedNodeLv] = useState<number>(1);

  const weapons = ALL_WEAPON_IDS.filter((id) => WEAPON_DEFS[id].char === charTab);
  const skins = (Object.keys(SKIN_DEFS) as SkinId[]).filter((id) => SKIN_DEFS[id].char === charTab);

  const curSkinId = save.equippedSkins[charTab];
  const curSkin = SKIN_DEFS[curSkinId];
  const curWeaponId = save.equippedWeapons[charTab];
  const isNewV33Char = charTab === 'zani' || charTab === 'shorekeeper';

  const chainTree = RESONANCE_CHAINS[charTab];
  const chainLv = save.resonanceChains?.[charTab] ?? 0;
  const wavebands = save.resonanceWavebands?.[charTab] ?? 0;
  const inspectedNode = chainTree.nodes[Math.max(0, Math.min(5, selectedNodeLv - 1))];

  const unlockedTitleSet = useMemo(() => new Set(getUnlockedTitleIds(save)), [save]);
  const activeTitle = save.equippedTitleId ? DYNAMIC_TITLE_MAP[save.equippedTitleId] : null;

  return (
    <div className="pointer-events-auto safe-area-pad absolute inset-0 z-40 flex items-center justify-center bg-[#261a24]/85 p-2 sm:p-4">
      <div className="storybook-panel flex max-h-[94vh] w-full max-w-5xl flex-col gap-2.5 rounded-[28px] p-3.5 sm:p-5 animate-pop-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Swords className="h-5 w-5 text-phrolova" />
            <h2 className="text-lg font-black text-ink sm:text-xl">角色整备 · 共鸣链星图 &amp; 高定衣橱</h2>
            <span className="rounded-full border border-ink bg-[#fef08a] px-2.5 py-0.5 text-xs font-black">
              ⭐ {save.astrite} 星声
            </span>
          </div>
          <button type="button" onClick={onClose} className="storybook-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-cream p-1.5">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Character Selector Tabs */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {CHAR_TABS.map((t) => {
            const lv = save.resonanceChains?.[t.id] ?? 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setCharTab(t.id);
                  setSelectedNodeLv(Math.min(6, (save.resonanceChains?.[t.id] ?? 0) + 1));
                }}
                className={`storybook-btn flex min-h-[40px] items-center justify-center gap-1 rounded-2xl py-1.5 text-xs font-black sm:text-sm ${charTab === t.id ? `${t.activeBg} ring-2 ring-ink` : 'bg-cream'}`}
              >
                <span>{t.label}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${lv >= 6 ? 'bg-[#dc2626] text-white' : 'bg-white/90 text-ink'}`}>
                  S{lv}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sub-Section Switcher */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSection('gear')}
            className={`storybook-btn min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-black ${section === 'gear' ? 'bg-[#fde047] ring-2 ring-ink' : 'bg-white'}`}
          >
            ⚔ 专属武器 &amp; 涂装衣橱
          </button>
          <button
            type="button"
            onClick={() => {
              setSection('chain');
              setSelectedNodeLv(Math.min(6, chainLv + 1));
            }}
            className={`storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-black ${
              section === 'chain' ? 'bg-gradient-to-r from-[#fef08a] to-[#fbcfe8] ring-2 ring-ink' : 'bg-[#f3e8ff]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#7c3aed]" />共鸣链星图 (S{chainLv}/S6 · 波段×{wavebands})
          </button>
          <button
            type="button"
            onClick={() => setSection('titles')}
            className={`storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-black ${
              section === 'titles' ? 'bg-[#bae6fd] ring-2 ring-ink' : 'bg-white'
            }`}
          >
            <Award className="h-3.5 w-3.5 text-[#0284c7]" />动态称号 ({unlockedTitleSet.size}/{DYNAMIC_TITLES.length})
          </button>
        </div>

        <div className="storybook-scroll grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto md:grid-cols-[1fr_250px] md:overflow-hidden">
          {/* Left Panel */}
          <div className="storybook-scroll flex min-h-0 flex-col gap-3 pr-1 md:overflow-y-auto">
            {section === 'gear' && (
              <>
                <div>
                  <div className="mb-1.5 text-xs font-black text-ink-soft">专属武器（精炼 R1~R5 · 局内浮空跟宠与特效实时生效）</div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {weapons.map((wid) => {
                      const def = WEAPON_DEFS[wid];
                      const refine = save.weapons[wid] ?? 0;
                      const eq = curWeaponId === wid;
                      return (
                        <div key={wid} className={`flex flex-col justify-between rounded-2xl border-2 p-2.5 ${eq ? 'border-[#dc2626] bg-[#fef9c3] ring-2 ring-[#facc15]' : refine > 0 ? 'border-ink bg-white' : 'border-ink/30 bg-gray-100 opacity-65'}`}>
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="rounded bg-cream px-1.5 text-[10px] font-black">{def.rarity}★ {refine > 0 ? `R${refine}` : '未获取'}</span>
                            </div>
                            <img src={getWeaponUrl(wid)} alt={def.name} className="mx-auto my-1 h-16 w-16 object-contain" />
                            <div className="text-center text-xs font-black">{def.name}</div>
                            <div className="text-center text-[10px] font-black text-phrolova">{def.passiveTitle}</div>
                            <p className="mt-0.5 text-[9px] font-bold text-ink-soft">{def.passiveDesc}</p>
                          </div>
                          {refine === 0 && isNewV33Char ? (
                            <button type="button" onClick={() => onTrialUnlockWeapon(charTab, wid)} className="storybook-btn mt-2 min-h-[38px] w-full rounded-xl bg-gradient-to-r from-[#fef08a] to-[#fdba74] py-1 text-xs font-black text-ink">
                              🎁 免费试用并装备
                            </button>
                          ) : (
                            <button type="button" disabled={refine === 0 || eq} onClick={() => onEquipWeapon(charTab, wid)} className="storybook-btn mt-2 min-h-[38px] w-full rounded-xl bg-[#fde047] py-1 text-xs font-black disabled:opacity-50">
                              {eq ? '已装备' : refine > 0 ? '装备' : '前往唤取'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-black text-ink-soft">角色涂装衣橱（非默认涂装在战场直接切换为对应全身立绘！）</div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {skins.map((sid) => {
                      const def = SKIN_DEFS[sid];
                      const owned = save.unlockedSkins.includes(sid);
                      const eq = curSkinId === sid;
                      return (
                        <div key={sid} className={`flex flex-col justify-between rounded-2xl border-2 p-2 text-center ${eq ? 'border-[#0284c7] bg-[#e0f2fe] ring-2 ring-[#38bdf8]' : owned ? 'border-ink bg-white' : 'border-ink/30 bg-gray-100 opacity-65'}`}>
                          <div>
                            <span className="rounded bg-cream px-1.5 text-[9px] font-black">{def.tag} · {def.rarity}★</span>
                            <img src={getSkinUrl(sid)} alt={def.name} className="mx-auto my-1 h-24 w-auto object-contain" />
                            <div className="text-[11px] font-black">{def.name}</div>
                          </div>
                          {!owned && isNewV33Char ? (
                            <button type="button" onClick={() => onTrialUnlockSkin(charTab, sid)} className="storybook-btn mt-1.5 min-h-[38px] w-full rounded-xl bg-gradient-to-r from-[#bae6fd] to-[#fef08a] py-1 text-[10px] font-black text-ink">
                              🎁 免费试用穿戴
                            </button>
                          ) : (
                            <button type="button" disabled={!owned || eq} onClick={() => onEquipSkin(charTab, sid)} className="storybook-btn mt-1.5 min-h-[38px] w-full rounded-xl bg-[#bae6fd] py-1 text-[10px] font-black disabled:opacity-50">
                              {eq ? '穿戴中' : owned ? '切换穿戴' : '唤取解锁'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {section === 'chain' && (
              <div className="flex flex-col gap-3">
                {/* Constellation Star-Map Header + Waveband Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-gradient-to-r from-[#1e1430] via-[#2c1b44] to-[#3a1632] p-3 text-white">
                  <div>
                    <div className="text-sm font-black text-[#fde047]">{chainTree.title} · 当前 S{chainLv} / S6</div>
                    <div className="text-[11px] font-bold text-white/80">
                      持有共鸣波段：<span className="font-black text-[#4ade80]">× {wavebands}</span>（星声唤取重复限定涂装 / 五星武器自动转化，也可用星声直接兑换）
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={save.astrite < WAVEBAND_EXCHANGE_ASTRITE}
                      onClick={() => onExchangeWaveband(charTab)}
                      className="storybook-btn min-h-[40px] rounded-xl bg-[#bae6fd] px-3 py-1.5 text-xs font-black text-ink disabled:opacity-45"
                    >
                      ⭐ {WAVEBAND_EXCHANGE_ASTRITE} 兑换 1 波段
                    </button>
                    <button
                      type="button"
                      disabled={chainLv >= 6 || wavebands < 1}
                      onClick={() => {
                        onUnlockResonanceNode(charTab);
                        setSelectedNodeLv(Math.min(6, chainLv + 2));
                      }}
                      className="storybook-btn min-h-[40px] rounded-xl bg-gradient-to-r from-[#fde047] to-[#fb923c] px-4 py-1.5 text-xs font-black text-ink disabled:opacity-45"
                    >
                      {chainLv >= 6 ? '👑 已满链 S6' : `✨ 点亮 S${chainLv + 1} (消耗1波段)`}
                    </button>
                  </div>
                </div>

                {/* 6-Node Interactive Constellation Star-Map */}
                <div className="relative rounded-2xl border-2 border-ink bg-gradient-to-b from-[#170f26] to-[#261838] px-4 py-5 text-white">
                  <div className="relative grid grid-cols-3 gap-3 sm:grid-cols-6">
                    {chainTree.nodes.map((node) => {
                      const lit = chainLv >= node.level;
                      const isNext = chainLv + 1 === node.level;
                      const isSel = selectedNodeLv === node.level;
                      const isKey = node.level === 1 || node.level === 3 || node.level === 6;
                      return (
                        <button
                          key={node.level}
                          type="button"
                          onClick={() => setSelectedNodeLv(node.level)}
                          className={`relative flex min-h-[76px] flex-col items-center justify-center rounded-2xl border-2 p-2 text-center transition ${
                            lit
                              ? 'border-[#fde047] bg-[#fde047]/20 text-[#fef08a]'
                              : isNext
                                ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-white ring-2 ring-[#38bdf8]'
                                : 'border-white/25 bg-white/5 text-white/60'
                          } ${isSel ? 'scale-105 ring-2 ring-white' : ''}`}
                        >
                          <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${
                            node.level === 6 ? 'bg-[#ef4444] text-white' : isKey ? 'bg-[#f59e0b] text-ink' : 'bg-white/20 text-white'
                          }`}>
                            {node.tag}
                          </span>
                          <div className="mt-1 text-base font-black">S{node.level}</div>
                          <div className="text-[9px] font-bold">{lit ? '✓ 已点亮' : isNext ? '可激活' : '未解锁'}</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Inspected Node Detail Card */}
                  <div className="mt-4 rounded-2xl border border-white/25 bg-white/10 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-black text-[#fde047]">{inspectedNode.name}</span>
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black">
                        {chainLv >= inspectedNode.level ? '✓ 共鸣已生效' : '未激活（演练场可开启全员 S6 体验）'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-black text-white">{inspectedNode.summary}</div>
                    <p className="mt-1 text-[11px] font-bold text-white/80">{inspectedNode.detail}</p>
                  </div>
                </div>

                {/* All 6 Nodes Compact Reference List */}
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {chainTree.nodes.map((node) => {
                    const lit = chainLv >= node.level;
                    return (
                      <div
                        key={node.level}
                        onClick={() => setSelectedNodeLv(node.level)}
                        className={`cursor-pointer rounded-xl border-2 px-3 py-2 text-xs ${
                          lit ? 'border-[#ca8a04] bg-[#fefce8]' : 'border-ink/25 bg-white/80'
                        }`}
                      >
                        <div className="flex items-center justify-between font-black">
                          <span>{lit ? '🌟 ' : '○ '}{node.name}</span>
                          <span className={`rounded px-1.5 text-[9px] ${node.level === 6 ? 'bg-[#fee2e2] text-[#b91c1c]' : 'bg-cream text-ink-soft'}`}>
                            {node.tag}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] font-bold text-ink-soft">{node.summary}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {section === 'titles' && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between rounded-xl border-2 border-ink bg-white px-3 py-2 text-xs font-black">
                  <span>佩戴后实时展示在角色头顶、2P 联机大厅与战绩海报！</span>
                  {save.equippedTitleId && (
                    <button type="button" onClick={() => onEquipTitle(null)} className="storybook-btn min-h-[36px] rounded-xl bg-cream px-2.5 py-1 text-[10px] font-black">
                      卸下称号
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DYNAMIC_TITLES.map((t) => {
                    const unlocked = unlockedTitleSet.has(t.id);
                    const eq = save.equippedTitleId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onEquipTitle(t.id)}
                        className={`flex min-h-[56px] items-center justify-between gap-2 rounded-2xl border-2 p-2.5 text-left transition ${
                          eq
                            ? 'border-[#ca8a04] bg-[#fef9c3] ring-2 ring-[#fde047]'
                            : unlocked
                              ? 'border-ink bg-white hover:bg-[#fffdf4]'
                              : 'border-ink/25 bg-gray-100 opacity-65'
                        }`}
                      >
                        <div>
                          <span
                            className="inline-block rounded-full border bg-[#1c1324] px-2.5 py-0.5 text-xs font-black"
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
                          <div className="mt-1 text-[10px] font-bold text-ink-soft">{t.desc}</div>
                        </div>
                        <span className="shrink-0 text-xs font-black">
                          {eq ? <Check className="h-5 w-5 text-[#16a34a]" /> : unlocked ? '佩戴' : '🔒'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Full-Body Showcase Stage (+ Active Title & S-Chain Badge!) */}
          <div className="flex flex-col items-center justify-between rounded-3xl border-[3px] border-ink bg-gradient-to-b from-[#2e1e36] via-[#3f2c44] to-[#23162b] p-3.5 text-center text-white">
            <div className="flex w-full items-center justify-between text-xs font-black">
              <span className="text-[#fde047]">实时外观预览</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] ${chainLv >= 6 ? 'bg-[#ef4444] text-white' : 'bg-white/20 text-[#fde047]'}`}>
                共鸣链 S{chainLv}
              </span>
            </div>
            {activeTitle && (
              <div
                className="mt-1 rounded-full border bg-[#170f24] px-3 py-0.5 text-[11px] font-black"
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
              </div>
            )}
            <div className="relative flex h-56 w-full items-end justify-center">
              <div
                className="absolute bottom-5 h-10 w-36 rounded-full opacity-55"
                style={{ backgroundColor: curSkin.haloColor }}
              />
              <img src={getSkinUrl(curSkinId)} alt={curSkin.name} className="relative z-10 h-52 w-auto object-contain" />
              {curWeaponId && (
                <img
                  src={getWeaponUrl(curWeaponId)}
                  alt={WEAPON_DEFS[curWeaponId].name}
                  className="absolute right-2 top-6 z-20 h-14 w-14 animate-float-slow object-contain"
                />
              )}
            </div>
            <div className="w-full">
              <div className="text-sm font-black">{curSkin.name}</div>
              <div className="mt-0.5 text-[10px] font-bold text-white/80">{curSkin.desc}</div>
              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: curSkin.haloColor }} title="光环色" />
                <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: curSkin.trailColor }} title="拖尾色" />
                <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: curSkin.accentColor }} title="点缀色" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
