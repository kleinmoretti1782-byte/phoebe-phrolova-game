import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Calendar, Check, Compass, Copy, Crown, GraduationCap, MapPin, Music, Play, Settings, Shuffle, Smile, Sparkles, Swords, Target, TowerControl, Trophy, Users, Wrench } from 'lucide-react';
import { getEmoteUrl, getSkinUrl } from '../engine/AssetLoader';
import { generateRandomSeed, getDailySeed } from '../engine/SeededRNG';
import { SQUAD_PRESETS } from '../game/CharacterRegistry';
import { computeDataBank } from '../game/GachaDataBank';
import { SELECTABLE_BATTLEFIELDS, type SelectableMapId } from '../game/MapRegistry';
import { ACHIEVEMENTS_50, DYNAMIC_TITLE_MAP } from '../systems/Achievements';
import { ALL_CHARACTER_IDS, DIFFICULTY_DEFS, type CharacterId, type DifficultyId, type GameMode, type MetaSave } from '../game/types';
import type { IllusiveRunState } from '../modes/IllusiveMapGenerator';

const CHAR_LABELS: Record<CharacterId, { name: string; role: string; color: string }> = {
  phoebe: { name: '菲比', role: '衍射·光噪', color: '#facc15' },
  phrolova: { name: '弗洛洛', role: '湮灭·赫卡忒', color: '#e11d48' },
  zani: { name: '赞妮', role: '盾反·烈焰大剑', color: '#f97316' },
  shorekeeper: { name: '守岸人', role: '星域·三阶免死', color: '#38bdf8' },
};

interface MainMenuProps {
  initialSeed: string;
  initialIsChallenge: boolean;
  metaSave: MetaSave;
  selectedMapId: SelectableMapId;
  onSelectMap: (id: SelectableMapId) => void;
  onChangeSquad: (roster: CharacterId[]) => void;
  onStart: (seed: string, mode: GameMode, difficulty: DifficultyId) => void;
  suspendedIllusive?: IllusiveRunState | null;
  onResumeIllusive?: () => void;
  onOpenCoopLobby: () => void;
  onOpenWorkshop: () => void;
  onOpenHologramPrep: () => void;
  onOpenGacha: () => void;
  onOpenArmory: () => void;
  onOpenAchievementHall: () => void;
  onOpenShop: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
  onStartTutorial: () => void;
  localMusicName?: string | null;
  onLoadLocalMusic?: (file: File) => void;
  onMountResetCamera?: () => void;
}

function fmtExact(sec: number): string {
  return sec > 0 ? `${sec.toFixed(2)}s` : '未通关';
}

