import React from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import type { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  const patch = (p: Partial<GameSettings>) => onChange({ ...settings, ...p });

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#3b2820]/45 p-4 backdrop-blur-sm">
      <div className="storybook-panel flex w-full max-w-md flex-col gap-4 rounded-[28px] p-6 animate-pop-in">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-ink">设置与节拍校准</h2>
          <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Forgiving beat mode */}
        <label className="flex cursor-pointer items-center justify-between rounded-2xl border-2 border-ink bg-white p-3">
          <div>
            <div className="text-sm font-black text-ink">节拍辅助宽容模式</div>
            <div className="text-xs font-bold text-ink-soft">放宽 Perfect / Good 判定窗口 (+40~55ms)</div>
          </div>
          <input
            type="checkbox"
            checked={settings.forgivingBeat}
            onChange={(e) => patch({ forgivingBeat: e.target.checked })}
            className="h-5 w-5 accent-[#e11d48]"
          />
        </label>

        {/* Audio latency offset */}
        <div className="rounded-2xl border-2 border-ink bg-white p-3">
          <div className="flex justify-between text-sm font-black">
            <span>音频延迟校准</span>
            <span className="font-mono text-phrolova">
              {settings.audioOffsetMs >= 0 ? `+${settings.audioOffsetMs}` : settings.audioOffsetMs} ms
            </span>
          </div>
          <input
            type="range"
            min={-150}
            max={150}
            step={5}
            value={settings.audioOffsetMs}
            onChange={(e) => patch({ audioOffsetMs: Number(e.target.value) })}
            className="mt-2 w-full accent-[#e11d48]"
          />
          <div className="mt-1 flex justify-between text-[10px] font-bold text-ink-soft">
            <span>提前 (-150ms)</span>
            <span>默认 (0)</span>
            <span>滞后 (+150ms)</span>
          </div>
        </div>

        {/* Volumes */}
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-black">总静音</span>
            <button
              type="button"
              onClick={() => patch({ muted: !settings.muted })}
              className={`storybook-btn flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-black ${
                settings.muted ? 'bg-[#fecdd3]' : 'bg-[#dcfce7]'
              }`}
            >
              {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              {settings.muted ? '已静音' : '开启'}
            </button>
          </div>
          <div>
            <div className="flex justify-between text-xs font-black">
              <span>背景乐音量</span>
              <span>{Math.round(settings.bgmVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.bgmVolume}
              onChange={(e) => patch({ bgmVolume: Number(e.target.value) })}
              className="mt-1 w-full accent-[#6e9be8]"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-black">
              <span>音效音量</span>
              <span>{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => patch({ sfxVolume: Number(e.target.value) })}
              className="mt-1 w-full accent-[#f59e0b]"
            />
          </div>
        </div>

        {/* Visual toggles */}
        <div className="grid grid-cols-2 gap-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-ink bg-white px-3 py-2 text-xs font-black">
            <span>伤害数字</span>
            <input
              type="checkbox"
              checked={settings.showDamageNumbers}
              onChange={(e) => patch({ showDamageNumbers: e.target.checked })}
              className="h-4 w-4 accent-[#6e9be8]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-ink bg-white px-3 py-2 text-xs font-black">
            <span>震屏打击感</span>
            <input
              type="checkbox"
              checked={settings.screenShake}
              onChange={(e) => patch({ screenShake: e.target.checked })}
              className="h-4 w-4 accent-[#f59e0b]"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="storybook-btn w-full rounded-2xl bg-[#fde047] py-2.5 text-sm font-black text-ink"
        >
          保存并返回
        </button>
      </div>
    </div>
  );
};
