import React, { useState } from 'react';
import { BookOpen, Sparkles, Trophy, X } from 'lucide-react';
import { getEchoUrl } from '../engine/AssetLoader';
import { ALL_ECHO_IDS, ECHO_DEFS } from '../game/EchoSystem';
import { META_UPGRADE_DEFS, getUpgradeCost } from '../game/MetaStorage';
import type { MetaSave, MetaUpgrades } from '../game/types';

interface MetaShopModalProps {
  save: MetaSave;
  onBuyUpgrade: (key: keyof MetaUpgrades) => void;
  onClose: () => void;
}

export const MetaShopModal: React.FC<MetaShopModalProps> = ({ save, onBuyUpgrade, onClose }) => {
  const [tab, setTab] = useState<'shop' | 'echoes' | 'scores'>('echoes');

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#281b28]/55 p-4 backdrop-blur-sm">
      <div className="storybook-panel picnic-stripe flex max-h-[88vh] w-full max-w-4xl flex-col gap-4 rounded-[32px] p-5 md:p-6 animate-pop-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-ink bg-[#fde047]"><BookOpen className="h-5 w-5 text-ink" /></div>
            <div>
              <h2 className="text-xl font-black text-ink">声骸图鉴 &amp; 野餐手账</h2>
              <div className="text-xs font-bold text-ink-soft">演出票：<span className="font-black text-phrolova">🎫 {save.tickets}</span> · 已收录 {save.discoveredEchoes.length}/9 · 异相闪光 {save.discoveredShinyEchoes.length}/9</div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-2"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => setTab('echoes')} className={`storybook-btn flex items-center gap-1 rounded-2xl px-4 py-2 text-sm font-black ${tab === 'echoes' ? 'bg-[#fde047]' : 'bg-cream'}`}><Sparkles className="h-4 w-4" />声骸图鉴 (9)</button>
          <button type="button" onClick={() => setTab('shop')} className={`storybook-btn flex items-center gap-1 rounded-2xl px-4 py-2 text-sm font-black ${tab === 'shop' ? 'bg-[#dbeafe]' : 'bg-cream'}`}><Trophy className="h-4 w-4" />永久成长</button>
          <button type="button" onClick={() => setTab('scores')} className={`storybook-btn flex items-center gap-1 rounded-2xl px-4 py-2 text-sm font-black ${tab === 'scores' ? 'bg-[#ffe4e6]' : 'bg-cream'}`}>战绩记录</button>
        </div>

        <div className="storybook-scroll flex-1 overflow-y-auto pr-1">
          {tab === 'echoes' && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {ALL_ECHO_IDS.map((id) => {
                const def = ECHO_DEFS[id];
                const got = save.discoveredEchoes.includes(id);
                const shiny = save.discoveredShinyEchoes.includes(id);
                return (
                  <div key={id} className={`flex flex-col items-center rounded-2xl border-2 border-ink p-3 text-center ${got ? 'bg-white' : 'bg-[#ede5d8] opacity-75'}`}>
                    <div className="flex w-full justify-between text-[10px] font-black">
                      <span className="rounded bg-cream px-1.5">{def.cost}C · {def.tier}</span>
                      {shiny && <span>🌈 异相已录</span>}
                    </div>
                    <img src={getEchoUrl(id)} alt={def.name} className="my-1.5 h-20 w-20 object-contain" />
                    <div className="text-sm font-black text-ink">{def.name}</div>
                    <div className="mt-1 text-[10px] font-bold text-phrolova">Q: {def.qSkillName}</div>
                    <p className="mt-0.5 text-[10px] font-bold text-ink-soft">{def.qSkillDesc}</p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'shop' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {META_UPGRADE_DEFS.map((def) => {
                const rank = save.upgrades[def.key];
                const maxed = rank >= def.maxRank;
                const cost = getUpgradeCost(def, rank);
                return (
                  <div key={def.key} className="flex flex-col justify-between rounded-2xl border-2 border-ink bg-white p-4">
                    <div>
                      <div className="flex justify-between"><span className="text-2xl">{def.icon}</span><span className="rounded-full bg-cream px-2 text-xs font-black">Lv.{rank}/{def.maxRank}</span></div>
                      <h3 className="mt-2 text-base font-black">{def.name}</h3>
                      <p className="mt-1 text-xs font-bold text-ink-soft">{def.desc}</p>
                      <div className="mt-1 text-xs font-black text-[#4a7bd8]">{def.perRank}</div>
                    </div>
                    <button type="button" disabled={maxed || save.tickets < cost} onClick={() => onBuyUpgrade(def.key)} className={`storybook-btn mt-3 w-full rounded-xl py-2 text-xs font-black ${maxed ? 'bg-[#dcfce7]' : 'bg-[#fde047]'}`}>
                      {maxed ? '已满级' : `升级 · 🎫 ${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'scores' && (
            <div className="flex flex-col gap-2">
              {save.highScores.length === 0 ? <p className="text-xs font-bold text-ink-soft">暂无记录</p> : save.highScores.map((hs, i) => (
                <div key={i} className="flex flex-wrap justify-between rounded-xl border border-ink/40 bg-white px-3 py-2 text-xs font-bold">
                  <span>#{i + 1} 「{hs.title}」 ({hs.difficulty})</span>
                  <span className="font-mono">{hs.styleRank} · 击杀 {hs.kills} · 红名 {hs.redKills} · {hs.seed}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
