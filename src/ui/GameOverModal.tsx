import React, { useState } from 'react';
import { Check, Copy, Home, Image as ImageIcon, Infinity as InfinityIcon, RotateCcw } from 'lucide-react';
import { getEmoteUrl } from '../engine/AssetLoader';
import type { RunSummary } from '../game/types';

interface GameOverModalProps {
  summary: RunSummary;
  onOpenPoster: () => void;
  onContinueEndless: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  onOpenPoster,
  onContinueEndless,
  onRestart,
  onMenu,
}) => {
  const [copied, setCopied] = useState(false);
  const totalDmg = Math.max(1, summary.phoebeDamage + summary.phrolovaDamage + summary.tetherDamage);
  const pPct = Math.round((summary.phoebeDamage / totalDmg) * 100);
  const tPct = Math.round((summary.tetherDamage / totalDmg) * 100);
  const rPct = Math.max(0, 100 - pPct - tPct);

  const handleCopy = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', summary.seed);
    url.searchParams.set('mode', 'challenge');
    void navigator.clipboard?.writeText(url.toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#3b2820]/50 p-4 backdrop-blur-sm">
      <div className="storybook-panel picnic-stripe flex max-h-[92vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-[32px] p-5 md:p-6 animate-pop-in">
        <div className="flex flex-col items-center text-center">
          <div className={`rounded-full border-2 border-ink px-4 py-0.5 text-xs font-black ${summary.despairEmblem ? 'bg-gradient-to-r from-[#fde047] via-[#fbbf24] to-[#fde047] text-ink shadow-md' : summary.victory ? 'bg-[#fde047]' : 'bg-[#fecdd3] text-phrolova'}`}>
            {summary.despairEmblem
              ? '👑 终末绝望 · 专属金色徽章授予！ 👑'
              : summary.victory
                ? '✦ 大获全胜 · 演出圆满落幕！ ✦'
                : '中场翻车 · 烤串差点糊了！'}
          </div>
          <h2 className="mt-2 text-2xl font-black text-ink md:text-3xl">「{summary.title}」</h2>
          <div className="mt-1 text-xs font-black text-phrolova">
            最佳华丽度 {summary.bestStyleRank} · 画圈 {summary.lassoCount} · 弹反 {summary.parryCount} · 弹弓 {summary.slingshotHits} · 斩杀 {summary.executeCount}
          </div>
        </div>

        {/* Emotes & Commentary */}
        <div className="flex items-center justify-center gap-4">
          <div className="h-24 w-24 overflow-hidden rounded-2xl border-2 border-ink bg-[#e0ecff] p-1">
            <img src={getEmoteUrl('phoebe', summary.phoebeEmote)} alt="菲比" className="h-full w-full object-contain" />
          </div>
          <p className="max-w-xs rounded-2xl border-2 border-ink bg-white px-3.5 py-2 text-xs font-black leading-relaxed text-ink">
            {summary.commentary}
          </p>
          <div className="h-24 w-24 overflow-hidden rounded-2xl border-2 border-ink bg-[#fce7f3] p-1">
            <img src={getEmoteUrl('phrolova', summary.phrolovaEmote)} alt="弗诺诺" className="h-full w-full object-contain" />
          </div>
        </div>

        {/* Key Stats */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { label: '存活时长', val: fmtTime(summary.survivalSec), sub: `Lv.${summary.level}` },
            { label: '击杀总数', val: String(summary.kills), sub: `🎫 +${summary.ticketsEarned}` },
            { label: 'Perfect 率', val: `${summary.perfectRate}%`, sub: `连击 ${summary.maxCombo}` },
            { label: '协奏/拽回', val: `${summary.overdriveCount}/${summary.yankCount}`, sub: `种子 ${summary.seed}` },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border-2 border-ink bg-white p-2.5 text-center">
              <div className="text-[11px] font-bold text-ink-soft">{s.label}</div>
              <div className="text-xl font-black text-phrolova">{s.val}</div>
              <div className="truncate text-[10px] font-bold text-ink-soft">{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Damage Share Bar */}
        <div className="rounded-2xl border-2 border-ink bg-white p-3">
          <div className="mb-1.5 flex justify-between text-xs font-black">
            <span className="text-[#3b6fd4]">菲比 {pPct}%</span>
            <span className="text-[#b45309]">共鸣弦 {tPct}%</span>
            <span className="text-phrolova">弗诺诺 {rPct}%</span>
          </div>
          <div className="flex h-4 w-full overflow-hidden rounded-full border-2 border-ink">
            <div className="bg-phoebe" style={{ width: `${pPct}%` }} />
            <div className="bg-[#f5b942]" style={{ width: `${tPct}%` }} />
            <div className="bg-phrolova" style={{ width: `${rPct}%` }} />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onOpenPoster}
            className="storybook-btn flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#ffe066] to-[#f5b942] px-4 py-3 text-sm font-black text-ink"
          >
            <ImageIcon className="h-4 w-4" />
            生成炫耀战绩海报
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="storybook-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#fce7f3] px-4 py-3 text-sm font-black text-ink"
          >
            {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            {copied ? '已复制!' : '复制挑战'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {summary.victory && !summary.endless && (
            <button
              type="button"
              onClick={onContinueEndless}
              className="storybook-btn flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#c084fc] to-[#9333ea] py-2.5 text-sm font-black text-white"
            >
              <InfinityIcon className="h-4 w-4" />
              继续无尽加班模式
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="storybook-btn flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#dbeafe] py-2.5 text-sm font-black text-ink"
          >
            <RotateCcw className="h-4 w-4" />
            再来一局
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="storybook-btn flex items-center justify-center gap-1.5 rounded-2xl bg-cream px-5 py-2.5 text-sm font-black text-ink"
          >
            <Home className="h-4 w-4" />
            主菜单
          </button>
        </div>
      </div>
    </div>
  );
};
