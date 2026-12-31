import React, { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import type { UpgradeChoice, UpgradeMetaphorId } from '../game/types';

interface LevelUpModalProps {
  level: number;
  choices: UpgradeChoice[];
  onSelect: (id: UpgradeMetaphorId) => void;
  coopSync?: {
    myPicked: boolean;
    matePicked: boolean;
    timerSec: number;
  } | null;
}

export const LevelUpModal: React.FC<LevelUpModalProps> = ({ level, choices, onSelect, coopSync }) => {
  useEffect(() => {
    if (coopSync?.myPicked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Digit1' && choices[0]) onSelect(choices[0].id);
      else if (e.code === 'Digit2' && choices[1]) onSelect(choices[1].id);
      else if (e.code === 'Digit3' && choices[2]) onSelect(choices[2].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choices, onSelect, coopSync?.myPicked]);

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#281b28]/78 p-2 sm:p-4">
      <div className="storybook-panel picnic-stripe storybook-scroll flex max-h-[92vh] w-full max-w-4xl flex-col gap-3 overflow-y-auto rounded-[28px] p-4 sm:gap-4 sm:rounded-[32px] md:p-7 animate-pop-in">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-[#fde047] px-3 py-0.5 text-xs font-black">
              <Sparkles className="h-3.5 w-3.5" />深坠异想奇境 · Lv.{level}
            </div>
            <h2 className="mt-1 text-xl font-black text-ink sm:text-2xl">
              {coopSync?.myPicked ? '✓ 已选定！等待队友完成选卡...' : '选择一枚奇境隐喻！（1 / 2 / 3）'}
            </h2>
          </div>
          {coopSync && (
            <div className="flex flex-col items-end gap-1">
              <span className="rounded-full border-2 border-ink bg-[#dc2626] px-3 py-0.5 text-xs font-black text-white">
                ⏳ {Math.ceil(coopSync.timerSec)}s 后自动选卡
              </span>
              <span className={`rounded-full border border-ink px-2.5 py-0.5 text-[11px] font-black ${coopSync.matePicked ? 'bg-[#4ade80] text-[#14532d]' : 'bg-white text-ink-soft'}`}>
                {coopSync.matePicked ? '✓ 队友已选定' : '等待队友选卡...'}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {choices.map((ch, idx) => (
            <div
              key={ch.id}
              className={`flex flex-col justify-between rounded-[24px] p-4 shadow-card-sm ${
                ch.isMetamorphosis
                  ? 'border-[3.5px] border-[#ca8a04] bg-gradient-to-b from-[#fefce8] via-[#fffbeb] to-[#fef08a]/65 ring-2 ring-[#fde047]'
                  : 'border-[3px] border-ink bg-white'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 text-2xl ${ch.isMetamorphosis ? 'border-[#ca8a04] bg-[#fde047]' : 'border-ink bg-cream'}`}>{ch.icon}</span>
                  <div>
                    <div className="flex flex-wrap items-center gap-1">
                      {ch.isMetamorphosis && (
                        <span className="rounded-full bg-gradient-to-r from-[#d97706] to-[#eab308] px-2 py-0.5 text-[10px] font-black text-white">★ 心象蜕变</span>
                      )}
                      <span className="rounded-full bg-[#fef08a] px-2 py-0.5 text-[10px] font-black text-ink">{ch.tag}</span>
                    </div>
                    <div className="mt-0.5 text-base font-black text-ink">{ch.name}</div>
                  </div>
                </div>
                <p className="mt-3 text-sm font-bold leading-snug text-ink">{ch.description}</p>
                {ch.tradeoff && (
                  <div className="mt-2 rounded-xl border border-[#dc2626]/60 bg-[#fee2e2] px-2.5 py-1 text-[11px] font-black text-[#991b1b]">
                    ⚠ {ch.tradeoff}
                  </div>
                )}
                <div className="mt-2 border-t border-dashed border-ink/25 pt-2 text-[11px] italic text-ink-soft">{ch.flavor}</div>
              </div>
              <button
                type="button"
                disabled={Boolean(coopSync?.myPicked)}
                onClick={() => onSelect(ch.id)}
                className={`storybook-btn mt-3 w-full rounded-xl py-2 text-sm font-black disabled:opacity-50 ${
                  ch.isMetamorphosis
                    ? 'bg-gradient-to-r from-[#eab308] via-[#facc15] to-[#f59e0b] text-[#422006]'
                    : 'bg-gradient-to-b from-[#ffe066] to-[#f5b942] text-ink'
                }`}
              >
                {coopSync?.myPicked ? '等待队友选卡...' : `选择 [${idx + 1}] · Lv.${ch.level}`}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
