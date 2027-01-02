import React, { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import { getSkinUrl, getWeaponUrl } from '../engine/AssetLoader';
import { SKIN_DEFS, performGachaPulls, type GachaBanner } from '../game/GachaDataBank';
import type { GachaPullResult, MetaSave, SkinId, WeaponId } from '../game/types';

interface GachaModalProps {
  save: MetaSave;
  onUpdateSave: (next: MetaSave) => void;
  onClaimGift: () => void;
  onClose: () => void;
}

export const GachaModal: React.FC<GachaModalProps> = ({ save, onUpdateSave, onClaimGift, onClose }) => {
  const [banner, setBanner] = useState<GachaBanner>('combined');
  const [animating, setAnimating] = useState(false);
  const [highest, setHighest] = useState<4 | 5>(4);
  const [results, setResults] = useState<GachaPullResult[] | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopAnim = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAnimating(false);
  };

  useEffect(() => () => stopAnim(), []);

  useEffect(() => {
    if (!animating || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const start = performance.now();
    const isGold = highest === 5;
    const color = isGold ? '#fde047' : '#c084fc';
    const subColor = isGold ? '#fb923c' : '#818cf8';

    const loop = (now: number) => {
      const t = Math.min(1, (now - start) / 1400);
      ctx.fillStyle = '#0f0c20';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 42; i++) {
        ctx.globalAlpha = 0.25 + ((i * 19 + Math.floor(now * 0.01)) % 7) * 0.1;
        ctx.fillRect((i * 173) % canvas.width, (i * 97) % canvas.height, 2, 2);
      }
      ctx.globalAlpha = 1;

      if (t < 0.72) {
        const p = t / 0.72;
        const x = canvas.width * (0.1 + p * 0.42);
        const y = canvas.height * (0.12 + p * 0.38);
        ctx.strokeStyle = subColor;
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - 160, y - 140);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.strokeStyle = color;
        ctx.lineWidth = 10;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, isGold ? 16 : 12, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const bt = (t - 0.72) / 0.28;
        const cx = canvas.width * 0.52;
        const cy = canvas.height * 0.5;
        ctx.strokeStyle = color;
        ctx.globalAlpha = 1 - bt;
        ctx.lineWidth = 12 * (1 - bt) + 2;
        ctx.beginPath();
        ctx.arc(cx, cy, bt * 260, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const dist = 30 + bt * 220;
          ctx.fillStyle = k % 2 === 0 ? color : '#ffffff';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 5 * (1 - bt) + 1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (t < 1) rafRef.current = requestAnimationFrame(loop);
      else stopAnim();
    };
    rafRef.current = requestAnimationFrame(loop);
  }, [animating, highest]);

  const handlePull = (count: 1 | 10) => {
    const res = performGachaPulls(save, count, banner);
    if (res.results.length === 0) return;
    onUpdateSave(res.nextSave);
    setHighest(res.highestRarity);
    setResults(res.results);
    setAnimating(true);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-[#140e24]/85 p-4">
      <div className="storybook-panel flex max-h-[92vh] w-full max-w-5xl flex-col gap-3 rounded-[32px] p-5 animate-pop-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-black text-ink">🌠 星声唤取工坊（8 把专属武器 &amp; 16 套立绘涂装 · 含赞妮 / 守岸人）</h2>
            <div className="text-xs font-bold text-ink-soft">
              持有星声：<span className="font-black text-[#d97706]">⭐ {save.astrite}</span> · 距 4★ 保底 <span className="font-black text-[#9333ea]">{Math.max(1, 10 - save.pity4)}</span> 抽 · 距 5★ 硬保底 <span className="font-black text-[#dc2626]">{Math.max(1, 30 - save.pity5)}</span> 抽 · 累计 {save.totalPulls} 抽
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!save.v31GiftClaimed && (
              <button type="button" onClick={onClaimGift} className="storybook-btn flex animate-pulse items-center gap-1 rounded-xl bg-gradient-to-r from-[#facc15] to-[#fb923c] px-3 py-1.5 text-xs font-black text-ink">
                <Gift className="h-4 w-4" />领取 3200 星声贺礼
              </button>
            )}
            <button type="button" onClick={() => { stopAnim(); onClose(); }} className="storybook-btn rounded-xl bg-cream p-1.5"><X className="h-5 w-5" /></button>
          </div>
        </div>

        {/* 3 Banner Tabs */}
        <div className="flex gap-2">
          {(
            [
              { id: 'combined', label: '综合典藏池（武器+涂装）' },
              { id: 'weapon', label: '武器共鸣池（6把专武 UP）' },
              { id: 'skin', label: '限定涂装池（6套高定礼服）' },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => { setBanner(b.id); setResults(null); }}
              className={`storybook-btn flex-1 rounded-xl py-1.5 text-xs font-black ${banner === b.id ? 'bg-[#fde047]' : 'bg-cream'}`}
            >
              {b.label}
            </button>
          ))}
        </div>

        {/* Meteor Canvas Animation or Results */}
        {animating ? (
          <div className="relative overflow-hidden rounded-2xl border-[3px] border-ink bg-[#0f0c20]">
            <canvas ref={canvasRef} width={880} height={330} className="block w-full" />
            <button type="button" onClick={stopAnim} className="storybook-btn absolute right-3 top-3 rounded-xl bg-white/95 px-3 py-1 text-xs font-black">
              跳过动画
            </button>
          </div>
        ) : results ? (
          <div className="storybook-scroll grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto rounded-2xl border-2 border-ink bg-[#1e1633] p-3 sm:grid-cols-5">
            {results.map((r, i) => {
              const is5 = r.rarity === 5;
              const imgUrl = r.kind === 'weapon' ? getWeaponUrl(r.id as WeaponId) : getSkinUrl(r.id as SkinId);
              const sub = r.kind === 'skin'
                ? r.wavebandCount
                  ? `重复转化 → +${r.wavebandCount} 共鸣波段!`
                  : `${SKIN_DEFS[r.id as SkinId].tag} · 全身涂装`
                : r.overflowAstrite
                  ? `R5溢出 +${r.overflowAstrite}⭐${r.wavebandCount ? ` +${r.wavebandCount}波段` : ''}`
                  : `精炼 R${r.refineLevel}${r.wavebandCount ? ` · +${r.wavebandCount}共鸣波段` : ''}`;
              return (
                <div key={i} className={`flex flex-col items-center justify-between rounded-2xl border-[3px] p-2 text-center ${is5 ? 'border-[#facc15] bg-gradient-to-b from-[#fef08a] to-[#fde68a]' : 'border-[#a855f7] bg-[#f3e8ff]'}`}>
                  <div className="flex w-full justify-between text-[9px] font-black">
                    <span className={is5 ? 'text-[#b45309]' : 'text-[#6b21a8]'}>{is5 ? '★★★★★' : '★★★★'}</span>
                    {r.isNew && <span className="rounded bg-[#dc2626] px-1 text-white">NEW</span>}
                  </div>
                  <img src={imgUrl} alt={r.name} className={`my-1 object-contain ${r.kind === 'skin' ? 'h-24 w-20' : 'h-20 w-20'}`} />
                  <div>
                    <div className="text-xs font-black text-ink">{r.name}</div>
                    <div className="mt-0.5 text-[10px] font-bold text-ink-soft">{sub}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex h-64 items-center justify-between gap-4 rounded-2xl border-2 border-ink bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#4c1d3d] px-6 text-white">
            <img src={getSkinUrl(banner === 'weapon' ? 'phoebe_default' : 'phoebe_sacred_praise')} alt="" className="hidden h-56 w-auto object-contain sm:block" />
            <div className="flex flex-1 flex-col items-center text-center">
              <Sparkles className="h-9 w-9 text-[#fde047]" />
              <div className="mt-2 text-lg font-black">
                {banner === 'weapon' ? '武器共鸣池 · 10抽必出四星 / 30抽硬保底五星' : banner === 'skin' ? '限定涂装池 · 精选 6 套高定礼服 UP' : '综合典藏池 · 6 把专武 & 6 套限定涂装'}
              </div>
              <div className="mt-2 flex items-center gap-3">
                <img src={getWeaponUrl('luminous_hymn')} alt="和光回唱" className="h-16 w-16 object-contain" />
                <img src={getWeaponUrl('radiant_bbq_skewer')} alt="圣光烤串神签" className="h-16 w-16 object-contain" />
                <img src={getWeaponUrl('lethean_elegy')} alt="幽冥的忘忧章" className="h-16 w-16 object-contain" />
                <img src={getWeaponUrl('stringmaster')} alt="掣傀之手" className="h-16 w-16 object-contain" />
              </div>
            </div>
            <img src={getSkinUrl(banner === 'weapon' ? 'phrolova_default' : 'phrolova_white_symphony')} alt="" className="hidden h-56 w-auto object-contain sm:block" />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button type="button" disabled={save.astrite < 160 || animating} onClick={() => handlePull(1)} className="storybook-btn rounded-2xl bg-[#dbeafe] py-3 text-sm font-black disabled:opacity-45">
            单抽一次（160 ⭐）
          </button>
          <button type="button" disabled={save.astrite < 1600 || animating} onClick={() => handlePull(10)} className="storybook-btn rounded-2xl bg-gradient-to-r from-[#facc15] via-[#f59e0b] to-[#fb7185] py-3 text-sm font-black text-ink disabled:opacity-45">
            唤取十连（1600 ⭐）
          </button>
        </div>
      </div>
    </div>
  );
};
