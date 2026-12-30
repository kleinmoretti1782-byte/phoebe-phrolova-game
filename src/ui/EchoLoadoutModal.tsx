import React, { useMemo, useState } from 'react';
import { Flame, Lock, Sparkles, Wand2, X } from 'lucide-react';
import { getEchoUrl, getEmoteUrl } from '../engine/AssetLoader';
import { ECHO_DEFS, SONATA_DEFS, STAT_LABELS, SUBSTAT_LABELS } from '../game/EchoSystem';
import type { EchoInstance, HeroStatSummary, SonataBonusSummary } from '../game/types';

interface EchoLoadoutModalProps {
  equipped: EchoInstance[];
  inventory: EchoInstance[];
  costUsed: number;
  costMax: number;
  tuners: number;
  activeSonatas: SonataBonusSummary[];
  heroStats: HeroStatSummary;
  lastTuneFeedback: { id: number; kind: 'double_crit' | 'bad' | 'normal'; text: string } | null;
  onAutoEquip: () => void;
  onToggleEquip: (uid: string) => void;
  onPromoteMain: (uid: string) => void;
  onTuneEcho: (uid: string) => EchoInstance | null;
  onFuseEchoes: (uids: string[]) => EchoInstance | null;
  onPlaySlotTick: () => void;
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
  tuners,
  activeSonatas,
  heroStats,
  lastTuneFeedback,
  onAutoEquip,
  onToggleEquip,
  onPromoteMain,
  onTuneEcho,
  onFuseEchoes,
  onPlaySlotTick,
  onClose,
}) => {
  const [tab, setTab] = useState<'equip' | 'fuse'>('equip');
  const [rollingUid, setRollingUid] = useState<string | null>(null);
  const [revealStep, setRevealStep] = useState(3);
  const [fuseSelected, setFuseSelected] = useState<string[]>([]);
  const [forging, setForging] = useState(false);
  const [forgedEcho, setForgedEcho] = useState<EchoInstance | null>(null);

  const equippedIds = useMemo(() => new Set(equipped.map((e) => e.uid)), [equipped]);
  const idleEchoes = useMemo(() => inventory.filter((e) => !equippedIds.has(e.uid)), [inventory, equippedIds]);

  const handleTune = (uid: string) => {
    if (rollingUid || tuners <= 0) return;
    setRollingUid(uid);
    setRevealStep(0);
    onPlaySlotTick();
    window.setTimeout(() => { setRevealStep(1); onPlaySlotTick(); }, 140);
    window.setTimeout(() => { setRevealStep(2); onPlaySlotTick(); }, 280);
    window.setTimeout(() => {
      onTuneEcho(uid);
      setRevealStep(3);
      setRollingUid(null);
    }, 420);
  };

  const toggleFusePick = (uid: string) => {
    if (equippedIds.has(uid)) return; // Guard: NEVER select equipped echoes!
    setFuseSelected((prev) => {
      if (prev.includes(uid)) return prev.filter((id) => id !== uid);
      if (prev.length >= 5) return prev;
      return [...prev, uid];
    });
  };

  const quickSelectFiveIdle = () => {
    const sorted = [...idleEchoes].sort((a, b) => a.cost - b.cost || (a.rarity === 'blue' ? -1 : 1));
    setFuseSelected(sorted.slice(0, 5).map((e) => e.uid));
  };

  const handleForge = () => {
    if (forging || fuseSelected.length !== 5) return;
    setForging(true);
    setForgedEcho(null);
    onPlaySlotTick();
    window.setTimeout(() => {
      const created = onFuseEchoes(fuseSelected);
      setForgedEcho(created);
      setFuseSelected([]);
      setForging(false);
    }, 480);
  };

  const renderCardFrame = (e: EchoInstance) => {
    if (e.isDoubleCrit) {
      return 'border-[3px] border-[#eab308] bg-gradient-to-br from-[#fef08a] via-[#fbcfe8] to-[#bae6fd] ring-2 ring-[#facc15]';
    }
    return RARITY_BG[e.rarity];
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#261a24]/78 p-4">
      <div className="storybook-panel flex max-h-[92vh] w-full max-w-5xl flex-col gap-3 rounded-[32px] p-5 animate-pop-in">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-black text-ink">声骸工作台 · 12 COST 调谐与融合</h2>
            <div className="text-xs font-bold text-ink-soft">
              已用 COST：<span className="font-black text-phrolova">{costUsed} / {costMax}</span> · 调谐器：<span className="rounded bg-[#fde047] px-1.5 font-black text-ink">🔧 {tuners}</span> · 第 1 槽决定 <kbd className="rounded border border-ink bg-white px-1">Q</kbd> 主动技
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('equip')}
              className={`storybook-btn rounded-xl px-3.5 py-1.5 text-xs font-black ${tab === 'equip' ? 'bg-[#fde047]' : 'bg-cream'}`}
            >
              装配 & 调谐
            </button>
            <button
              type="button"
              onClick={() => setTab('fuse')}
              className={`storybook-btn flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-black ${tab === 'fuse' ? 'bg-[#fda4af]' : 'bg-cream'}`}
            >
              <Flame className="h-3.5 w-3.5" />5 合 1 融合炉 ({idleEchoes.length})
            </button>
            <button
              type="button"
              onClick={onAutoEquip}
              className="storybook-btn flex items-center gap-1 rounded-xl bg-gradient-to-b from-[#ffe066] to-[#f5b942] px-3 py-1.5 text-xs font-black text-ink"
            >
              <Wand2 className="h-3.5 w-3.5" />一键最优
            </button>
            <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-1.5">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Live Total Combat Stat Preview Bar */}
        <div className="grid grid-cols-4 gap-1.5 rounded-2xl border-2 border-ink bg-white/95 px-3 py-2 text-[11px] font-black sm:grid-cols-8">
          <div className="text-center"><div className="text-[9px] text-ink-soft">暴击率</div><div className="text-phrolova">{heroStats.critRate}%</div></div>
          <div className="text-center"><div className="text-[9px] text-ink-soft">暴击伤害</div><div className="text-[#d97706]">{heroStats.critDmg}%</div></div>
          <div className="text-center"><div className="text-[9px] text-ink-soft">衍射伤害</div><div>{heroStats.spectroDmg}%</div></div>
          <div className="text-center"><div className="text-[9px] text-ink-soft">湮灭伤害</div><div>{heroStats.havocDmg}%</div></div>
          <div className="text-center"><div className="text-[9px] text-ink-soft">共鸣效率</div><div>{heroStats.energyRegen}%</div></div>
          <div className="text-center"><div className="text-[9px] text-ink-soft">攻击加成</div><div>+{heroStats.atkPct}%</div></div>
          <div className="text-center"><div className="text-[9px] text-ink-soft">防御力</div><div>+{heroStats.flatDef}</div></div>
          <div className="text-center"><div className="text-[9px] text-ink-soft">额外HP</div><div>+{heroStats.bonusHp}</div></div>
        </div>

        {/* Tune Result Feedback Toast (Phoebe Starry Cheer vs Phrolova Dark-Line Roast!) */}
        {lastTuneFeedback && (
          <div
            key={lastTuneFeedback.id}
            className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-1.5 text-xs font-black animate-pop-in ${
              lastTuneFeedback.kind === 'double_crit'
                ? 'border-[#ca8a04] bg-gradient-to-r from-[#fef08a] via-[#fbcfe8] to-[#bae6fd] text-ink'
                : lastTuneFeedback.kind === 'bad'
                  ? 'border-[#dc2626] bg-[#fee2e2] text-[#7f1d1d]'
                  : 'border-ink bg-white text-ink'
            }`}
          >
            <img
              src={getEmoteUrl(lastTuneFeedback.kind === 'bad' ? 'phrolova' : 'phoebe', lastTuneFeedback.kind === 'double_crit' ? 1 : lastTuneFeedback.kind === 'bad' ? 1 : 0)}
              alt=""
              className="h-10 w-10 object-contain"
            />
            <span>{lastTuneFeedback.kind === 'double_crit' ? '🎉 双暴极品!! ' : lastTuneFeedback.kind === 'bad' ? '💀 歪词条警告: ' : ''}{lastTuneFeedback.text}</span>
          </div>
        )}

        {tab === 'equip' ? (
          <>
            {/* 5 Equipped Slots */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[0, 1, 2, 3, 4].map((slotIdx) => {
                const e = equipped[slotIdx];
                if (!e) {
                  return (
                    <div key={slotIdx} className="flex h-40 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink/40 bg-cream/60 text-xs font-bold text-ink-soft">
                      <span>{slotIdx === 0 ? '主声骸槽 (Q)' : `副槽 ${slotIdx + 1}`}</span>
                    </div>
                  );
                }
                const def = ECHO_DEFS[e.id];
                const isRolling = rollingUid === e.uid;
                const canTune = e.rarity === 'gold' && (!e.subStats || e.subStats.length < 3) && tuners > 0;
                return (
                  <div key={e.uid} className={`relative flex flex-col items-center rounded-2xl border-[2.5px] p-2 text-center ${renderCardFrame(e)}`}>
                    <span className="absolute left-1.5 top-1 rounded bg-ink px-1.5 text-[9px] font-black text-white">{slotIdx === 0 ? '主Q' : `${e.cost}C`}</span>
                    {e.isDoubleCrit && <span className="absolute right-1 top-1 rounded bg-[#dc2626] px-1 text-[8px] font-black text-white">双暴!</span>}
                    {!e.isDoubleCrit && e.shiny && <span className="absolute right-1 top-1 text-xs">🌈</span>}
                    <img src={getEchoUrl(e.id)} alt={def.name} className="mt-2 h-12 w-12 object-contain" />
                    <div className="truncate text-[11px] font-black">{def.name}</div>
                    <div className="text-[10px] font-bold text-phrolova">{STAT_LABELS[e.mainStat]} +{e.mainVal}%</div>
                    {isRolling ? (
                      <div className="mt-1 text-[9px] font-black text-[#d97706]">🎰 调谐滚动中({revealStep}/3)...</div>
                    ) : e.subStats ? (
                      <div className="mt-1 flex w-full flex-col gap-0.5 text-[9px] font-bold">
                        {e.subStats.map((s, si) => (
                          <div key={si} className={`flex justify-between rounded px-1 ${s.kind === 'critRate' || s.kind === 'critDmg' ? 'bg-[#fde047]/80 font-black' : s.kind === 'flatDef' || s.kind === 'flatHp' ? 'bg-[#fecaca]/80 text-[#991b1b]' : 'bg-white/70'}`}>
                            <span>{SUBSTAT_LABELS[s.kind]}</span>
                            <span>+{s.val}{s.isPercent ? '%' : ''}</span>
                          </div>
                        ))}
                      </div>
                    ) : canTune ? (
                      <button type="button" onClick={() => handleTune(e.uid)} className="storybook-btn mt-1 rounded-lg bg-[#fde047] px-2 py-0.5 text-[9px] font-black">
                        🔧 调谐(1)
                      </button>
                    ) : null}
                    <div className="mt-1.5 flex gap-1">
                      {slotIdx > 0 && (
                        <button type="button" onClick={() => onPromoteMain(e.uid)} className="rounded border border-ink bg-[#fde047] px-1.5 py-0.5 text-[9px] font-black">设主</button>
                      )}
                      <button type="button" onClick={() => onToggleEquip(e.uid)} className="rounded border border-ink bg-white px-1.5 py-0.5 text-[9px] font-black">卸下</button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sonata Set Bonuses */}
            <div className="flex flex-wrap gap-1.5">
              {activeSonatas.map((s) => (
                <div key={s.id} className="rounded-xl border-2 border-ink bg-white px-2.5 py-1 text-[10px] font-black">
                  <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.name} ({s.count}/5)
                  {s.twoPc && <span className="ml-1 rounded bg-[#dcfce7] px-1 text-[#166534]">2件✓</span>}
                  {s.fivePc && <span className="ml-1 rounded bg-[#fef08a] px-1 text-[#854d0e]">5件✓</span>}
                </div>
              ))}
            </div>

            {/* Inventory Grid */}
            <div className="storybook-scroll flex-1 overflow-y-auto pr-1">
              <div className="mb-1 flex items-center gap-1 text-xs font-black text-ink-soft">
                <Sparkles className="h-3.5 w-3.5 text-[#d97706]" />声骸背包（{inventory.length} 枚 · 金色可点🔧调谐）
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
                {inventory.map((e) => {
                  const def = ECHO_DEFS[e.id];
                  const isEq = equippedIds.has(e.uid);
                  const canTune = e.rarity === 'gold' && (!e.subStats || e.subStats.length < 3) && tuners > 0;
                  return (
                    <div key={e.uid} className={`flex flex-col items-center rounded-2xl border-2 p-2 text-center ${renderCardFrame(e)} ${isEq ? 'ring-2 ring-[#e11d48]' : ''}`}>
                      <div className="flex w-full justify-between text-[9px] font-black">
                        <span>{e.cost}C {e.shiny ? '🌈' : ''}</span>
                        <span>{e.isDoubleCrit ? '双暴!' : isEq ? '已装' : ''}</span>
                      </div>
                      <img src={getEchoUrl(e.id)} alt={def.name} className="h-11 w-11 object-contain" />
                      <div className="truncate text-[11px] font-black">{def.name}</div>
                      <div className="text-[10px] font-bold text-ink-soft">{STAT_LABELS[e.mainStat]} +{e.mainVal}%</div>
                      {e.subStats && (
                        <div className="mt-0.5 text-[8px] font-bold text-ink-soft">
                          {e.subStats.map((s) => `${SUBSTAT_LABELS[s.kind]}+${s.val}${s.isPercent ? '%' : ''}`).join(' · ')}
                        </div>
                      )}
                      <div className="mt-1 flex gap-1">
                        <button type="button" onClick={() => onToggleEquip(e.uid)} className="rounded border border-ink bg-white px-1.5 py-0.5 text-[9px] font-black">
                          {isEq ? '卸下' : '装配'}
                        </button>
                        {canTune && (
                          <button type="button" onClick={() => handleTune(e.uid)} disabled={rollingUid !== null} className="rounded border border-ink bg-[#fde047] px-1.5 py-0.5 text-[9px] font-black">
                            🔧调谐
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          /* 5-to-1 Echo Fusion Furnace Tab! */
          <div className="flex flex-1 flex-col gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-gradient-to-r from-[#fef9c3] to-[#ffe4e6] p-3">
              <div className="text-xs font-black text-ink">
                🔥 5 合 1 声骸融合炉：投入 5 枚<strong>未装备</strong>的闲置声骸 → 熔炼出 1 枚高阶新声骸（<strong>55% 4C Boss · 22% 异相闪光!</strong>）
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={quickSelectFiveIdle} className="storybook-btn rounded-xl bg-white px-3 py-1.5 text-xs font-black">
                  一键选 5 闲置
                </button>
                <button
                  type="button"
                  disabled={fuseSelected.length !== 5 || forging}
                  onClick={handleForge}
                  className="storybook-btn rounded-xl bg-gradient-to-r from-[#f97316] to-[#e11d48] px-4 py-1.5 text-xs font-black text-white disabled:opacity-45"
                >
                  {forging ? '熔炼聚能中...' : `立即融合 (${fuseSelected.length}/5)`}
                </button>
              </div>
            </div>

            {forgedEcho && (
              <div className="flex items-center justify-center gap-3 rounded-2xl border-[3px] border-[#ca8a04] bg-[#fef9c3] p-3 animate-pop-in">
                <img src={getEchoUrl(forgedEcho.id)} alt="" className="h-16 w-16 object-contain" />
                <div>
                  <div className="text-sm font-black text-phrolova">✨ 熔炼成功！{forgedEcho.shiny ? '🌈 异相 · ' : ''}{ECHO_DEFS[forgedEcho.id].name} ({forgedEcho.cost}C)</div>
                  <div className="text-xs font-bold text-ink">{STAT_LABELS[forgedEcho.mainStat]} +{forgedEcho.mainVal}% · {SONATA_DEFS[forgedEcho.sonata].name}</div>
                </div>
              </div>
            )}

            <div className="storybook-scroll flex-1 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
                {inventory.map((e) => {
                  const def = ECHO_DEFS[e.id];
                  const isEq = equippedIds.has(e.uid);
                  const picked = fuseSelected.includes(e.uid);
                  return (
                    <button
                      key={e.uid}
                      type="button"
                      disabled={isEq}
                      onClick={() => toggleFusePick(e.uid)}
                      className={`relative flex flex-col items-center rounded-2xl border-2 p-2 text-center transition ${
                        isEq
                          ? 'cursor-not-allowed border-ink/25 bg-gray-200/80 opacity-55'
                          : picked
                            ? 'border-[#e11d48] bg-[#ffe4e6] ring-2 ring-[#f43f5e]'
                            : renderCardFrame(e)
                      }`}
                    >
                      {isEq && (
                        <span className="absolute right-1 top-1 flex items-center gap-0.5 rounded bg-ink px-1 text-[8px] font-black text-white">
                          <Lock className="h-2.5 w-2.5" />已装
                        </span>
                      )}
                      {picked && <span className="absolute left-1 top-1 rounded bg-[#e11d48] px-1 text-[8px] font-black text-white">已选</span>}
                      <img src={getEchoUrl(e.id)} alt={def.name} className="h-11 w-11 object-contain" />
                      <div className="truncate text-[11px] font-black">{def.name}</div>
                      <div className="text-[10px] font-bold text-ink-soft">{e.cost}C · {STAT_LABELS[e.mainStat]}+{e.mainVal}%</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
