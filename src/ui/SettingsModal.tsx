import React, { useRef, useState } from 'react';
import { Gamepad2, Music, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { exportSaveCode, importSaveCode } from '../game/MetaStorage';
import type { GameSettings, MetaSave } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  metaSave: MetaSave;
  localMusicName: string | null;
  gamepadName: string | null;
  onLoadLocalMusic: (file: File) => Promise<{ ok: boolean; error?: string; trackName?: string }>;
  onUnloadLocalMusic: () => void;
  onImportSave: (next: MetaSave) => void;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  metaSave,
  localMusicName,
  gamepadName,
  onLoadLocalMusic,
  onUnloadLocalMusic,
  onImportSave,
  onChange,
  onClose,
}) => {
  const [backupText, setBackupText] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const [musicMsg, setMusicMsg] = useState('');
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const patch = (p: Partial<GameSettings>) => onChange({ ...settings, ...p });

  const handleAudioPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await onLoadLocalMusic(file);
    if (res.ok) setMusicMsg(`✓ 已加载「${res.trackName}」· 战场光环将随低频鼓点实时跳动！`);
    else setMusicMsg(`⚠ ${res.error ?? '加载失败'}`);
    e.target.value = '';
  };

  const handleExport = () => {
    const code = exportSaveCode(metaSave);
    setBackupText(code);
    void navigator.clipboard?.writeText(code);
    setBackupMsg('✓ 已导出存档码并复制到剪贴板！');
  };

  const handleImport = () => {
    const res = importSaveCode(backupText);
    if (res.ok) {
      onImportSave(res.save);
      setBackupMsg('✓ 存档码导入成功并已生效！');
    } else {
      setBackupMsg(`⚠ ${res.error}`);
    }
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#3b2820]/78 p-2 sm:p-4">
      <div className="storybook-panel storybook-scroll flex max-h-[92vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-[28px] p-4 sm:p-6 animate-pop-in">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-ink">设置与节拍校准</h2>
          <button type="button" onClick={onClose} className="storybook-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-cream p-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Control mode selector (Auto / Touch / KBM) */}
        <div className="rounded-2xl border-2 border-ink bg-white p-3">
          <div className="mb-1.5 text-xs font-black text-ink">操控模式（PC 调试手机布局可切「强制触控」）</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'auto', label: '自动检测', desc: '按设备自适应' },
                { id: 'touch', label: '强制触控', desc: '虚拟摇杆+轮盘' },
                { id: 'kbm', label: '纯键鼠', desc: 'PC 键帽HUD' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => patch({ controlMode: opt.id })}
                className={`min-h-[42px] rounded-xl border-2 px-1.5 py-1 text-center transition ${
                  (settings.controlMode ?? 'auto') === opt.id
                    ? 'border-ink bg-[#fde047] font-black text-ink'
                    : 'border-ink/30 bg-cream text-ink-soft hover:bg-[#fef9c3]'
                }`}
              >
                <div className="text-[11px] font-black">{opt.label}</div>
                <div className="text-[9px] font-bold">{opt.desc}</div>
              </button>
            ))}
          </div>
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
        <div className="rounded-2xl border-2 border-ink bg-white p-3">
          <div className="mb-2 text-xs font-black text-ink">VFX 2.0 画质档位</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'ultra', label: '极致光效', desc: '双通道辉光+色散' },
                { id: 'standard', label: '标准', desc: '均衡光晕 60fps' },
                { id: 'performance', label: '流畅省电', desc: '关闭离屏模糊' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => patch({ vfxQuality: opt.id })}
                className={`rounded-xl border-2 px-2 py-1.5 text-center transition ${
                  settings.vfxQuality === opt.id
                    ? 'border-ink bg-[#fde047] font-black text-ink'
                    : 'border-ink/30 bg-cream text-ink-soft hover:bg-[#fef9c3]'
                }`}
              >
                <div className="text-[11px] font-black">{opt.label}</div>
                <div className="text-[9px] font-bold">{opt.desc}</div>
              </button>
            ))}
          </div>
          <div className="mt-2.5 border-t border-ink/15 pt-2">
            <div className="flex justify-between text-[11px] font-black text-ink">
              <span>队友特效透明度（联机预留）</span>
              <span>{Math.round((settings.teammateVfxOpacity ?? 0.75) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={settings.teammateVfxOpacity ?? 0.75}
              onChange={(e) => patch({ teammateVfxOpacity: Number(e.target.value) })}
              className="mt-1 w-full accent-[#a855f7]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-ink bg-white px-2.5 py-2 text-[11px] font-black">
            <span>伤害数字</span>
            <input
              type="checkbox"
              checked={settings.showDamageNumbers}
              onChange={(e) => patch({ showDamageNumbers: e.target.checked })}
              className="h-4 w-4 accent-[#6e9be8]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-ink bg-white px-2.5 py-2 text-[11px] font-black">
            <span>震屏打击</span>
            <input
              type="checkbox"
              checked={settings.screenShake}
              onChange={(e) => patch({ screenShake: e.target.checked })}
              className="h-4 w-4 accent-[#f59e0b]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-ink bg-white px-2.5 py-2 text-[11px] font-black">
            <span>连招提示</span>
            <input
              type="checkbox"
              checked={settings.showComboHints}
              onChange={(e) => patch({ showComboHints: e.target.checked })}
              className="h-4 w-4 accent-[#22c55e]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-ink bg-white px-2.5 py-2 text-[11px] font-black">
            <span>显示引擎性能监控</span>
            <input
              type="checkbox"
              checked={Boolean(settings.showPerfMonitor)}
              onChange={(e) => patch({ showPerfMonitor: e.target.checked })}
              className="h-4 w-4 accent-[#a855f7]"
            />
          </label>
          <label className="col-span-2 flex cursor-pointer items-center justify-between rounded-xl border-2 border-ink bg-[#eff6ff] px-2.5 py-2 text-[11px] font-black">
            <span className="flex items-center gap-1.5">
              <Gamepad2 className="h-4 w-4 text-[#0284c7]" />
              <span>手柄震动反馈 (Dual-Rumble){gamepadName ? ` · 已连接: ${gamepadName}` : ' · 支持 Xbox / PS / Switch Pro 即插即用'}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.gamepadVibration !== false}
              onChange={(e) => patch({ gamepadVibration: e.target.checked })}
              className="h-4 w-4 accent-[#0284c7]"
            />
          </label>
        </div>

        {/* Local Music MP3/WAV/OGG Dynamic Beat Mode */}
        <div className="rounded-2xl border-2 border-ink bg-gradient-to-r from-[#eef2ff] to-[#fdf2f8] p-3">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-xs font-black text-[#4338ca]">
              <Music className="h-4 w-4" />🎵 导入本地音乐（动态鼓点节拍战）
            </span>
            <div className="flex gap-1.5">
              <input
                ref={musicInputRef}
                type="file"
                accept="audio/mp3,audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg"
                onChange={handleAudioPick}
                className="hidden"
              />
              <button
                type="button"
                data-testid="settings-import-music-btn"
                onClick={() => musicInputRef.current?.click()}
                className="storybook-btn min-h-[34px] rounded-xl bg-[#fde047] px-2.5 py-1 text-[10px] font-black text-ink"
              >
                选择 MP3/WAV/OGG
              </button>
              {localMusicName && (
                <button
                  type="button"
                  onClick={() => {
                    onUnloadLocalMusic();
                    setMusicMsg('已卸载本地音乐，恢复默认合成器 BGM。');
                  }}
                  className="storybook-btn flex min-h-[34px] items-center gap-1 rounded-xl bg-[#fecdd3] px-2 py-1 text-[10px] font-black text-phrolova"
                >
                  <Trash2 className="h-3 w-3" />卸载
                </button>
              )}
            </div>
          </div>
          <div className="text-[10px] font-bold text-ink-soft">
            {localMusicName
              ? `当前音轨：${localMusicName}（支持直接将 MP3/WAV 拖入游戏窗口！踩中鼓点 ±120ms 触发 BEAT PERFECT +25% 伤害）`
              : '也可直接把本地 MP3/WAV/OGG 文件拖拽到游戏窗口，实时解析低频鼓点并点亮律动光环！'}
          </div>
          {musicMsg && <div className="mt-1 text-[10px] font-black text-[#4338ca]">{musicMsg}</div>}
        </div>

        {/* Save Backup Export / Import (Base64 + Deep Merge validated) */}
        <div className="rounded-2xl border-2 border-ink bg-white p-3">
          <div className="mb-1 flex items-center justify-between text-xs font-black">
            <span>存档备份（Base64 导出 / 导入）</span>
            <div className="flex gap-1.5">
              <button type="button" onClick={handleExport} className="rounded-lg border border-ink bg-[#dbeafe] px-2 py-0.5 text-[10px]">导出</button>
              <button type="button" onClick={handleImport} className="rounded-lg border border-ink bg-[#fde047] px-2 py-0.5 text-[10px]">导入</button>
            </div>
          </div>
          <textarea
            value={backupText}
            onChange={(e) => setBackupText(e.target.value)}
            placeholder="点「导出」生成存档码，或粘贴存档码后点「导入」"
            className="h-12 w-full rounded-xl border border-ink/40 bg-cream p-1.5 font-mono text-[10px] outline-none"
          />
          {backupMsg && <div className="mt-1 text-[10px] font-black text-phrolova">{backupMsg}</div>}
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
