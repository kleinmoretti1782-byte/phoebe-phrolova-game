import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Backpack, Coins, Compass, LogOut, ZoomIn, ZoomOut } from 'lucide-react';
import { getEchoUrl, getEmoteUrl } from '../engine/AssetLoader';
import { getBossDef } from '../game/BossRegistry';
import type { IllusiveHudState } from '../game/types';
import { ILLUSIVE_NODE_META, type IllusiveMapNode } from '../modes/IllusiveMapGenerator';
import { ILLUSIVE_RELIC_MAP } from '../modes/IllusiveRelics';

interface IllusiveMapModalProps {
  illusive: IllusiveHudState;
  hp: number;
  maxHp: number;
  coopActive: boolean;
  onSelectNode: (nodeId: string) => void;
  onSuspendExit: () => void;
}

const COL_GAP = 114;
const MAP_PAD_X = 70;
const MAP_H = 310;

function nodePos(node: IllusiveMapNode): { x: number; y: number } {
  const x = MAP_PAD_X + (node.floor - 1) * COL_GAP;
  if (node.laneCount === 1) return { x, y: MAP_H / 2 };
  const span = MAP_H - 96;
  const y = 48 + (node.lane / (node.laneCount - 1)) * span;
  return { x, y };
}

export const IllusiveMapModal: React.FC<IllusiveMapModalProps> = ({
  illusive,
  hp,
  maxHp,
  coopActive,
  onSelectNode,
  onSuspendExit,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showBuild, setShowBuild] = useState(false);

  const nodeById = useMemo(() => {
    const m = new Map<string, IllusiveMapNode>();
    for (const n of illusive.nodes) m.set(n.id, n);
    return m;
  }, [illusive.nodes]);

  const reachableSet = useMemo(() => new Set(illusive.reachableNodeIds), [illusive.reachableNodeIds]);
  const visitedSet = useMemo(() => new Set(illusive.visitedNodeIds), [illusive.visitedNodeIds]);

  const mapW = MAP_PAD_X * 2 + 14 * COL_GAP;

  // Auto-scroll smoothly toward the next reachable floor column
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetFloor = Math.min(15, Math.max(1, illusive.floor + 1));
    const targetX = (MAP_PAD_X + (targetFloor - 1) * COL_GAP) * zoom - el.clientWidth * 0.35;
    el.scrollTo({ left: Math.max(0, targetX), behavior: 'smooth' });
  }, [illusive.floor, zoom]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && scrollRef.current) {
      scrollRef.current.scrollLeft += e.deltaY;
    }
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#1c1324]/85 p-2 sm:p-4">
      <div className="storybook-panel picnic-stripe flex max-h-[92vh] w-full max-w-6xl flex-col gap-2.5 rounded-[28px] p-3.5 sm:p-5 animate-pop-in">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-ink bg-[#e9d5ff]">
              <Compass className="h-5 w-5 text-[#6b21a8]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-base font-black text-ink sm:text-xl">🌌 深坠异想奇境 · 15 层分支远征</h2>
                <span className="rounded-full border border-ink bg-[#fde047] px-2 py-0.5 text-[10px] font-black">
                  进度 {illusive.floor}/15 层
                </span>
                {coopActive && (
                  <span className="rounded-full border border-ink bg-[#dc2626] px-2.5 py-0.5 text-[10px] font-black text-white">
                    🤝 2P 投票选路 ({Math.ceil(illusive.voteTimerSec)}s · 平局听房主)
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-black text-ink-soft">
                <span className="text-[#dc2626]">❤ {hp}/{maxHp}</span>
                <span className="flex items-center gap-0.5 text-[#b45309]"><Coins className="h-3.5 w-3.5" />{illusive.coins} 奇境币</span>
                <span>遗物 {illusive.relics.length} 枚</span>
                {illusive.bonusAtkPct > 0 && <span className="text-[#ea580c]">额外攻 +{Math.round(illusive.bonusAtkPct * 100)}%</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              className="storybook-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white p-2"
              title="缩小地图"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.15).toFixed(2))))}
              className="storybook-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white p-2"
              title="放大地图"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowBuild((v) => !v)}
              className={`storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black ${showBuild ? 'bg-[#fde047]' : 'bg-[#f3e8ff]'}`}
            >
              <Backpack className="h-4 w-4" />当前构筑 ({illusive.relics.length})
            </button>
            <button
              type="button"
              onClick={onSuspendExit}
              className="storybook-btn flex min-h-[40px] items-center gap-1 rounded-xl bg-[#fee2e2] px-3 py-1.5 text-xs font-black text-[#991b1b]"
            >
              <LogOut className="h-4 w-4" />{coopActive ? '退出' : '暂离并保存'}
            </button>
          </div>
        </div>

        {/* Collapsible Build Inspector */}
        {showBuild && (
          <div className="rounded-2xl border-2 border-ink bg-white/95 p-2.5">
            {illusive.relics.length === 0 ? (
              <div className="text-center text-xs font-bold text-ink-soft">尚未收集异想遗物 · 点击第 1 层发光节点开启远征！</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {illusive.relics.map((owned) => {
                  const def = ILLUSIVE_RELIC_MAP[owned.id];
                  if (!def) return null;
                  return (
                    <div
                      key={owned.id}
                      title={def.desc}
                      className={`flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[10px] font-black ${
                        def.rarity === 'gold'
                          ? 'border-[#ca8a04] bg-[#fef9c3]'
                          : def.rarity === 'curse'
                            ? 'border-[#991b1b] bg-[#fee2e2] text-[#991b1b]'
                            : 'border-[#7c3aed] bg-[#f3e8ff]'
                      }`}
                    >
                      <span>{def.icon}</span>
                      <span>{def.name}</span>
                      {def.maxLevel > 1 && <span className="rounded bg-white px-1 text-[9px]">Lv.{owned.level}</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Horizontal Scrollable 15-Floor Branching DAG Map */}
        <div
          ref={scrollRef}
          onWheel={handleWheel}
          className="storybook-scroll relative flex-1 overflow-x-auto overflow-y-hidden rounded-2xl border-2 border-ink bg-gradient-to-r from-[#fffcf2] via-[#f8f3ff] to-[#fef2f2] p-2"
          style={{ touchAction: 'pan-x' }}
        >
          <div
            className="relative"
            style={{
              width: mapW * zoom,
              height: (MAP_H + 34) * zoom,
            }}
          >
            <div
              className="origin-top-left"
              style={{
                width: mapW,
                height: MAP_H + 34,
                transform: `scale(${zoom})`,
              }}
            >
              {/* Floor Column Headers */}
              {Array.from({ length: 15 }, (_, idx) => {
                const fl = idx + 1;
                const isNext = fl === illusive.floor + 1;
                return (
                  <div
                    key={fl}
                    className={`absolute top-1 -translate-x-1/2 rounded-full px-2 py-0.5 text-[10px] font-black ${
                      fl === 8 || fl === 15
                        ? 'bg-[#dc2626] text-white'
                        : isNext
                          ? 'bg-[#fde047] text-ink ring-1 ring-ink'
                          : 'bg-white/80 text-ink-soft'
                    }`}
                    style={{ left: MAP_PAD_X + idx * COL_GAP }}
                  >
                    {fl === 8 ? '8F 中继Boss' : fl === 15 ? '15F 关底' : `${fl}F`}
                  </div>
                );
              })}

              {/* SVG Connecting Branch Edges */}
              <svg width={mapW} height={MAP_H} className="pointer-events-none absolute left-0 top-[26px]">
                {illusive.nodes.map((node) => {
                  const p1 = nodePos(node);
                  return node.nextIds.map((nid) => {
                    const target = nodeById.get(nid);
                    if (!target) return null;
                    const p2 = nodePos(target);
                    const traversed = visitedSet.has(node.id) && visitedSet.has(nid);
                    const activeNext = node.id === illusive.currentNodeId && reachableSet.has(nid);
                    return (
                      <line
                        key={`${node.id}-${nid}`}
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={traversed ? '#eab308' : activeNext ? '#e11d48' : 'rgba(77,54,44,0.28)'}
                        strokeWidth={traversed ? 5 : activeNext ? 4.5 : 2.5}
                        strokeDasharray={traversed || activeNext ? undefined : '6 5'}
                      />
                    );
                  });
                })}
              </svg>

              {/* Interactive Branching Nodes (>= 52x52px touch friendly!) */}
              {illusive.nodes.map((node) => {
                const pos = nodePos(node);
                const meta = ILLUSIVE_NODE_META[node.kind];
                const isReachable = reachableSet.has(node.id);
                const isVisited = visitedSet.has(node.id);
                const isCurrent = node.id === illusive.currentNodeId;
                const p1Voted = illusive.voteP1 === node.id;
                const p2Voted = illusive.voteP2 === node.id;
                const bossDef = node.bossId ? getBossDef(node.bossId) : null;
                const sizeClass = node.kind === 'mid_boss' || node.kind === 'final_boss' ? 'h-[66px] w-[66px]' : 'h-[54px] w-[54px]';

                return (
                  <button
                    key={node.id}
                    type="button"
                    disabled={!isReachable}
                    onClick={() => onSelectNode(node.id)}
                    title={`${node.floor}F ${meta.label}${bossDef ? ` · ${bossDef.name}` : ''}：${meta.desc}`}
                    style={{
                      left: pos.x,
                      top: pos.y + 26,
                      backgroundColor: meta.bg,
                      borderColor: isReachable ? '#e11d48' : isVisited ? '#ca8a04' : meta.border,
                    }}
                    className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-2xl border-[3px] shadow-sm transition ${sizeClass} ${
                      isReachable
                        ? 'z-20 scale-110 cursor-pointer ring-4 ring-[#fde047] animate-pulse hover:scale-120'
                        : isCurrent
                          ? 'z-10 ring-4 ring-[#22c55e]'
                          : isVisited
                            ? 'opacity-80'
                            : 'opacity-60'
                    }`}
                  >
                    {bossDef ? (
                      <img src={getEchoUrl(bossDef.id)} alt={bossDef.name} className="h-10 w-10 object-contain" />
                    ) : (
                      <span className="text-xl leading-none">{meta.icon}</span>
                    )}
                    <span className="mt-0.5 text-[9px] font-black leading-none text-ink">
                      {bossDef ? bossDef.name.slice(0, 4) : meta.shortLabel}
                    </span>

                    {isVisited && !isCurrent && (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-ink bg-[#4ade80] text-[9px] font-black text-[#14532d]">✓</span>
                    )}

                    {(p1Voted || p2Voted) && coopActive && (
                      <div className="absolute -bottom-3 flex items-center gap-0.5">
                        {p1Voted && (
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-ink bg-[#0284c7] px-1 text-[8px] font-black text-white">
                            {illusive.p1Char && <img src={getEmoteUrl(illusive.p1Char, 0)} alt="" className="h-3 w-3 object-contain" />}P1
                          </span>
                        )}
                        {p2Voted && (
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-ink bg-[#db2777] px-1 text-[8px] font-black text-white">
                            {illusive.p2Char && <img src={getEmoteUrl(illusive.p2Char, 0)} alt="" className="h-3 w-3 object-contain" />}P2
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-black text-ink-soft">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['combat', 'elite_red120', 'event', 'market', 'camp', 'final_boss'] as const).map((k) => {
              const m = ILLUSIVE_NODE_META[k];
              return (
                <span key={k} className="inline-flex items-center gap-1 rounded-lg border border-ink/40 px-1.5 py-0.5" style={{ backgroundColor: m.bg }}>
                  <span>{m.icon}</span><span>{m.shortLabel}</span>
                </span>
              );
            })}
          </div>
          <span>滚轮 / 拖拽横向浏览 15 层路线 · 点击发光脉冲节点出发！</span>
        </div>
      </div>
    </div>
  );
};
