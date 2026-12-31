import React from 'react';
import { Home, Play, RotateCcw, Settings } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onOpenSettings,
  onMenu,
}) => (
  <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#3b2820]/76 p-3 sm:p-4">
    <div className="storybook-panel storybook-scroll flex max-h-[92vh] w-full max-w-sm flex-col items-center gap-2.5 overflow-y-auto rounded-[28px] p-5 animate-pop-in sm:gap-3 sm:p-6">
      <h2 className="text-2xl font-black text-ink">中场休息中~</h2>
      <p className="text-xs font-bold text-ink-soft">趁现在补两口烤串，马上继续第4拍！</p>

      <div className="mt-2 flex w-full flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="storybook-btn flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#ffe066] to-[#f5b942] py-3 text-base font-black text-ink"
        >
          <Play className="h-5 w-5 fill-ink" />
          继续协奏 (Esc)
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="storybook-btn flex items-center justify-center gap-2 rounded-2xl bg-cream py-2.5 text-sm font-black text-ink"
        >
          <Settings className="h-4 w-4" />
          设置与延迟校准
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="storybook-btn flex items-center justify-center gap-2 rounded-2xl bg-[#dbeafe] py-2.5 text-sm font-black text-ink"
        >
          <RotateCcw className="h-4 w-4" />
          同种子重开
        </button>
        <button
          type="button"
          onClick={onMenu}
          className="storybook-btn flex items-center justify-center gap-2 rounded-2xl bg-[#ffe4e6] py-2.5 text-sm font-black text-phrolova"
        >
          <Home className="h-4 w-4" />
          返回主菜单
        </button>
      </div>
    </div>
  </div>
);
