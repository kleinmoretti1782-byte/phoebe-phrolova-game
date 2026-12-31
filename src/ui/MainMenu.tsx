import React, { useEffect, useState } from 'react';
import { BookOpen, Calendar, Check, Copy, Crown, GraduationCap, Play, Settings, Shuffle, Smile, Sparkles, Swords, Target, TowerControl, Users } from 'lucide-react';
import { generateRandomSeed, getDailySeed } from '../engine/SeededRNG';
import { computeDataBank } from '../game/GachaDataBank';
import { DIFFICULTY_DEFS, type DifficultyId, type GameMode, type MetaSave } from '../game/types';

interface MainMenuProps {
  initialSeed: string;
  initialIsChallenge: boolean;
  metaSave: MetaSave;
  onStart: (seed: string, mode: GameMode, difficulty: DifficultyId) => void;
  onOpenCoopLobby: () => void;
  onOpenHologramPrep: () => void;
  onOpenGacha: () => void;
  onOpenArmory: () => void;
  onOpenShop: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
  onStartTutorial: () => void;
  onMountResetCamera?: () => void;
}

function fmtExact(sec: number): string {
  return sec > 0 ? `${sec.toFixed(2)}s` : '未通关';
}

export const MainMenu: React.FC<MainMenuProps> = ({
  initialSeed,
  initialIsChallenge,
  metaSave,
  onStart,
  onOpenCoopLobby,
  onOpenHologramPrep,
  onOpenGacha,
  onOpenArmory,
  onOpenShop,
  onOpenGallery,
  onOpenSettings,
  onStartTutorial,
  onMountResetCamera,
}) => {
  const [seed, setSeed] = useState(initialSeed);
  const [difficulty, setDifficulty] = useState<DifficultyId>('inferno');
  const [copied, setCopied] = useState(false);
  const db = computeDataBank(metaSave);

  useEffect(() => {
    // Guarantee zero leftover camera shake/transform whenever returning to the main menu
    onMountResetCamera?.();
  }, [onMountResetCamera]);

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
    <div className="pointer-events-auto safe-area-pad storybook-scroll absolute inset-0 z-20 flex flex-col items-center justify-between gap-2 overflow-y-auto bg-gradient-to-b from-[#fff9ed]/68 via-[#eef6dc]/45 to-[#78af5c]/48 py-2.5">
      {/* Top Status Bar */}
      <div className="relative z-10 flex w-full max-w-6xl shrink-0 flex-wrap items-center justify-between gap-2 pb-1">
        <div className="storybook-panel-sm flex flex-wrap items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-black whitespace-nowrap">
          <span>⭐ <span className="text-[#d97706]">{metaSave.astrite}</span></span>
          <span>🎫 <span className="text-phrolova">{metaSave.tickets}</span></span>
          <span className="rounded-full border border-ink bg-[#dbeafe] px-2 text-[10px]">数据坞 Lv.{db.level}</span>
          {db.titleBadge && <span className="rounded-full border border-ink px-2 text-[10px] text-white" style={{ backgroundColor: db.titleColor }}>{db.titleBadge}</span>}
          {metaSave.hologramBestStars > 0 && (
            <span className="rounded-full border border-ink bg-[#fde047] px-2 text-[10px]">👑 全息 {metaSave.hologramBestStars}★</span>
          )}
          {(metaSave.coopHologramBestStars ?? 0) > 0 && (
            <span className="rounded-full border border-ink bg-[#fbcfe8] px-2 text-[10px]">🤝 2P全息 {metaSave.coopHologramBestStars}★ ({metaSave.coopHologramBestTimeSec.toFixed(1)}s)</span>
          )}
          {metaSave.towerBestFloor > 0 && (
            <span className="rounded-full border border-ink bg-[#e9d5ff] px-2 text-[10px]">🗼 深塔 {metaSave.towerBestFloor}层</span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={onOpenCoopLobby}
            className="storybook-btn flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#4ade80] via-[#fef08a] to-[#f472b6] px-3.5 py-1.5 text-xs font-black text-ink ring-2 ring-ink"
          >
            <Users className="h-4 w-4 text-[#be123c]" />2P 联机共斗
          </button>
          <button type="button" onClick={onOpenGacha} className="storybook-btn flex items-center gap-1 whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#fef08a] to-[#fbcfe8] px-3 py-1.5 text-xs font-black">
            <Sparkles className="h-4 w-4 text-[#d97706]" />星声唤取{!metaSave.v31GiftClaimed ? '🎁' : ''}
          </button>
          <button type="button" onClick={onOpenArmory} className="storybook-btn flex items-center gap-1 whitespace-nowrap rounded-2xl bg-[#e0f2fe] px-3 py-1.5 text-xs font-black">
            <Swords className="h-4 w-4 text-[#0284c7]" />专武/涂装
          </button>
          <button type="button" onClick={onOpenGallery} className="storybook-btn flex items-center gap-1 whitespace-nowrap rounded-2xl bg-cream px-2.5 py-1.5 text-xs font-black">
            <Smile className="h-4 w-4 text-phoebe" />表情包
          </button>
          <button type="button" onClick={onOpenShop} className="storybook-btn flex items-center gap-1 whitespace-nowrap rounded-2xl bg-[#fff0c2] px-2.5 py-1.5 text-xs font-black">
            <BookOpen className="h-4 w-4 text-[#d97706]" />图鉴 &amp; 成就
          </button>
          <button type="button" onClick={onOpenSettings} className="storybook-btn shrink-0 rounded-2xl bg-cream p-2"><Settings className="h-4 w-4" /></button>
        </div>
      </div>

      {/* Main Card with Preserved Cover & 4 Modes (compact & scrollable on phone landscape 667x375..932x430!) */}
      <div className="storybook-panel picnic-stripe animate-pop-in flex w-full max-w-6xl shrink-0 flex-col gap-3 rounded-[28px] p-3.5 md:gap-4 md:rounded-[32px] md:p-5">
        <div className="flex flex-col items-center gap-3 sm:flex-row md:gap-4">
          <div className="relative w-full max-w-[180px] shrink-0 overflow-hidden rounded-[20px] border-[3px] border-ink bg-white shadow-card-sm md:max-w-[260px]">
            <img src="./assets/cover.jpg" alt="菲比啾比 & 弗诺诺" className="aspect-[4/3] w-full object-cover" />
            <div className="flex items-center justify-between border-t-2 border-ink bg-cream px-2.5 py-1 text-[10px] font-black text-ink-soft">
              <span>v3.1 圣光与终末的狂想曲</span>
              <span className="text-phrolova">四大常驻模式</span>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2 text-center md:text-left">
            <div>
              <h1 className="text-3xl font-black text-ink md:text-4xl">
                <span className="text-[#4a7bd8]">菲比啾比</span> &amp; <span className="text-phrolova">弗诺诺</span>
              </h1>
              <p className="text-xs font-black text-ink-soft">VFX 2.0 离屏辉光 · 12 项心象蜕变 · 调谐融合 · 全息6 / 深塔 / 演练场</p>
            </div>

            {/* Difficulty & Seed Row */}
            <div className="flex flex-wrap items-center gap-2">
              {(['casual', 'inferno', 'hologram'] as DifficultyId[]).map((did) => (
                <button
                  key={did}
                  type="button"
                  onClick={() => setDifficulty(did)}
                  className={`storybook-btn rounded-xl px-2.5 py-1 text-[11px] font-black ${difficulty === did ? 'bg-[#fef08a] ring-2 ring-ink' : 'bg-white'}`}
                >
                  {DIFFICULTY_DEFS[did].name}
                </button>
              ))}
              <input type="text" value={seed} maxLength={18} onChange={(e) => setSeed(e.target.value.toUpperCase())} className="w-28 rounded-xl border-2 border-ink bg-cream px-2 py-1 font-mono text-xs font-black uppercase outline-none" />
              <button type="button" onClick={() => setSeed(getDailySeed())} className="storybook-btn rounded-xl bg-[#dbeafe] p-1.5" title="每日种子"><Calendar className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => setSeed(generateRandomSeed())} className="storybook-btn rounded-xl bg-cream p-1.5" title="随机种子"><Shuffle className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={handleCopy} className="storybook-btn flex items-center gap-1 rounded-xl bg-[#fce7f3] px-2.5 py-1 text-xs font-black">
                {copied ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}{copied ? '已复制' : '分享种子'}
              </button>
              <button type="button" onClick={onStartTutorial} className="storybook-btn flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#bbf7d0] to-[#4ade80] px-3 py-1 text-xs font-black text-[#14532d]">
                <GraduationCap className="h-3.5 w-3.5" />新手教学{!metaSave.hasCompletedTutorial ? ' · 推荐!' : ''}
              </button>
              <button
                type="button"
                onClick={onOpenCoopLobby}
                className="storybook-btn flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#fbcfe8] to-[#fde047] px-3 py-1 text-xs font-black text-ink"
              >
                <Users className="h-3.5 w-3.5 text-[#be123c]" />2P 双人联机大厅
              </button>
            </div>
          </div>
        </div>

        {/* 4 Permanent Mode Cards */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* Mode 1: Standard */}
          <button
            type="button"
            onClick={() => onStart(seed, initialIsChallenge ? 'challenge' : 'standard', difficulty)}
            className="storybook-btn flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#fef9c3] to-[#fde047] p-3.5 text-left"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-ink bg-white px-1.5 py-0.5 text-[10px] font-black">模式一 · 主线</span>
                <Play className="h-5 w-5 fill-ink" />
              </div>
              <div className="mt-2 text-base font-black text-ink">拉古那声骸潮</div>
              <div className="mt-0.5 text-[11px] font-bold text-ink-soft">6分钟3幕生态 · 烤串休整站 · 异相与120红名奇遇</div>
            </div>
            <div className="mt-2 border-t border-ink/20 pt-1 text-[10px] font-black">场次 {metaSave.totalRuns} · 最佳 {Math.floor(metaSave.bestSurvivalSec / 60)}:{String(metaSave.bestSurvivalSec % 60).padStart(2, '0')}</div>
          </button>

          {/* Mode 2: Hologram Strategy 6 Boss Rush */}
          <button
            type="button"
            onClick={onOpenHologramPrep}
            className="storybook-btn flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#ffe4e6] to-[#fda4af] p-3.5 text-left"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-ink bg-white px-1.5 py-0.5 text-[10px] font-black text-phrolova">模式二 · 速通</span>
                <Crown className="h-5 w-5 text-[#9f1239]" />
              </div>
              <div className="mt-2 text-base font-black text-ink">全息战略 · 终极六阶</div>
              <div className="mt-0.5 text-[11px] font-bold text-[#7f1d1d]">预配满级12C · 4心象 · 12项危机词条Boss连战</div>
            </div>
            <div className="mt-2 border-t border-ink/20 pt-1 text-[10px] font-black text-[#881337]">
              最高 {metaSave.hologramBestStars}★ · 最快 {fmtExact(metaSave.hologramBestTimeSec)}
            </div>
          </button>

          {/* Mode 3: Reverse Tower */}
          <button
            type="button"
            onClick={() => onStart(seed, 'tower', difficulty)}
            className="storybook-btn flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#f3e8ff] to-[#d8b4fe] p-3.5 text-left"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-ink bg-white px-1.5 py-0.5 text-[10px] font-black text-[#6b21a8]">模式三 · 爬塔</span>
                <TowerControl className="h-5 w-5 text-[#581c87]" />
              </div>
              <div className="mt-2 text-base font-black text-ink">逆境深塔 · 无尽攀登</div>
              <div className="mt-0.5 text-[11px] font-bold text-[#581c87]">紧凑角斗场 · 随机扰动 · 3星评定 &amp; 三扇奖励门</div>
            </div>
            <div className="mt-2 border-t border-ink/20 pt-1 text-[10px] font-black text-[#581c87]">
              最高 {metaSave.towerBestFloor} 层 · 累计 {metaSave.towerBestStars}★
            </div>
          </button>

          {/* Mode 4: Training Arena */}
          <button
            type="button"
            onClick={() => onStart(seed, 'training', 'casual')}
            className="storybook-btn flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#e0f2fe] to-[#7dd3fc] p-3.5 text-left"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-ink bg-white px-1.5 py-0.5 text-[10px] font-black text-[#0369a1]">模式四 · 训练</span>
                <Target className="h-5 w-5 text-[#075985]" />
              </div>
              <div className="mt-2 text-base font-black text-ink">共鸣演练场</div>
              <div className="mt-0.5 text-[11px] font-bold text-[#0c4a6e]">无限血/大招 · DPS不死木桩 · 赫卡忒四连鞭特训</div>
            </div>
            <div className="mt-2 flex items-center gap-1 border-t border-ink/20 pt-1 text-[10px] font-black text-[#0c4a6e]">
              <Swords className="h-3 w-3" />随时练习弹反手感
            </div>
          </button>
        </div>
      </div>

      {/* Keybind Bar */}
      <div className="storybook-panel-sm flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl px-4 py-1.5 text-[11px] font-black text-ink-soft">
        <span><kbd className="rounded border border-ink bg-white px-1">WASD</kbd> 移动</span>
        <span><kbd className="rounded border border-ink bg-[#dbeafe] px-1">1/2/Tab</kbd> 切人</span>
        <span><kbd className="rounded border border-ink bg-white px-1">E</kbd> 镜环/梦呓</span>
        <span><kbd className="rounded border border-ink bg-[#ffe4e6] px-1">R</kbd> 解放</span>
        <span><kbd className="rounded border border-ink bg-[#f3e8ff] px-1">Q</kbd> 声骸</span>
        <span><kbd className="rounded border border-ink bg-[#cffafe] px-1">T</kbd> 钩锁</span>
        <span><kbd className="rounded border border-ink bg-white px-1">C</kbd> 调谐/融合</span>
        <span><kbd className="rounded border border-ink bg-white px-1">Shift长按</kbd> 御杖滑行</span>
        <span><kbd className="rounded border border-ink bg-[#fef08a] px-1">空格</kbd> 双圈弹反</span>
      </div>
    </div>
  );
};
