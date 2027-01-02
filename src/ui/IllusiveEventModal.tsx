import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { getEmoteUrl } from '../engine/AssetLoader';
import type { IllusiveHudState } from '../game/types';
import { ILLUSIVE_EVENT_MAP } from '../modes/IllusiveEvents';

interface IllusiveEventModalProps {
  illusive: IllusiveHudState;
  coopActive: boolean;
  onChoose: (choiceId: string) => void;
  onContinue: () => void;
}

const TONE_STYLE: Record<'safe' | 'risky' | 'chaotic', { bg: string; badge: string; label: string }> = {
  safe: { bg: 'bg-[#ecfdf5] hover:bg-[#d1fae5]', badge: 'bg-[#16a34a] text-white', label: '稳健收益' },
  risky: { bg: 'bg-[#fff7ed] hover:bg-[#ffedd5]', badge: 'bg-[#ea580c] text-white', label: '高危高报' },
  chaotic: { bg: 'bg-[#fdf2f8] hover:bg-[#fce7f3]', badge: 'bg-[#db2777] text-white', label: '整活豪赌' },
};

export const IllusiveEventModal: React.FC<IllusiveEventModalProps> = ({
  illusive,
  coopActive,
  onChoose,
  onContinue,
}) => {
  const ev = illusive.activeEventId ? ILLUSIVE_EVENT_MAP[illusive.activeEventId] : null;
  if (!ev) return null;

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#231426]/85 p-2 sm:p-4">
      <div className="storybook-panel picnic-stripe flex max-h-[94vh] w-full max-w-3xl flex-col gap-3 overflow-y-auto rounded-[28px] p-4 sm:p-6 animate-pop-in">
        {/* Visual Novel Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink/20 pb-2">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-black text-phrolova">
              <Sparkles className="h-3.5 w-3.5" />
              <span>🎭 黎那汐塔表情包相声奇遇 · {ev.location}</span>
            </div>
            <h2 className="mt-0.5 text-lg font-black text-ink sm:text-2xl">《{ev.title}》</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full border border-ink bg-[#fef9c3] px-2.5 py-0.5 text-xs font-black">🪙 {illusive.coins}</span>
            {coopActive && !illusive.eventOutcome && (
              <span className="rounded-full border border-ink bg-[#dc2626] px-2.5 py-0.5 text-xs font-black text-white">
                投票 {Math.ceil(illusive.voteTimerSec)}s
              </span>
            )}
          </div>
        </div>

        {/* Emote Banter Stage (Uses existing 20 transparent Q-version emotes!) */}
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-ink bg-white/95 p-3">
          {ev.lines.map((line, idx) => {
            const alignRight = idx % 2 === 1;
            return (
              <div
                key={idx}
                className={`flex items-center gap-2.5 animate-pop-in ${alignRight ? 'flex-row-reverse text-right' : 'flex-row text-left'}`}
              >
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-ink bg-cream p-1 shadow-sm sm:h-18 sm:w-18">
                  <img
                    src={getEmoteUrl(line.char, line.emote)}
                    alt={line.speaker}
                    className="h-full w-full object-contain animate-[bounce_2.6s_ease-in-out_infinite]"
                  />
                </div>
                <div className="flex-1 rounded-2xl border-2 border-ink/30 bg-[#fffdf7] px-3 py-2">
                  <div className="text-[11px] font-black text-phrolova">{line.speaker}</div>
                  <div className="mt-0.5 text-xs font-bold leading-snug text-ink sm:text-sm">“{line.text}”</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Outcome Box OR 3 Choices */}
        {illusive.eventOutcome ? (
          <div className="flex flex-col gap-3 rounded-2xl border-2 border-[#ca8a04] bg-[#fefce8] p-4 text-center animate-pop-in">
            <div className="text-sm font-black text-ink sm:text-base">{illusive.eventOutcome}</div>
            <button
              type="button"
              onClick={onContinue}
              className={`storybook-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-black text-white ${
                illusive.eventAmbushPending
                  ? 'bg-gradient-to-r from-[#dc2626] to-[#f97316]'
                  : 'bg-gradient-to-r from-[#2563eb] to-[#9333ea]'
              }`}
            >
              <span>{illusive.eventAmbushPending ? '☠ 迎战 120 级红名伏击（双倍金遗物）！' : '继续踏上分支地图'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {ev.choices.map((ch, idx) => {
              const tone = TONE_STYLE[ch.riskTone];
              const p1Here = illusive.voteP1 === ch.id;
              const p2Here = illusive.voteP2 === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onChoose(ch.id)}
                  className={`storybook-btn flex min-h-[52px] w-full flex-col items-start justify-between gap-1 rounded-2xl border-2 border-ink px-3.5 py-2.5 text-left transition sm:flex-row sm:items-center ${tone.bg} ${
                    p1Here || p2Here ? 'ring-2 ring-[#dc2626]' : ''
                  }`}
                >
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-md px-1.5 py-0.5 text-[9px] font-black ${tone.badge}`}>
                        选项 {idx + 1} · {tone.label}
                      </span>
                      <span className="text-xs font-black text-ink sm:text-sm">{ch.label}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold text-ink-soft">{ch.tag}</div>
                  </div>
                  {(p1Here || p2Here) && coopActive && (
                    <div className="flex items-center gap-1">
                      {p1Here && <span className="rounded-full border border-ink bg-[#0284c7] px-2 py-0.5 text-[10px] font-black text-white">P1 投票</span>}
                      {p2Here && <span className="rounded-full border border-ink bg-[#db2777] px-2 py-0.5 text-[10px] font-black text-white">P2 投票</span>}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
