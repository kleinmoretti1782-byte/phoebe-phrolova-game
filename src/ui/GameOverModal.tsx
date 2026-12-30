import React, { useState } from 'react';
import { Check, Copy, Home, Image as ImageIcon, Infinity as InfinityIcon, RotateCcw } from 'lucide-react';
import { getEchoUrl, getEmoteUrl } from '../engine/AssetLoader';
import { ECHO_DEFS } from '../game/EchoSystem';
import type { RunSummary } from '../game/types';

interface GameOverModalProps {
  summary: RunSummary;
  onOpenPoster: () => void;
  onContinueEndless: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ summary, onOpenPoster, onContinueEndless, onRestart, onMenu }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', summary.seed);
    url.searchParams.set('mode', 'challenge');
    void navigator.clipboard?.writeText(url.toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#281b28]/60 p-4 backdrop-blur-sm">
      <div className="storybook-panel picnic-stripe flex max-h-[92vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-[32px] p-5 md:p-6 animate-pop-in">
        <div className="flex flex-col items-center text-center">
          <div className="flex flex-wrap justify-center gap-1.5">
            <span className={`rounded-full border-2 border-ink px-4 py-0.5 text-xs font-black ${summary.hologramEmblem ? 'bg-[#fde047]' : summary.victory ? 'bg-[#dcfce7]' : 'bg-[#fecdd3] text-phrolova'}`}>
              {summary.hologramEmblem ? '👑 终末全息6通关金章 👑' : summary.victory ? '✦ 演出圆满通关！ ✦' : '共鸣中断 · 再试一次！'}
            </span>
            {summary.redMobsKilled > 0 && <span className="rounded-full border-2 border-ink bg-[#dc2626] px-3 py-0.5 text-xs font-black text-white">☠ 屠红名战神 ×{summary.redMobsKilled}</span>}
          </div>
          <h2 className="mt-2 text-2xl font-black text-ink">「{summary.title}」</h2>
        </div>

        <div className="flex items-center justify-center gap-4">
          <img src={getEmoteUrl('phoebe', summary.phoebeEmote)} alt="" className="h-20 w-20 rounded-2xl border-2 border-ink bg-[#e0ecff] object-contain p-1" />
          <div className="rounded-2xl border-2 border-ink bg-white px-3 py-2 text-xs font-black">{summary.commentary}</div>
          <img src={getEmoteUrl('phrolova', summary.phrolovaEmote)} alt="" className="h-20 w-20 rounded-2xl border-2 border-ink bg-[#fce7f3] object-contain p-1" />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: '逆势回击', val: String(summary.parryCount) },
            { label: '极限闪避', val: String(summary.perfectDodges) },
            { label: '吸收声骸', val: `${summary.echoesAbsorbed} (${summary.shinyAbsorbed}🌈)` },
            { label: '最高评级', val: summary.bestStyleRank },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border-2 border-ink bg-white p-2 text-center">
              <div className="text-[10px] font-bold text-ink-soft">{s.label}</div>
              <div className="text-lg font-black text-phrolova">{s.val}</div>
            </div>
          ))}
        </div>

        {summary.mainEcho && (
          <div className="flex items-center justify-center gap-3 rounded-2xl border-2 border-ink bg-[#fef9c3] p-2.5 text-xs font-black">
            <img src={getEchoUrl(summary.mainEcho.id)} alt="" className="h-12 w-12 object-contain" />
            <div>
              <div>主声骸：{ECHO_DEFS[summary.mainEcho.id].name} ({summary.mainEcho.cost}C)</div>
              <div className="text-ink-soft">套装：{summary.activeSonatas.filter((s) => s.twoPc).map((s) => `${s.name}(${s.fivePc ? 5 : 2})`).join(' · ') || '散件'}</div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onOpenPoster} className="storybook-btn flex flex-1 items-center justify-center gap-1 rounded-2xl bg-[#fde047] py-2.5 text-sm font-black"><ImageIcon className="h-4 w-4" />生成战绩海报</button>
          <button type="button" onClick={handleCopy} className="storybook-btn flex items-center gap-1 rounded-2xl bg-[#fce7f3] px-4 py-2.5 text-sm font-black">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? '已复制' : '挑战链接'}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {summary.victory && !summary.endless && <button type="button" onClick={onContinueEndless} className="storybook-btn flex flex-1 items-center justify-center gap-1 rounded-2xl bg-[#9333ea] py-2.5 text-sm font-black text-white"><InfinityIcon className="h-4 w-4" />无尽爬塔</button>}
          <button type="button" onClick={onRestart} className="storybook-btn flex flex-1 items-center justify-center gap-1 rounded-2xl bg-[#dbeafe] py-2.5 text-sm font-black"><RotateCcw className="h-4 w-4" />再来一局</button>
          <button type="button" onClick={onMenu} className="storybook-btn flex items-center gap-1 rounded-2xl bg-cream px-5 py-2.5 text-sm font-black"><Home className="h-4 w-4" />主菜单</button>
        </div>
      </div>
    </div>
  );
};
