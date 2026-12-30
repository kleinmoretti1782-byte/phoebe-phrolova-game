import React, { useEffect } from 'react';
import { Lock, RefreshCw, Sparkles, Unlock } from 'lucide-react';
import type { UpgradeChoice } from '../game/types';

interface LevelUpModalProps {
  level: number;
  choices: UpgradeChoice[];
  rerollCost: number;
  totalTickets: number;
  onSelect: (choiceId: string) => void;
  onToggleLock: (choiceId: string) => void;
  onReroll: () => void;
}

export const LevelUpModal: React.FC<LevelUpModalProps> = ({
  level,
  choices,
  rerollCost,
  totalTickets,
  onSelect,
  onToggleLock,
  onReroll,
}) => {
  const canReroll = totalTickets >= rerollCost;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyR' && canReroll) {
        onReroll();
      } else if (e.code === 'Digit1' && choices[0]) {
        onSelect(choices[0].id);
      } else if (e.code === 'Digit2' && choices[1]) {
        onSelect(choices[1].id);
      } else if (e.code === 'Digit3' && choices[2]) {
        onSelect(choices[2].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canReroll, choices, onReroll, onSelect]);

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#3b2820]/45 p-4 backdrop-blur-sm">
      <div className="storybook-panel picnic-stripe flex w-full max-w-4xl flex-col gap-4 rounded-[32px] p-5 md:p-7 animate-pop-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-[#fde047] px-3 py-0.5 text-xs font-black">
              <Sparkles className="h-3.5 w-3.5" />
              LEVEL UP · Lv.{level}
            </div>
            <h2 className="mt-1 text-2xl font-black text-ink">挑一张强化乐章！（快捷键 1 / 2 / 3）</h2>
          </div>

          <button
            type="button"
            disabled={!canReroll}
            onClick={onReroll}
            className="storybook-btn flex items-center gap-1.5 rounded-2xl bg-[#dbeafe] px-4 py-2 text-sm font-black text-ink"
          >
            <RefreshCw className="h-4 w-4" />
            刷新 (R) · 🎫{rerollCost}
            <span className="ml-1 text-xs text-ink-soft">剩 {totalTickets}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {choices.map((ch, idx) => {
            const ownerColor =
              ch.owner === 'phoebe'
                ? 'bg-[#dbeafe] text-[#1e40af]'
                : ch.owner === 'phrolova'
                  ? 'bg-[#ffe4e6] text-[#9f1239]'
                  : ch.owner === 'duo'
                    ? 'bg-[#fef08a] text-[#854d0e]'
                    : 'bg-[#dcfce7] text-[#166534]';
            const ownerLabel =
              ch.owner === 'phoebe' ? '菲比专属' : ch.owner === 'phrolova' ? '弗诺诺专属' : ch.owner === 'duo' ? '双人羁绊' : '野餐补给';
            const evoReady = ch.evolutionHint?.includes('已就绪');

            return (
              <div
                key={ch.id}
                className="relative flex flex-col justify-between rounded-[24px] border-[3px] border-ink bg-white p-4 shadow-card-sm transition-transform hover:-translate-y-1"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLock(ch.id);
                  }}
                  className={`absolute right-3 top-3 rounded-xl border-2 border-ink p-1.5 ${
                    ch.locked ? 'bg-[#fde047]' : 'bg-cream hover:bg-[#fef3c7]'
                  }`}
                  title={ch.locked ? '取消锁定' : '锁定（刷新时保留）'}
                >
                  {ch.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5 text-ink-soft" />}
                </button>

                <button
                  type="button"
                  onClick={() => onSelect(ch.id)}
                  className="flex flex-1 flex-col text-left"
                >
                  <div className="flex items-center gap-2 pr-8">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-ink bg-cream text-2xl">
                      {ch.icon}
                    </span>
                    <div>
                      <span className={`inline-block rounded-full border border-ink/60 px-2 py-0.5 text-[10px] font-black ${ownerColor}`}>
                        {ownerLabel}
                      </span>
                      <div className="mt-0.5 text-base font-black text-ink">{ch.name}</div>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs font-black text-ink-soft">
                    <span>{ch.tag}</span>
                    <span className="text-phrolova">
                      {ch.kind === 'snack' ? '即时补给' : `Lv.${ch.level} / ${ch.maxLevel}`}
                    </span>
                  </div>

                  <p className="mt-2.5 flex-1 text-sm font-bold leading-snug text-ink">
                    {ch.description}
                  </p>

                  {ch.tradeoff && (
                    <div className="mt-2 rounded-xl border border-[#dc2626]/60 bg-[#fee2e2] px-2.5 py-1 text-[11px] font-black text-[#991b1b]">
                      ⚠ {ch.tradeoff}
                    </div>
                  )}

                  {ch.evolutionHint && (
                    <div
                      className={`mt-2.5 rounded-xl border border-ink/60 px-2.5 py-1 text-[11px] font-black ${
                        evoReady ? 'bg-[#fef08a] text-[#b45309]' : 'bg-cream text-ink-soft'
                      }`}
                    >
                      {evoReady ? '★ ' : '↳ '}
                      {ch.evolutionHint}
                    </div>
                  )}

                  <div className="mt-2 border-t border-dashed border-ink/25 pt-2 text-[11px] italic text-ink-soft">
                    {ch.flavor}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelect(ch.id)}
                  className="storybook-btn mt-3 w-full rounded-xl bg-gradient-to-b from-[#ffe066] to-[#f5b942] py-2 text-sm font-black text-ink"
                >
                  选择 [{idx + 1}]
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
