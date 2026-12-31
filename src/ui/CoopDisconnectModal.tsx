import React from 'react';
import { Home, Play, WifiOff } from 'lucide-react';
import { getEmoteUrl } from '../engine/AssetLoader';

interface CoopDisconnectModalProps {
  reason: string;
  canConvertSinglePlayer: boolean;
  onConvertSinglePlayer: () => void;
  onReturnToMenu: () => void;
}

export const CoopDisconnectModal: React.FC<CoopDisconnectModalProps> = ({
  reason,
  canConvertSinglePlayer,
  onConvertSinglePlayer,
  onReturnToMenu,
}) => {
  return (
    <div className="pointer-events-auto safe-area-pad fixed inset-0 z-50 flex items-center justify-center bg-[#1c1320]/80 p-4">
      <div className="storybook-panel animate-pop-in flex w-full max-w-md flex-col items-center gap-3.5 rounded-[28px] bg-[#fffcf5] p-5 text-center">
        <div className="flex items-center gap-3">
          <img src={getEmoteUrl('phoebe', 3)} alt="" className="h-14 w-14 object-contain" />
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-ink bg-[#fecdd3]">
            <WifiOff className="h-6 w-6 text-[#be123c]" />
          </div>
          <img src={getEmoteUrl('phrolova', 3)} alt="" className="h-14 w-14 object-contain" />
        </div>

        <div>
          <h3 className="text-lg font-black text-ink">2P 联机连接已中断</h3>
          <p className="mt-1 rounded-xl border border-ink/20 bg-[#fef2f2] px-3 py-1.5 text-xs font-bold text-[#991b1b]">
            {reason || '队友已离开或网络通道超时断开'}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row">
          {canConvertSinglePlayer && (
            <button
              type="button"
              onClick={onConvertSinglePlayer}
              className="storybook-btn flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#bbf7d0] to-[#4ade80] px-4 py-2 text-xs font-black text-[#14532d]"
            >
              <Play className="h-4 w-4 fill-current" />
              转为单人继续本局
            </button>
          )}
          <button
            type="button"
            onClick={onReturnToMenu}
            className="storybook-btn flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#fde047] px-4 py-2 text-xs font-black text-ink"
          >
            <Home className="h-4 w-4" />
            安全返回主菜单
          </button>
        </div>
      </div>
    </div>
  );
};
