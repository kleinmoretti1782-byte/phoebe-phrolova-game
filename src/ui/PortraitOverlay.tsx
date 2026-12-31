import React from 'react';
import { RotateCw } from 'lucide-react';
import { getEmoteUrl } from '../engine/AssetLoader';

interface PortraitOverlayProps {
  onContinuePortrait: () => void;
}

export const PortraitOverlay: React.FC<PortraitOverlayProps> = ({ onContinuePortrait }) => {
  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#281b28]/92 p-5 text-center">
      <div className="storybook-panel picnic-stripe flex w-full max-w-xs flex-col items-center gap-3 rounded-[28px] p-5 animate-pop-in">
        <div className="flex items-center gap-3">
          <img src={getEmoteUrl('phoebe', 2)} alt="菲比" className="h-16 w-16 rounded-2xl border-2 border-ink bg-[#e0ecff] object-contain p-1" />
          <RotateCw className="h-8 w-8 animate-spin text-phrolova" style={{ animationDuration: '3.2s' }} />
          <img src={getEmoteUrl('phrolova', 1)} alt="弗洛洛" className="h-16 w-16 rounded-2xl border-2 border-ink bg-[#fce7f3] object-contain p-1" />
        </div>
        <h2 className="text-lg font-black text-ink">请旋转手机至横屏游玩！</h2>
        <p className="text-xs font-bold leading-relaxed text-ink-soft">
          横屏视野更开阔，左手虚拟摇杆 + 右手《鸣潮》扇形轮盘操作最丝滑！
        </p>
        <button
          type="button"
          onClick={onContinuePortrait}
          className="mt-1 min-h-[40px] rounded-xl border border-ink/40 bg-white/80 px-4 py-1.5 text-[11px] font-bold text-ink-soft hover:bg-cream"
        >
          暂时竖屏继续
        </button>
      </div>
    </div>
  );
};
