import React, { useState } from 'react';
import { BookOpen, Copy, Check, Play, Settings, Smile, Sparkles, Shuffle, Calendar } from 'lucide-react';
import { generateRandomSeed, getDailySeed } from '../engine/SeededRNG';
import type { GameMode } from '../game/types';

interface MainMenuProps {
  initialSeed: string;
  initialIsChallenge: boolean;
  metaTickets: number;
  bestSurvivalSec: number;
  totalRuns: number;
  onStart: (seed: string, mode: GameMode, isDaily: boolean) => void;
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
  onStart,
  onOpenShop,
  onOpenGallery,
  onOpenSettings,
}) => {
  const [seed, setSeed] = useState(initialSeed);
  const [copied, setCopied] = useState(false);
  const [isDaily, setIsDaily] = useState(false);

  const handleCopyChallengeLink = () => {
    const cleanSeed = seed.trim().toUpperCase() || getDailySeed();
    const url = new URL(window.location.href);
    url.searchParams.set('seed', cleanSeed);
    url.searchParams.set('mode', 'challenge');
    void navigator.clipboard?.writeText(url.toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDaily = () => {
    const daily = getDailySeed();
    setSeed(daily);
    setIsDaily(true);
  };

  const handleRandom = () => {
    setSeed(generateRandomSeed());
    setIsDaily(false);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-20 flex flex-col items-center justify-between bg-gradient-to-b from-[#fff9ed]/55 via-[#eef6dc]/28 to-[#78af5c]/35 px-4 py-5 backdrop-blur-[1.5px]">
      {/* Top Status Strip */}
      <div className="flex w-full max-w-5xl items-center justify-between">
        <div className="storybook-panel-sm flex items-center gap-3 rounded-full px-4 py-1.5 text-sm font-black">
          <span>🎫 演出票</span>
          <span className="text-phrolova">{metaTickets}</span>
          <span className="text-ink-soft">|</span>
          <span className="text-xs font-bold text-ink-soft">
            场次 {totalRuns} · 最佳 {fmtTime(bestSurvivalSec)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenGallery}
            className="storybook-btn flex items-center gap-1.5 rounded-2xl bg-cream px-3.5 py-2 text-sm font-black text-ink"
          >
            <Smile className="h-4 w-4 text-phoebe" />
            表情包图鉴
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="storybook-btn flex items-center gap-1.5 rounded-2xl bg-[#fff0c2] px-3.5 py-2 text-sm font-black text-ink"
          >
            <BookOpen className="h-4 w-4 text-[#d97706]" />
            野餐手账
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="storybook-btn flex items-center justify-center rounded-2xl bg-cream p-2 text-ink"
            aria-label="设置与校准"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Center Hero Card */}
      <div className="storybook-panel picnic-stripe animate-pop-in flex w-full max-w-4xl flex-col items-center gap-5 rounded-[32px] p-5 md:flex-row md:p-7">
        {/* Cover Postcard */}
        <div className="relative w-full max-w-[360px] shrink-0 overflow-hidden rounded-[24px] border-[3px] border-ink bg-white shadow-card-sm animate-float-slow">
          <img
            src="./assets/cover.jpg"
            alt="菲比啾比 & 弗诺诺 封面"
            className="aspect-[4/3] w-full object-cover"
          />
          <div className="flex items-center justify-between border-t-2 border-ink bg-cream px-3 py-1.5 text-xs font-black text-ink-soft">
            <span>124 BPM · 肉鸽节拍割草</span>
            <span className="text-phrolova">PC 键鼠优先</span>
          </div>
        </div>

        {/* Title & Controls */}
        <div className="flex flex-1 flex-col items-center text-center md:items-start md:text-left">
          <div className="mb-1 flex flex-wrap items-center justify-center gap-1.5 md:justify-start">
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-[#fef08a] px-3 py-0.5 text-xs font-black text-ink">
              <Sparkles className="h-3.5 w-3.5 text-[#d97706]" />
              双人共鸣弦 × 零漂移节拍合成器
            </div>
            {initialIsChallenge && (
              <div className="inline-flex items-center rounded-full border-2 border-ink bg-[#fde047] px-3 py-0.5 text-xs font-black text-phrolova">
                好友同种子挑战中!
              </div>
            )}
          </div>
          <h1 className="text-3xl font-black leading-tight tracking-tight text-ink md:text-4xl">
            <span className="text-[#4a7bd8]">菲比啾比</span>
            <span className="mx-1.5 text-ink">&amp;</span>
            <span className="text-phrolova">弗诺诺</span>
          </h1>
          <p className="mt-1 text-base font-black text-ink-soft md:text-lg">
            没头脑与不高兴的协奏大冒险
          </p>

          {/* Seed Bar */}
          <div className="mt-4 flex w-full flex-col gap-2 rounded-2xl border-2 border-ink/80 bg-white/80 p-3">
            <div className="flex items-center justify-between text-xs font-black text-ink-soft">
              <span>本局挑战种子（同种子波次与三选一完全一致）</span>
              {isDaily && <span className="text-[#d97706]">每日精选</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={seed}
                maxLength={18}
                onChange={(e) => {
                  setSeed(e.target.value.toUpperCase());
                  setIsDaily(false);
                }}
                className="min-w-[120px] flex-1 rounded-xl border-2 border-ink bg-cream px-3 py-1.5 font-mono text-sm font-black uppercase text-ink outline-none focus:ring-2 focus:ring-phoebe"
                placeholder="PHOEBE2026"
              />
              <button
                type="button"
                onClick={handleDaily}
                className="storybook-btn flex items-center gap-1 rounded-xl bg-[#dbeafe] px-2.5 py-1.5 text-xs font-black text-ink"
              >
                <Calendar className="h-3.5 w-3.5" />
                每日种子
              </button>
              <button
                type="button"
                onClick={handleRandom}
                className="storybook-btn rounded-xl bg-cream px-2.5 py-1.5 text-xs font-black text-ink"
                title="随机种子"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleCopyChallengeLink}
                className="storybook-btn flex items-center gap-1 rounded-xl bg-[#fce7f3] px-2.5 py-1.5 text-xs font-black text-ink"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? '已复制' : '复制挑战'}
              </button>
            </div>
          </div>

          {/* Primary Play Buttons */}
          <div className="mt-4 flex w-full flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => onStart(seed, initialIsChallenge ? 'challenge' : 'standard', isDaily)}
              className="storybook-btn flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#ffe066] to-[#f5b942] px-6 py-3.5 text-lg font-black text-ink"
            >
              <Play className="h-5 w-5 fill-ink" />
              开始野餐协奏
            </button>
            <button
              type="button"
              onClick={() => onStart(seed, 'endless', false)}
              className="storybook-btn flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#fda4af] to-[#e11d48] px-4 py-3.5 text-sm font-black text-white"
            >
              无尽加班
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Keybind Hint Strip */}
      <div className="storybook-panel-sm flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl px-4 py-2 text-xs font-black text-ink-soft">
        <span><kbd className="rounded border border-ink bg-white px-1.5 py-0.5 text-ink">WASD</kbd> 菲比移动</span>
        <span><kbd className="rounded border border-ink bg-white px-1.5 py-0.5 text-ink">Shift</kbd> 大草帽滑铲</span>
        <span><kbd className="rounded border border-ink bg-white px-1.5 py-0.5 text-ink">左键</kbd> 弗诺诺指挥波</span>
        <span><kbd className="rounded border border-ink bg-[#ffe4e6] px-1.5 py-0.5 text-phrolova">空格 / 右键</kbd> 第4拍踩响!</span>
        <span><kbd className="rounded border border-ink bg-[#fef08a] px-1.5 py-0.5 text-ink">Q / E</kbd> 双人协奏</span>
        <span><kbd className="rounded border border-ink bg-white px-1.5 py-0.5 text-ink">1~6</kbd> 整活表情包</span>
      </div>
    </div>
  );
};