export const MainMenu: React.FC<MainMenuProps> = ({
  initialSeed,
  initialIsChallenge,
  metaSave,
  selectedMapId,
  onSelectMap,
  onChangeSquad,
  onStart,
  suspendedIllusive,
  onResumeIllusive,
  onOpenCoopLobby,
  onOpenWorkshop,
  onOpenHologramPrep,
  onOpenGacha,
  onOpenArmory,
  onOpenAchievementHall,
  onOpenShop,
  onOpenGallery,
  onOpenSettings,
  onStartTutorial,
  localMusicName,
  onLoadLocalMusic,
  onMountResetCamera,
}) => {
  const [seed, setSeed] = useState(initialSeed);
  const [difficulty, setDifficulty] = useState<DifficultyId>('inferno');
  const [copied, setCopied] = useState(false);
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const db = computeDataBank(metaSave);
  const activeDynTitle = metaSave.equippedTitleId ? DYNAMIC_TITLE_MAP[metaSave.equippedTitleId] : null;
  const achDoneCount = ACHIEVEMENTS_50.filter((a) => metaSave.unlockedAchievements.includes(a.id)).length;
  const achClaimable = ACHIEVEMENTS_50.filter((a) => metaSave.unlockedAchievements.includes(a.id) && !metaSave.claimedAchievements.includes(a.id)).length;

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
          {activeDynTitle && (
            <span
              className="rounded-full border-2 bg-[#1c1324] px-2.5 py-0.5 text-[10px] font-black"
              style={{ borderColor: activeDynTitle.glowColor }}
            >
              <span
                className="animated-title-text"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${activeDynTitle.gradient[0]}, ${activeDynTitle.gradient[1]}, ${activeDynTitle.gradient[2]}, ${activeDynTitle.gradient[0]})`,
                }}
              >
                {activeDynTitle.name}
              </span>
            </span>
          )}
          {db.titleBadge && <span className="rounded-full border border-ink px-2 text-[10px] text-white" style={{ backgroundColor: db.titleColor }}>{db.titleBadge}</span>}
          {metaSave.hologramBestStars > 0 && (
            <span className="rounded-full border border-ink bg-[#fde047] px-2 text-[10px]">👑 全息 {metaSave.hologramBestStars}★</span>
          )}
          {(metaSave.finaleRushClears ?? 0) > 0 && (
            <span className="rounded-full border border-ink bg-[#fb923c] px-2 text-[10px] text-white">🔥 终焉6Boss {fmtExact(metaSave.finaleRushBestTimeSec ?? 0)}</span>
          )}
          {(metaSave.illusiveBestFloor ?? 0) > 0 && (
            <span className="rounded-full border border-ink bg-[#c084fc] px-2 text-[10px] text-white">🌌 奇境 {metaSave.illusiveBestFloor}/15F</span>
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
            <Users className="h-4 w-4 text-[#be123c]" />2P/3P 联机共斗
          </button>
          <button
            type="button"
            data-testid="menu-open-workshop"
            onClick={onOpenWorkshop}
            className="storybook-btn flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#ddd6fe] to-[#fbcfe8] px-3 py-1.5 text-xs font-black text-[#4c1d95]"
          >
            <Wrench className="h-4 w-4 text-[#7c3aed]" />自定义工坊
          </button>
          <button type="button" onClick={onOpenGacha} className="storybook-btn flex items-center gap-1 whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#fef08a] to-[#fbcfe8] px-3 py-1.5 text-xs font-black">
            <Sparkles className="h-4 w-4 text-[#d97706]" />星声唤取{!metaSave.v31GiftClaimed ? '🎁' : ''}
          </button>
          <button type="button" onClick={onOpenArmory} className="storybook-btn flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-2xl bg-[#e0f2fe] px-3 py-1.5 text-xs font-black">
            <Swords className="h-4 w-4 text-[#0284c7]" />共鸣链/衣橱
          </button>
          <button type="button" onClick={onOpenAchievementHall} className="storybook-btn relative flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#fef08a] to-[#fed7aa] px-3 py-1.5 text-xs font-black">
            <Trophy className="h-4 w-4 text-[#b45309]" />成就殿堂 ({achDoneCount}/50)
            {achClaimable > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-ink bg-[#ef4444] px-1 text-[9px] font-black text-white">
                {achClaimable}
              </span>
            )}
          </button>
          <button type="button" onClick={onOpenGallery} className="storybook-btn flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-2xl bg-cream px-2.5 py-1.5 text-xs font-black">
            <Smile className="h-4 w-4 text-phoebe" />表情包
          </button>
          <button type="button" onClick={onOpenShop} className="storybook-btn flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-2xl bg-[#fff0c2] px-2.5 py-1.5 text-xs font-black">
            <BookOpen className="h-4 w-4 text-[#d97706]" />数据坞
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
              <span>v3.3 共鸣纪元 · 终焉制霸</span>
              <span className="text-phrolova">4英雄 · 6大周本Boss</span>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2 text-center md:text-left">
            <div>
              <h1 className="text-3xl font-black text-ink md:text-4xl">
                <span className="text-[#4a7bd8]">菲比啾比</span> &amp; <span className="text-phrolova">弗诺诺</span>
              </h1>
              <p className="text-xs font-black text-ink-soft">VFX 4.0 开大压暗 &amp; 分层顿帧 · 真·合轴残影 · 12格连招 · 3张全新交互战场</p>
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
                <Users className="h-3.5 w-3.5 text-[#be123c]" />2P/3P 联机 · 竞速捣乱赛
              </button>
            </div>

            {/* v3.3 Interactive Theme Battlefield Selector + Local MP3 Beat Import */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border-2 border-ink/25 bg-white/75 p-1.5">
              <span className="flex items-center gap-1 px-1.5 text-[11px] font-black text-ink">
                <MapPin className="h-3.5 w-3.5 text-phrolova" />交互战场：
              </span>
              {SELECTABLE_BATTLEFIELDS.map((bf) => {
                const active = selectedMapId === bf.id;
                return (
                  <button
                    key={bf.id}
                    type="button"
                    title={bf.desc}
                    onClick={() => onSelectMap(bf.id)}
                    className={`storybook-btn flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-black transition ${
                      active ? 'bg-[#fef08a] text-ink ring-2 ring-ink' : 'bg-white/90 text-ink-soft'
                    }`}
                  >
                    <span>{bf.icon}</span>
                    <span>{bf.label}</span>
                    <span className="rounded bg-white/80 px-1 text-[9px] text-phrolova">{bf.badge}</span>
                  </button>
                );
              })}
              {onLoadLocalMusic && (
                <>
                  <input
                    ref={musicInputRef}
                    type="file"
                    accept="audio/mp3,audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onLoadLocalMusic(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    data-testid="menu-import-music"
                    onClick={() => musicInputRef.current?.click()}
                    className={`storybook-btn ml-auto flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-black ${
                      localMusicName ? 'bg-[#a7f3d0] text-[#065f46] ring-2 ring-[#059669]' : 'bg-[#e0e7ff] text-[#3730a3]'
                    }`}
                    title="导入本地 MP3 / WAV / OGG 开启实时低频鼓点节拍战（也支持直接拖入窗口）"
                  >
                    <Music className="h-3.5 w-3.5" />
                    <span>{localMusicName ? `🎵 ${localMusicName}` : '导入本地音乐 (MP3)'}</span>
                  </button>
                </>
              )}
            </div>

            {/* v3.3 Milestone 3: 4-Pick-3 Squad Roster & Presets */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border-2 border-ink/25 bg-white/80 p-1.5">
              <span className="px-1.5 text-[11px] font-black text-ink">👥 4选3出战小队：</span>
              {ALL_CHARACTER_IDS.map((cid) => {
                const idx = metaSave.squadRoster.indexOf(cid);
                const selected = idx >= 0;
                const info = CHAR_LABELS[cid];
                const toggleMember = () => {
                  if (selected) {
                    if (metaSave.squadRoster.length <= 3) {
                      // Swap out this member and swap in the single unselected character
                      const missing = ALL_CHARACTER_IDS.find((c) => !metaSave.squadRoster.includes(c));
                      if (missing) {
                        const next = metaSave.squadRoster.map((c) => (c === cid ? missing : c));
                        onChangeSquad(next);
                      }
                    }
                  } else {
                    const next = [...metaSave.squadRoster.slice(0, 2), cid];
                    onChangeSquad(next);
                  }
                };
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={toggleMember}
                    title={selected ? `当前第 ${idx + 1} 号位 · 点击可替换` : `点击将 ${info.name} 编入3人小队`}
                    className={`storybook-btn flex items-center gap-1 rounded-xl px-2 py-0.5 text-[11px] font-black transition ${
                      selected ? 'bg-[#fef9c3] text-ink ring-2 ring-ink' : 'bg-white/70 text-ink-soft opacity-65'
                    }`}
                  >
                    <img src={getSkinUrl(metaSave.equippedSkins[cid])} alt={info.name} className="h-6 w-6 rounded-full border border-ink/30 bg-white object-contain" />
                    <span>{selected ? `[${idx + 1}] ` : ''}{info.name}</span>
                  </button>
                );
              })}
              <div className="ml-auto flex flex-wrap items-center gap-1">
                {SQUAD_PRESETS.slice(0, 3).map((pr) => {
                  const match = pr.roster.every((c, i) => metaSave.squadRoster[i] === c);
                  return (
                    <button
                      key={pr.id}
                      type="button"
                      title={pr.desc}
                      onClick={() => onChangeSquad([...pr.roster])}
                      className={`rounded-lg border border-ink px-2 py-0.5 text-[10px] font-black transition ${
                        match ? 'bg-[#fde047] text-ink' : 'bg-cream text-ink-soft hover:bg-white'
                      }`}
                    >
                      {pr.name}
                    </button>
                  );
                })}
                <img src={getEmoteUrl(metaSave.squadRoster[0] ?? 'phoebe', 0)} alt="" className="hidden h-6 w-6 object-contain sm:inline" />
              </div>
            </div>
          </div>
        </div>

        {/* 6 Permanent Mode Cards (2x3 sleek desktop grid, scrollable on phone landscape!) */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {/* Mode 6 (NEW v3.3 M5): Depths of Illusive Realm 15-Floor Roguelike! */}
          <div className="flex flex-col justify-between rounded-2xl border-[2.5px] border-ink bg-gradient-to-br from-[#e0e7ff] via-[#f3e8ff] to-[#fce7f3] p-3 text-left shadow-card-sm ring-2 ring-[#7c3aed]">
            <button
              type="button"
              onClick={() => onStart(seed, 'illusive', difficulty)}
              className="flex flex-1 flex-col justify-between text-left"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-lg border border-ink bg-[#7c3aed] px-1.5 py-0.5 text-[10px] font-black text-white">🌌 v3.3 新肉鸽 · 15层分支</span>
                  <Compass className="h-4 w-4 text-[#6b21a8]" />
                </div>
                <div className="mt-1.5 text-sm font-black text-ink">深坠异想奇境</div>
                <div className="mt-0.5 text-[10px] font-bold text-[#4c1d95]">15层网状分支 · 24枚构筑遗物 · 25场表情包相声奇遇</div>
              </div>
              <div className="mt-2 border-t border-ink/20 pt-1 text-[10px] font-black text-[#6b21a8]">
                通关 {metaSave.illusiveClears ?? 0} 次 · 最高 {metaSave.illusiveBestFloor ?? 0}/15 层
              </div>
            </button>
            {suspendedIllusive && onResumeIllusive && (
              <button
                type="button"
                onClick={onResumeIllusive}
                className="storybook-btn mt-2 flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl bg-[#fde047] px-2 py-1 text-[11px] font-black text-ink"
              >
                ▶ 继续远征（第 {suspendedIllusive.floorCleared}/15 层 · 🪙{suspendedIllusive.coins}）
              </button>
            )}
          </div>

          {/* Mode 1: Standard */}
          <button
            type="button"
            onClick={() => onStart(seed, initialIsChallenge ? 'challenge' : 'standard', difficulty)}
            className="storybook-btn flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#fef9c3] to-[#fde047] p-3 text-left"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-ink bg-white px-1.5 py-0.5 text-[10px] font-black">模式一 · 主线</span>
                <Play className="h-4 w-4 fill-ink" />
              </div>
              <div className="mt-1.5 text-sm font-black text-ink">拉古那声骸潮</div>
              <div className="mt-0.5 text-[10px] font-bold text-ink-soft">6分钟3幕 · 烤串休整 · 异相与120红名</div>
            </div>
            <div className="mt-2 border-t border-ink/20 pt-1 text-[10px] font-black">场次 {metaSave.totalRuns} · 最佳 {Math.floor(metaSave.bestSurvivalSec / 60)}:{String(metaSave.bestSurvivalSec % 60).padStart(2, '0')}</div>
          </button>

          {/* Mode 2: Hologram Strategy 6 Boss Rush */}
          <button
            type="button"
            onClick={onOpenHologramPrep}
            className="storybook-btn flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#ffe4e6] to-[#fda4af] p-3 text-left"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-ink bg-white px-1.5 py-0.5 text-[10px] font-black text-phrolova">模式二 · 全息6</span>
                <Crown className="h-4 w-4 text-[#9f1239]" />
              </div>
              <div className="mt-1.5 text-sm font-black text-ink">全息战略 · 六阶</div>
              <div className="mt-0.5 text-[10px] font-bold text-[#7f1d1d]">6大Boss自选 · 专属危机词条 · 0.01s速通</div>
            </div>
            <div className="mt-2 border-t border-ink/20 pt-1 text-[10px] font-black text-[#881337]">
              最高 {metaSave.hologramBestStars}★ · 最快 {fmtExact(metaSave.hologramBestTimeSec)}
            </div>
          </button>

          {/* Mode 5 (NEW v3.3 M4): 6-Boss Finale Rush! */}
          <button
            type="button"
            onClick={() => onStart(seed, 'finale_rush', 'hologram')}
            className="storybook-btn flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#fef08a] via-[#fdba74] to-[#fb7185] p-3 text-left ring-2 ring-[#b45309]"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-ink bg-[#dc2626] px-1.5 py-0.5 text-[10px] font-black text-white">🔥 新终局 · 6连战</span>
                <Swords className="h-4 w-4 text-[#7c2d12]" />
              </div>
              <div className="mt-1.5 text-sm font-black text-ink">终焉车轮战</div>
              <div className="mt-0.5 text-[10px] font-bold text-[#7c2d12]">连战全部6大周本Boss · 轮换战场 · 战术烤串补给</div>
            </div>
            <div className="mt-2 border-t border-ink/20 pt-1 text-[10px] font-black text-[#7c2d12]">
              通关 {metaSave.finaleRushClears ?? 0} 次 · 最快 {fmtExact(metaSave.finaleRushBestTimeSec ?? 0)}
            </div>
          </button>

          {/* Mode 3: Reverse Tower */}
          <button
            type="button"
            onClick={() => onStart(seed, 'tower', difficulty)}
            className="storybook-btn flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#f3e8ff] to-[#d8b4fe] p-3 text-left"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-ink bg-white px-1.5 py-0.5 text-[10px] font-black text-[#6b21a8]">模式三 · 爬塔</span>
                <TowerControl className="h-4 w-4 text-[#581c87]" />
              </div>
              <div className="mt-1.5 text-sm font-black text-ink">逆境深塔 · 无尽</div>
              <div className="mt-0.5 text-[10px] font-bold text-[#581c87]">紧凑角斗场 · 6大Boss轮守 · 三扇奖励门</div>
            </div>
            <div className="mt-2 border-t border-ink/20 pt-1 text-[10px] font-black text-[#581c87]">
              最高 {metaSave.towerBestFloor} 层 · 累计 {metaSave.towerBestStars}★
            </div>
          </button>

          {/* Mode 4: Training Arena */}
          <button
            type="button"
            onClick={() => onStart(seed, 'training', 'casual')}
            className="storybook-btn flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#e0f2fe] to-[#7dd3fc] p-3 text-left"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-ink bg-white px-1.5 py-0.5 text-[10px] font-black text-[#0369a1]">模式四 · 特训</span>
                <Target className="h-4 w-4 text-[#075985]" />
              </div>
              <div className="mt-1.5 text-sm font-black text-ink">共鸣演练场</div>
              <div className="mt-0.5 text-[10px] font-bold text-[#0c4a6e]">DPS木桩 · 洛蕾莱/无冠者/岁主专属特训</div>
            </div>
            <div className="mt-2 flex items-center gap-1 border-t border-ink/20 pt-1 text-[10px] font-black text-[#0c4a6e]">
              <Swords className="h-3 w-3" />全 12 声骸一键召唤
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
