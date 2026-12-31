import React from 'react';
import { Download, Smile, X } from 'lucide-react';
import { getEmoteUrl } from '../engine/AssetLoader';
import { EMOTE_CATALOG } from '../game/BanterSystem';

interface EmoteGalleryModalProps {
  onClose: () => void;
}

export const EmoteGalleryModal: React.FC<EmoteGalleryModalProps> = ({ onClose }) => {
  const handleDownload = (char: 'phoebe' | 'phrolova', index: 0 | 1 | 2 | 3 | 4 | 5, code: string) => {
    const a = document.createElement('a');
    a.href = getEmoteUrl(char, index);
    a.download = `${char}_${code}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#3b2820]/78 p-2 sm:p-4">
      <div className="storybook-panel picnic-stripe flex max-h-[92vh] w-full max-w-4xl flex-col gap-3 rounded-[28px] p-4 sm:gap-4 sm:rounded-[32px] md:p-6 animate-pop-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-ink bg-[#dbeafe]">
              <Smile className="h-5 w-5 text-phoebe" />
            </div>
            <div>
              <h2 className="text-xl font-black text-ink">角色透明底表情包大图鉴（12 枚）</h2>
              <div className="text-xs font-bold text-ink-soft">点击任意表情即可一键保存透明 PNG · 局内按 1~6 随时弹出整活！</div>
            </div>
          </div>

          <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="storybook-scroll grid flex-1 grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
          {EMOTE_CATALOG.map((em) => (
            <div
              key={`${em.char}_${em.index}`}
              className="flex flex-col justify-between rounded-2xl border-[2.5px] border-ink bg-white p-2.5 shadow-sm"
            >
              <div>
                <div
                  className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-ink/25"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #f0f0ea 25%, transparent 25%), linear-gradient(-45deg, #f0f0ea 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f0f0ea 75%), linear-gradient(-45deg, transparent 75%, #f0f0ea 75%)',
                    backgroundSize: '18px 18px',
                    backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                  }}
                >
                  <img
                    src={getEmoteUrl(em.char, em.index)}
                    alt={em.label}
                    className="h-full w-full object-contain p-1 transition-transform hover:scale-105"
                  />
                  <span className="absolute left-1.5 top-1.5 rounded-full border border-ink bg-cream px-1.5 text-[10px] font-black">
                    键 {em.hotkeyDesc}
                  </span>
                  <span
                    className={`absolute bottom-1.5 right-1.5 rounded-full border border-ink px-1.5 text-[9px] font-black text-white ${
                      em.char === 'phoebe' ? 'bg-phoebe' : 'bg-phrolova'
                    }`}
                  >
                    {em.char === 'phoebe' ? '菲比' : '弗诺诺'}
                  </span>
                </div>
                <div className="mt-2 text-center text-sm font-black text-ink">{em.label}</div>
                <div className="mt-0.5 text-center text-[10px] font-bold text-ink-soft leading-tight">
                  “{em.quote}”
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDownload(em.char, em.index, em.code)}
                className="storybook-btn mt-2.5 flex w-full items-center justify-center gap-1 rounded-xl bg-[#fef08a] py-1.5 text-xs font-black text-ink"
              >
                <Download className="h-3.5 w-3.5" />
                保存透明 PNG
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
