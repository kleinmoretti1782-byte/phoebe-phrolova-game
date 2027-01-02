import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { LoadedAssets } from '../engine/AssetLoader';
import { generateSharePosterDataUrlAsync } from '../game/PosterGenerator';
import type { RunSummary } from '../game/types';

interface SharePosterModalProps {
  summary: RunSummary;
  assets: LoadedAssets | null;
  onClose: () => void;
}

export const SharePosterModal: React.FC<SharePosterModalProps> = ({ summary, assets, onClose }) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    void generateSharePosterDataUrlAsync(summary, assets).then((url) => {
      if (alive) setDataUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [summary, assets]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = summary.coopSummary
      ? `phoebe_phrolova_2P_${summary.coopSummary.roomCode}_${summary.victory ? 'clear' : 'run'}.png`
      : `phoebe_phrolova_${summary.seed}_${summary.victory ? 'clear' : 'run'}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleCopySeedLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', summary.seed);
    url.searchParams.set('mode', 'challenge');
    void navigator.clipboard?.writeText(url.toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-[#2e1f1a]/78 p-4">
      <div className="storybook-panel flex max-h-[92vh] w-full max-w-lg flex-col items-center gap-3 rounded-[28px] p-5 animate-pop-in">
        <div className="flex w-full items-center justify-between">
          <h2 className="text-lg font-black text-ink">
            {summary.coopSummary ? 'v3.2 双人共斗典藏海报（900×1200 高清 PNG）' : '战绩纪念海报（900×1200 高清 PNG）'}
          </h2>
          <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="storybook-scroll flex w-full flex-1 justify-center overflow-y-auto rounded-2xl border-2 border-ink bg-[#f5e7ce] p-2">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt="菲比啾比与弗诺诺 战绩海报"
              className="max-h-[62vh] w-auto rounded-xl shadow-md"
            />
          ) : (
            <div className="py-20 text-sm font-black text-ink-soft">正在冲印杂志海报…</div>
          )}
        </div>

        <div className="flex w-full gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="storybook-btn flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#ffe066] to-[#f5b942] py-2.5 text-sm font-black text-ink"
          >
            <Download className="h-4 w-4" />
            下载战绩海报 PNG
          </button>
          <button
            type="button"
            onClick={handleCopySeedLink}
            className="storybook-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#fce7f3] px-4 py-2.5 text-sm font-black text-ink"
          >
            {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            {copied ? '已复制链接!' : '复制挑战链接'}
          </button>
        </div>
      </div>
    </div>
  );
};
