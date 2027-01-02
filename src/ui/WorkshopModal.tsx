import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Flame, Play, Sparkles, Users, Wrench, X } from 'lucide-react';
import { getEchoUrl } from '../engine/AssetLoader';
import { ALL_BOSS_IDS, getBossDef } from '../game/BossRegistry';
import { SELECTABLE_BATTLEFIELDS, type SelectableMapId } from '../game/MapRegistry';
import { CRISIS_MODIFIERS } from '../game/ModeController';
import type { BossId } from '../game/types';
import {
  WORKSHOP_PRESETS,
  WORKSHOP_WEATHER_OPTIONS,
  createDefaultWorkshopConfig,
  decodeWorkshopCode,
  encodeWorkshopCode,
  type WorkshopMobDensity,
  type WorkshopStageConfig,
  type WorkshopWeatherOverride,
} from '../modes/CustomStageWorkshop';

interface WorkshopModalProps {
  onLaunchSolo: (cfg: WorkshopStageConfig) => void;
  onLaunchCoopWithCode: (code: string, cfg: WorkshopStageConfig) => void;
  onClose: () => void;
}

export const WorkshopModal: React.FC<WorkshopModalProps> = ({
  onLaunchSolo,
  onLaunchCoopWithCode,
  onClose,
}) => {
  const [cfg, setCfg] = useState<WorkshopStageConfig>(() => createDefaultWorkshopConfig());
  const [importInput, setImportInput] = useState('');
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const shareCode = useMemo(() => encodeWorkshopCode(cfg), [cfg]);
  const universalCrisis = useMemo(() => CRISIS_MODIFIERS.filter((m) => !m.bossFilter), []);

  const toggleBoss = (bid: BossId) => {
    setCfg((prev) => {
      if (prev.bossIds.includes(bid)) {
        if (prev.bossIds.length <= 1) return prev;
        return { ...prev, bossIds: prev.bossIds.filter((b) => b !== bid) };
      }
      if (prev.bossIds.length >= 2) {
        return { ...prev, bossIds: [prev.bossIds[1], bid] };
      }
      return { ...prev, bossIds: [...prev.bossIds, bid] };
    });
  };

  const toggleCrisis = (cid: string) => {
    setCfg((prev) => ({
      ...prev,
      crisisIds: prev.crisisIds.includes(cid)
        ? prev.crisisIds.filter((x) => x !== cid)
        : [...prev.crisisIds, cid],
    }));
  };

  const handleCopyCode = () => {
    void navigator.clipboard?.writeText(shareCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleImportCode = () => {
    const res = decodeWorkshopCode(importInput);
    if (res.ok) {
      setCfg(res.config);
      setImportMsg({ ok: true, text: `✓ 已导入关卡「${res.config.title}」（${res.config.waves}波 · ${res.config.bossIds.length} Boss）！` });
    } else {
      setImportMsg({ ok: false, text: `⚠ ${res.error}` });
    }
  };

  return (
    <div className="pointer-events-auto safe-area-pad fixed inset-0 z-40 flex items-center justify-center bg-[#1c1322]/85 p-2 sm:p-4">
      <div className="storybook-panel storybook-scroll flex max-h-[94vh] w-full max-w-5xl flex-col gap-3 overflow-y-auto rounded-[28px] bg-[#fffcf5] p-3.5 sm:p-5 animate-pop-in">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-[#7c3aed]" />
            <div>
              <h2 className="text-lg font-black text-ink sm:text-xl">🛠 自定义关卡工坊 · 魔鬼试炼编辑器</h2>
              <div className="text-[11px] font-bold text-ink-soft">
                自由组合战场、天气、1~5 波怪潮、双周本 Boss 同场与全局危机词条，导出短分享码单人 / 2P / 3P 挑战！
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="storybook-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-cream p-1.5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Presets + Title + Share Code Import/Export Bar */}
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          <div className="flex flex-col gap-1.5 rounded-2xl border-2 border-ink bg-[#fefce8] p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-black text-ink">🏷 关卡名称 &amp; 官方魔鬼预设</span>
              <div className="flex flex-wrap gap-1">
                {WORKSHOP_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => {
                      setCfg({ ...pr.config, bossIds: [...pr.config.bossIds], crisisIds: [...pr.config.crisisIds] });
                      setImportMsg(null);
                    }}
                    className="rounded-lg border border-ink bg-white px-2 py-0.5 text-[10px] font-black text-[#7c3aed] hover:bg-[#f3e8ff]"
                  >
                    ⚡ {pr.badge}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              value={cfg.title}
              maxLength={24}
              onChange={(e) => setCfg((p) => ({ ...p, title: e.target.value }))}
              placeholder="输入你的关卡名（如：双龙暴雪地狱）"
              className="min-h-[40px] w-full rounded-xl border-2 border-ink bg-white px-3 text-xs font-black outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5 rounded-2xl border-2 border-ink bg-[#f5f3ff] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#581c87]">🔗 关卡短分享码（发群秒开！）</span>
              <button
                type="button"
                data-testid="workshop-copy-code"
                onClick={handleCopyCode}
                className="storybook-btn flex min-h-[34px] items-center gap-1 rounded-xl bg-[#fde047] px-2.5 py-1 text-[11px] font-black text-ink"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-green-700" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? '已复制分享码!' : '复制 WW33 码'}
              </button>
            </div>
            <div
              data-testid="workshop-share-code"
              className="truncate rounded-lg border border-ink/30 bg-white px-2 py-1 font-mono text-[10px] font-bold text-[#581c87] select-all"
            >
              {shareCode}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                data-testid="workshop-import-input"
                value={importInput}
                onChange={(e) => setImportInput(e.target.value)}
                placeholder="粘贴好友的 WW33-... 分享码"
                className="min-h-[38px] flex-1 rounded-xl border-2 border-ink bg-white px-2.5 font-mono text-[11px] font-bold outline-none"
              />
              <button
                type="button"
                data-testid="workshop-import-btn"
                onClick={handleImportCode}
                className="storybook-btn flex min-h-[38px] items-center gap-1 rounded-xl bg-[#38bdf8] px-3 text-xs font-black text-white"
              >
                <Download className="h-3.5 w-3.5" />导入
              </button>
            </div>
            {importMsg && (
              <div className={`text-[10px] font-black ${importMsg.ok ? 'text-[#15803d]' : 'text-[#dc2626]'}`}>
                {importMsg.text}
              </div>
            )}
          </div>
        </div>

        {/* Configuration Grid */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {/* Left: Battlefield, Weather, Waves & Density */}
          <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-ink bg-white p-3">
            <div>
              <div className="mb-1 text-xs font-black text-ink">1. 选择主题战场（4 张任选）</div>
              <div className="grid grid-cols-2 gap-1.5">
                {SELECTABLE_BATTLEFIELDS.map((bf) => (
                  <button
                    key={bf.id}
                    type="button"
                    onClick={() => setCfg((p) => ({ ...p, mapId: bf.id as SelectableMapId }))}
                    className={`storybook-btn flex min-h-[42px] items-center gap-1.5 rounded-xl px-2.5 py-1 text-left text-[11px] font-black ${
                      cfg.mapId === bf.id ? 'bg-[#fde047] ring-2 ring-ink' : 'bg-cream'
                    }`}
                  >
                    <span>{bf.icon}</span>
                    <span className="truncate">{bf.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 text-xs font-black text-ink">2. 天气效果覆写</div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {WORKSHOP_WEATHER_OPTIONS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setCfg((p) => ({ ...p, weather: w.id as WorkshopWeatherOverride }))}
                    className={`min-h-[38px] rounded-xl border-2 px-2 py-1 text-[10px] font-black ${
                      cfg.weather === w.id ? 'border-ink bg-[#bae6fd] text-ink' : 'border-ink/30 bg-white text-ink-soft'
                    }`}
                  >
                    {w.icon} {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="mb-1 text-xs font-black text-ink">3. 小怪波次（1~5 波）</div>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCfg((p) => ({ ...p, waves: n }))}
                      className={`min-h-[40px] flex-1 rounded-xl border-2 text-xs font-black ${
                        cfg.waves === n ? 'border-ink bg-[#fde047]' : 'border-ink/30 bg-cream'
                      }`}
                    >
                      {n}波
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs font-black text-ink">4. 怪群规格</div>
                <div className="flex gap-1">
                  {(
                    [
                      { id: 'normal', label: '标准' },
                      { id: 'swarm', label: '狂潮' },
                      { id: 'elite', label: '红名' },
                    ] as Array<{ id: WorkshopMobDensity; label: string }>
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setCfg((p) => ({ ...p, mobDensity: d.id }))}
                      className={`min-h-[40px] flex-1 rounded-xl border-2 text-[11px] font-black ${
                        cfg.mobDensity === d.id ? 'border-ink bg-[#fecdd3] text-[#9f1239]' : 'border-ink/30 bg-cream'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: 6 Weekly Bosses (Dual Boss!) + Global Crisis Affixes */}
          <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-ink bg-white p-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-black text-phrolova">
                <span>5. 关底 Boss（1~2 只，支持双周本同场！）</span>
                <span className="rounded-full bg-[#fee2e2] px-2 py-0.5 text-[10px]">已选 {cfg.bossIds.length}/2</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {ALL_BOSS_IDS.map((bid) => {
                  const def = getBossDef(bid)!;
                  const picked = cfg.bossIds.includes(bid);
                  return (
                    <button
                      key={bid}
                      type="button"
                      onClick={() => toggleBoss(bid)}
                      className={`flex min-h-[58px] flex-col items-center justify-center rounded-xl border-2 p-1 text-center transition ${
                        picked ? 'border-[#dc2626] bg-[#fef08a] ring-1 ring-[#dc2626]' : 'border-ink/30 bg-cream hover:bg-white'
                      }`}
                    >
                      <img src={getEchoUrl(bid)} alt={def.name} className="h-8 w-8 object-contain" />
                      <span className="text-[10px] font-black text-ink">{def.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center gap-1 text-xs font-black text-ink">
                <Flame className="h-3.5 w-3.5 text-[#dc2626]" />6. 附加危机词条（已选 {cfg.crisisIds.length} 项）
              </div>
              <div className="grid max-h-32 grid-cols-2 gap-1 overflow-y-auto pr-1">
                {universalCrisis.map((m) => {
                  const active = cfg.crisisIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleCrisis(m.id)}
                      className={`min-h-[36px] rounded-xl border-2 px-2 py-1 text-left text-[10px] font-black ${
                        active ? 'border-[#dc2626] bg-[#fee2e2] text-[#991b1b]' : 'border-ink/30 bg-cream text-ink-soft'
                      }`}
                    >
                      {m.name} ({m.stars}★)
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Launch Bar */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="workshop-launch-solo"
            onClick={() => onLaunchSolo(cfg)}
            className="storybook-btn flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#7c3aed] via-[#db2777] to-[#f97316] px-4 py-2.5 text-sm font-black text-white"
          >
            <Play className="h-4 w-4 fill-white" />单人立即挑战「{cfg.title || '自定义试炼'}」
          </button>
          <button
            type="button"
            onClick={() => onLaunchCoopWithCode(shareCode, cfg)}
            className="storybook-btn flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#4ade80] to-[#fde047] px-4 py-2.5 text-xs font-black text-ink sm:text-sm"
          >
            <Users className="h-4 w-4" />带此关卡进 2P/3P 联机建房
            <Sparkles className="h-3.5 w-3.5 text-[#b45309]" />
          </button>
        </div>
      </div>
    </div>
  );
};
