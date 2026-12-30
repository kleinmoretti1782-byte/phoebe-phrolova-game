import React, { useState } from 'react';
import { BookOpen, Calendar, Check, Copy, Play, Settings, Shuffle, Smile, Sparkles } from 'lucide-react';
import { generateRandomSeed, getDailySeed } from '../engine/SeededRNG';
import { DIFFICULTY_DEFS, type DifficultyId, type GameMode } from '../game/types';

interface MainMenuProps {
  initialSeed: string;
  initialIsChallenge: boolean;
  metaTickets: number;
  bestSurvivalSec: number;
  totalRuns: number;
  hologramClears: number;
  redMobKills: number;
  onStart: (seed: string, mode: GameMode, difficulty: DifficultyId) => void;
  onOpenShop: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  initialSeed,
  initialIsChallenge,
  metaTickets,
  bestSurvivalSec,
  totalRuns,
  hologramClears,
  redMobKills,
  onStart,
  onOpenShop,
  onOpenGallery,
  onOpenSettings,
}) => {
  const [seed, setSeed] = useState(initialSeed);
  const [difficulty, setDifficulty] = useState<DifficultyId>('inferno');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const cleanSeed = seed.trim().toUpperCase() || getDailySeed();
    const url = new URL(window.location.href);
    url.searchParams.set('seed', cleanSeed);
    url.searchParams.set('mode', 'challenge');
    void navigator.clipboard?.writeText(url.toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-20 flex flex-col items-center justify-between bg-gradient-to-b from-[#fff9ed]/55 via-[#eef6dc]/28 to-[#78af5c]/35 px-4 py-4 backdrop-blur-[1.5px]">
      {/* Top Status Bar */}
      <div className="flex w-full max-w-5xl items-center justify-between">
        <div className="storybook-panel-sm flex flex-wrap items-center gap-2 rounded-full px-4 py-1.5 text-sm font-black">
          <span>🎫 <span className="text-phrolova">{metaTickets}</span></span>
          {hologramClears > 0 && <span className="rounded-full border border-ink bg-[#fde047] px-2 text-[10px]">👑 全息6 ×{hologramClears}</span>}
          {redMobKills > 0 && <span className="rounded-full border border-ink bg-[#fecdd3] px-2 text-[10px] text-[#991b1b]">☠ 屠红名 ×{redMobKills}</span>}
          <span className="hidden text-xs font-bold text-ink-soft sm:inline">| 场次 {totalRuns} · 最佳 {fmtTime(bestSurvivalSec)}</span>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={onOpenGallery} className="storybook-btn flex items-center gap-1.5 rounded-2xl bg-cream px-3 py-2 text-xs font-black text-ink sm:text-sm">
            <Smile className="h-4 w-4 text-phoebe" />表情包
          </button>
          <button type="button" onClick={onOpenShop} className="storybook-btn flex items-center gap-1.5 rounded-2xl bg-[#fff0c2] px-3 py-2 text-xs font-black text-ink sm:text-sm">
            <BookOpen className="h-4 w-4 text-[#d97706]" />手账 &amp; 声骸图鉴
          </button>
          <button type="button" onClick={onOpenSettings} className="storybook-btn rounded-2xl bg-cream p-2 text-ink"><Settings className="h-5 w-5" /></button>
        </div>
      </div>

      {/* Hero Card */}
      <div className="storybook-panel picnic-stripe animate-pop-in flex w-full max-w-5xl flex-col items-center gap-5 rounded-[32px] p-5 md:flex-row md:p-6">
        <div className="relative w-full max-w-[335px] shrink-0 overflow-hidden rounded-[24px] border-[3px] border-ink bg-white shadow-card-sm animate-float-slow">
          <img src="./assets/cover.jpg" alt="菲比啾比 & 弗诺诺" className="aspect-[4/3] w-full object-cover" />
          <div className="flex items-center justify-between border-t-2 border-ink bg-cream px-3 py-1.5 text-xs font-black text-ink-soft">
            <span>v3.0 鸣潮声骸觉醒版</span>
            <span className="text-phrolova">9 种声骸 · 12 COST</span>
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center text-center md:items-start md:text-left">
          <div className="mb-1 flex flex-wrap items-center justify-center gap-1.5 md:justify-start">
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-[#fef08a] px-3 py-0.5 text-xs font-black text-ink">
              <Sparkles className="h-3.5 w-3.5 text-[#d97706]" />双形态光噪 × 6乐声赫卡忒 × 黄白双圈弹反
            </span>
            {initialIsChallenge && <span className="rounded-full border-2 border-ink bg-[#fde047] px-2.5 py-0.5 text-xs font-black text-phrolova">好友同种子挑战中!</span>}
          </div>

          <h1 className="text-3xl font-black leading-tight text-ink md:text-4xl">
            <span className="text-[#4a7bd8]">菲比啾比</span> &amp; <span className="text-phrolova">弗诺诺</span>
          </h1>
          <p className="mt-0.5 text-sm font-black text-ink-soft">没头脑与不高兴的协奏大冒险 · v3.0 声骸觉醒</p>

          {/* Difficulty Selector */}
          <div className="mt-3 grid w-full grid-cols-3 gap-2">
            {(['casual', 'inferno', 'hologram'] as DifficultyId[]).map((did) => {
              const def = DIFFICULTY_DEFS[did];
              return (
                <button
                  key={did}
                  type="button"
                  onClick={() => setDifficulty(did)}
                  className={`storybook-btn flex flex-col items-start rounded-2xl px-2.5 py-2 text-left ${difficulty === did ? 'bg-[#fef08a] ring-2 ring-ink' : 'bg-white/90 hover:bg-cream'}`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-xs font-black md:text-sm">{def.name}</span>
                    <span className="rounded px-1 text-[9px] font-black text-white" style={{ backgroundColor: def.accent }}>{def.badge}</span>
                  </div>
                  <div className="mt-0.5 text-[10px] font-bold text-ink-soft">
                    {did === 'casual' ? '轻松尝鲜' : did === 'inferno' ? '硬核弹反推荐' : 'Boss欲×1.65·红名强化'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Seed Bar */}
          <div className="mt-3 flex w-full flex-wrap items-center gap-2 rounded-2xl border-2 border-ink/80 bg-white/80 p-2.5">
            <input type="text" value={seed} maxLength={18} onChange={(e) => setSeed(e.target.value.toUpperCase())} className="min-w-[110px] flex-1 rounded-xl border-2 border-ink bg-cream px-3 py-1 font-mono text-sm font-black uppercase outline-none" />
            <button type="button" onClick={() => setSeed(getDailySeed())} className="storybook-btn flex items-center gap-1 rounded-xl bg-[#dbeafe] px-2.5 py-1 text-xs font-black"><Calendar className="h-3.5 w-3.5" />每日</button>
            <button type="button" onClick={() => setSeed(generateRandomSeed())} className="storybook-btn rounded-xl bg-cream px-2.5 py-1 text-xs font-black"><Shuffle className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={handleCopy} className="storybook-btn flex items-center gap-1 rounded-xl bg-[#fce7f3] px-2.5 py-1 text-xs font-black">
              {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}{copied ? '已复制' : '挑战链接'}
            </button>
          </div>

          <div className="mt-3 flex w-full gap-2">
            <button type="button" onClick={() => onStart(seed, initialIsChallenge ? 'challenge' : 'standard', difficulty)} className="storybook-btn flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#ffe066] to-[#f5b942] px-6 py-3 text-lg font-black text-ink">
              <Play className="h-5 w-5 fill-ink" />开始 {DIFFICULTY_DEFS[difficulty].name}
            </button>
            <button type="button" onClick={() => onStart(seed, 'endless', difficulty)} className="storybook-btn rounded-2xl bg-gradient-to-b from-[#fda4af] to-[#e11d48] px-4 py-3 text-sm font-black text-white">无尽爬塔</button>
          </div>
        </div>
      </div>

      {/* WuWa PC Keybind Bar */}
      <div className="storybook-panel-sm flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl px-4 py-2 text-[11px] font-black text-ink-soft">
        <span><kbd className="rounded border border-ink bg-white px-1 text-ink">WASD</kbd> 移动</span>
        <span><kbd className="rounded border border-ink bg-[#dbeafe] px-1 text-ink">1/2/Tab</kbd> 变奏切人</span>
        <span><kbd className="rounded border border-ink bg-white px-1 text-ink">左键/长按</kbd> 普攻/重击</span>
        <span><kbd className="rounded border border-ink bg-[#fef08a] px-1 text-ink">E/长按</kbd> 镜环/告解/重世</span>
        <span><kbd className="rounded border border-ink bg-[#ffe4e6] px-1 text-phrolova">R</kbd> 解放</span>
        <span><kbd className="rounded border border-ink bg-[#f3e8ff] px-1 text-[#7e22ce]">Q</kbd> 声骸</span>
        <span><kbd className="rounded border border-ink bg-white px-1 text-ink">F</kbd> 吸收</span>
        <span><kbd className="rounded border border-ink bg-white px-1 text-ink">C</kbd> 12C配装</span>
        <span><kbd className="rounded border border-ink bg-white px-1 text-ink">Shift/右键</kbd> 闪避时停</span>
        <span><kbd className="rounded border border-ink bg-[#fef08a] px-1 text-ink">空格</kbd> 双圈弹反</span>
        <span><kbd className="rounded border border-ink bg-white px-1 text-ink">F1~F6</kbd> 表情</span>
      </div>
    </div>
  );
};
