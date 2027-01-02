import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, Check, Copy, Home, Image as ImageIcon, Infinity as InfinityIcon, RotateCcw, Sparkles } from 'lucide-react';
import { getVictoryPoseUrl } from '../engine/ActionSpriteManager';
import { getEchoUrl, getEmoteUrl, getSkinUrl, getWeaponUrl } from '../engine/AssetLoader';
import { SKIN_CATALOG } from '../game/CosmeticsCatalog';
import { ECHO_DEFS } from '../game/EchoSystem';
import { WEAPON_DEFS } from '../game/GachaDataBank';
import type { CharacterId, RunSummary, SkinId } from '../game/types';
import { ILLUSIVE_RELIC_MAP } from '../modes/IllusiveRelics';

const CHAR_NAME: Record<CharacterId, string> = {
  phoebe: '菲比',
  phrolova: '弗洛洛',
  zani: '赞妮',
  shorekeeper: '守岸人',
};

const CHAR_DEF_SKIN: Record<CharacterId, SkinId> = {
  phoebe: 'phoebe_default',
  phrolova: 'phrolova_default',
  zani: 'zani_default',
  shorekeeper: 'shorekeeper_default',
};

interface GameOverModalProps {
  summary: RunSummary;
  onOpenPoster: () => void;
  onContinueEndless: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

const PIE_COLORS = [
  { key: 'phoebe' as const, label: '菲比本体', color: '#6e9be8' },
  { key: 'phrolova' as const, label: '弗洛洛本体', color: '#e11d48' },
  { key: 'zani' as const, label: '赞妮本体', color: '#f97316' },
  { key: 'shorekeeper' as const, label: '守岸人本体', color: '#38bdf8' },
  { key: 'hecate' as const, label: '赫卡忒协同', color: '#ff2a55' },
  { key: 'echo' as const, label: '主声骸技能', color: '#a855f7' },
  { key: 'reaction' as const, label: '光噪/彼岸花引爆', color: '#facc15' },
];

export const GameOverModal: React.FC<GameOverModalProps> = ({ summary, onOpenPoster, onContinueEndless, onRestart, onMenu }) => {
  const [tab, setTab] = useState<'summary' | 'lab'>('summary');
  const [copied, setCopied] = useState(false);
  const [copiedGhost, setCopiedGhost] = useState(false);
  const [copiedWorkshop, setCopiedWorkshop] = useState(false);
  const dpsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pieCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleCopy = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', summary.seed);
    url.searchParams.set('mode', 'challenge');
    void navigator.clipboard?.writeText(url.toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  useEffect(() => {
    if (tab !== 'lab') return;

    // 1. Canvas DPS Line Chart (safe for 0 dmg / <2 samples / NaN!)
    if (dpsCanvasRef.current) {
      const c = dpsCanvasRef.current;
      const ctx = c.getContext('2d')!;
      const W = c.width; const H = c.height;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fffcf4';
      ctx.fillRect(0, 0, W, H);

      const samples = summary.dpsSamples.length >= 2
        ? summary.dpsSamples
        : [{ t: 0, dps: 0 }, { t: 1, dps: Math.max(0, summary.peakDps) }];
      const maxDps = Math.max(10, ...samples.map((s) => (Number.isFinite(s.dps) ? s.dps : 0)));
      const padL = 44; const padR = 16; const padT = 18; const padB = 26;
      const pw = W - padL - padR; const ph = H - padT - padB;

      // Grid lines
      ctx.strokeStyle = 'rgba(77,54,44,0.14)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 3; g++) {
        const gy = padT + (ph * g) / 3;
        ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(W - padR, gy); ctx.stroke();
        ctx.fillStyle = '#76584a'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'right';
        ctx.fillText(String(Math.round(maxDps * (1 - g / 3))), padL - 6, gy + 3);
      }

      const grad = ctx.createLinearGradient(0, padT, 0, H - padB);
      grad.addColorStop(0, 'rgba(225,29,72,0.4)');
      grad.addColorStop(1, 'rgba(253,224,71,0.06)');

      ctx.beginPath();
      samples.forEach((s, i) => {
        const x = padL + (pw * i) / Math.max(1, samples.length - 1);
        const y = padT + ph * (1 - Math.max(0, Math.min(1, s.dps / maxDps)));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.lineTo(padL + pw, padT + ph);
      ctx.lineTo(padL, padT + ph);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Liberation & Boss Kill Markers!
      samples.forEach((s, i) => {
        if (!s.marker) return;
        const x = padL + (pw * i) / Math.max(1, samples.length - 1);
        const y = padT + ph * (1 - Math.max(0, Math.min(1, s.dps / maxDps)));
        ctx.fillStyle = s.marker === 'boss' ? '#eab308' : '#38bdf8';
        ctx.strokeStyle = '#4d362c';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });

      ctx.fillStyle = '#4d362c'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('时间轴 (蓝点=开大 · 金点=击败Boss)', W / 2, H - 7);
    }

    // 2. Canvas 5-Way Damage Pie Chart (safe for total === 0!)
    if (pieCanvasRef.current) {
      const c = pieCanvasRef.current;
      const ctx = c.getContext('2d')!;
      const cx = c.width / 2; const cy = c.height / 2; const r = 74;
      ctx.clearRect(0, 0, c.width, c.height);
      const b = summary.damageBreakdown;
      const total = b.phoebe + b.phrolova + (b.zani ?? 0) + (b.shorekeeper ?? 0) + b.hecate + b.echo + b.reaction;
      if (total <= 0) {
        ctx.fillStyle = '#e5e7eb';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4d362c'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('暂无伤害记录', cx, cy + 4);
      } else {
        let ang = -Math.PI / 2;
        for (const seg of PIE_COLORS) {
          const val = b[seg.key] ?? 0;
          if (val <= 0) continue;
          const slice = (val / total) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, r, ang, ang + slice);
          ctx.closePath();
          ctx.fillStyle = seg.color;
          ctx.fill();
          ctx.strokeStyle = '#fffcf4';
          ctx.lineWidth = 2;
          ctx.stroke();
          ang += slice;
        }
      }
    }
  }, [tab, summary]);

  const bdTotal = Math.max(
    1,
    summary.damageBreakdown.phoebe +
      summary.damageBreakdown.phrolova +
      (summary.damageBreakdown.zani ?? 0) +
      (summary.damageBreakdown.shorekeeper ?? 0) +
      summary.damageBreakdown.hecate +
      summary.damageBreakdown.echo +
      summary.damageBreakdown.reaction
  );
  const parryRate = summary.parryAttempts > 0 ? Math.min(100, Math.round((summary.parryCount / summary.parryAttempts) * 100)) : 0;

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#281b28]/78 p-4">
      <div className="storybook-panel picnic-stripe flex max-h-[92vh] w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-[32px] p-5 animate-pop-in">
        <div className="flex flex-col items-center text-center">
          <div className="flex flex-wrap justify-center gap-1.5">
            <span className={`rounded-full border-2 border-ink px-4 py-0.5 text-xs font-black ${summary.illusiveCleared || summary.finaleRushCleared ? 'bg-gradient-to-r from-[#fde047] to-[#c084fc]' : summary.hologramEmblem ? 'bg-[#fde047]' : summary.victory ? 'bg-[#dcfce7]' : 'bg-[#fecdd3] text-phrolova'}`}>
              {summary.coopSummary?.pvpve
                ? `⚔ 2P 竞速捣乱赛 · ${summary.coopSummary.pvpve.winnerSlot.toUpperCase()} 夺冠！`
                : summary.mode === 'custom_stage'
                  ? `🛠 自定义工坊 · ${summary.workshopTitle ?? '魔鬼试炼'} ${summary.victory ? '制霸！' : '挑战失败'}`
                  : summary.mode === 'illusive'
                    ? (summary.victory
                        ? `👑 深坠异想奇境 · 15层制霸！`
                        : `🌌 深坠异想奇境止步第 ${summary.illusiveFloorReached ?? 1}/15 层`)
                    : summary.mode === 'finale_rush'
                      ? (summary.victory
                          ? `👑 6 Boss 终焉制霸 · ${(summary.exactTimeSec ?? summary.survivalSec).toFixed(2)}s`
                          : `终焉车轮战止步第 ${summary.finaleRushStageReached ?? 1}/6 战`)
                      : summary.mode === 'hologram_rush' && summary.victory
                        ? `👑 全息 ${summary.hologramStars ?? 0}★ · ${(summary.exactTimeSec ?? summary.survivalSec).toFixed(2)}s`
                        : summary.victory
                          ? '✦ 演出圆满通关！ ✦'
                          : '共鸣中断 · 再试一次！'}
            </span>
            <span className="rounded-full border-2 border-ink bg-[#dbeafe] px-3 py-0.5 text-xs font-black">⭐ +{summary.astriteEarned} 星声</span>
            {summary.redMobsKilled > 0 && <span className="rounded-full border-2 border-ink bg-[#dc2626] px-3 py-0.5 text-xs font-black text-white">☠ 屠红名 ×{summary.redMobsKilled}</span>}
          </div>
          <h2 className="mt-1.5 text-2xl font-black text-ink">「{summary.title}」</h2>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => setTab('summary')} className={`storybook-btn rounded-xl px-4 py-1 text-xs font-black ${tab === 'summary' ? 'bg-[#fde047]' : 'bg-white'}`}>战绩总览</button>
            <button type="button" onClick={() => setTab('lab')} className={`storybook-btn flex items-center gap-1 rounded-xl px-4 py-1 text-xs font-black ${tab === 'lab' ? 'bg-[#e9d5ff]' : 'bg-white'}`}><BarChart3 className="h-3.5 w-3.5" />数据复盘实验室</button>
          </div>
        </div>

        {tab === 'summary' ? (
          <>
            {/* v3.3 Animated Victory Pose 定格 Showcase (Zero-Flashback: exact worn skinId!) */}
            {summary.victory && (
              <div className="relative overflow-hidden rounded-2xl border-2 border-[#ca8a04] bg-gradient-to-r from-[#fef9c3] via-[#fffdf7] to-[#fce7f3] px-3 py-2.5 shadow-card-sm">
                <div className="mb-1 flex items-center justify-center gap-1.5 text-[11px] font-black tracking-wider text-[#b45309]">
                  <Sparkles className="h-3.5 w-3.5 text-[#eab308]" />
                  <span>✦ VICTORY POSE · 战斗胜利定格 ✦</span>
                  <Sparkles className="h-3.5 w-3.5 text-[#e11d48]" />
                </div>
                <div className="flex items-center justify-around gap-2">
                  {(() => {
                    const items = summary.coopSummary
                      ? [
                          {
                            sid: summary.coopSummary.p1.skinId,
                            def: SKIN_CATALOG[summary.coopSummary.p1.skinId] ?? SKIN_CATALOG.phoebe_default,
                            badge: `P1 · ${CHAR_NAME[summary.coopSummary.p1.char]}`,
                          },
                          {
                            sid: summary.coopSummary.p2.skinId,
                            def: SKIN_CATALOG[summary.coopSummary.p2.skinId] ?? SKIN_CATALOG.phrolova_default,
                            badge: `P2 · ${CHAR_NAME[summary.coopSummary.p2.char]}`,
                          },
                          ...(summary.coopSummary.p3
                            ? [{
                                sid: summary.coopSummary.p3.skinId,
                                def: SKIN_CATALOG[summary.coopSummary.p3.skinId] ?? SKIN_CATALOG.zani_default,
                                badge: `P3 · ${CHAR_NAME[summary.coopSummary.p3.char]}`,
                              }]
                            : []),
                        ]
                      : (summary.squadRoster && summary.squadRoster.length > 0 ? summary.squadRoster : (['phoebe', 'phrolova'] as CharacterId[])).map((cid) => {
                          const sid: SkinId = summary.squadSkins?.[cid] ?? (cid === 'phoebe' ? (summary.phoebeSkinId ?? 'phoebe_default') : cid === 'phrolova' ? (summary.phrolovaSkinId ?? 'phrolova_default') : CHAR_DEF_SKIN[cid]);
                          return {
                            sid,
                            def: SKIN_CATALOG[sid] ?? SKIN_CATALOG[CHAR_DEF_SKIN[cid]],
                            badge: CHAR_NAME[cid],
                          };
                        });
                    return items.map((item, idx) => (
                      <div key={`${item.sid}-${idx}`} className="relative flex flex-col items-center">
                        <div className="relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
                          <div
                            className="pointer-events-none absolute inset-1 rounded-full border-2 border-dashed animate-[spin_12s_linear_infinite]"
                            style={{ borderColor: item.def.haloColor }}
                          />
                          <div
                            className="pointer-events-none absolute inset-3 rounded-full opacity-25"
                            style={{ backgroundColor: item.def.haloColor }}
                          />
                          <img
                            src={getVictoryPoseUrl(item.sid)}
                            alt={item.def.name}
                            onError={(ev) => {
                              const img = ev.currentTarget;
                              if (!img.dataset.fb) {
                                img.dataset.fb = '1';
                                img.src = getSkinUrl(item.sid);
                              }
                            }}
                            className="relative z-10 h-22 w-22 object-contain drop-shadow animate-[bounce_2.8s_ease-in-out_infinite] sm:h-26 sm:w-26"
                          />
                        </div>
                        <span className="mt-0.5 rounded-full border border-ink bg-white px-2 py-0.5 text-[10px] font-black text-ink">
                          {item.badge} · {item.def.name}
                        </span>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            )}

            <div className="flex items-center justify-center gap-4">
              <img src={getEmoteUrl('phoebe', summary.phoebeEmote)} alt="" className="h-18 w-18 rounded-2xl border-2 border-ink bg-[#e0ecff] object-contain p-1" />
              <div className="rounded-2xl border-2 border-ink bg-white px-3 py-2 text-xs font-black">{summary.commentary}</div>
              <img src={getEmoteUrl('phrolova', summary.phrolovaEmote)} alt="" className="h-18 w-18 rounded-2xl border-2 border-ink bg-[#fce7f3] object-contain p-1" />
            </div>

            {summary.ghostCode && (
              <div className="flex flex-col gap-1.5 rounded-2xl border-2 border-[#ca8a04] bg-[#fefce8] p-2.5 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#854d0e]">
                    👻 已生成全息「幽灵竞速码」{summary.ghostDeltaSec !== undefined ? `（对比目标幽灵：${summary.ghostDeltaSec <= 0 ? `${summary.ghostDeltaSec.toFixed(2)}s 领先！` : `+${summary.ghostDeltaSec.toFixed(2)}s`}）` : ''}
                  </span>
                  <button
                    type="button"
                    data-testid="gameover-copy-ghost-code"
                    onClick={() => {
                      void navigator.clipboard?.writeText(summary.ghostCode!);
                      setCopiedGhost(true);
                      window.setTimeout(() => setCopiedGhost(false), 1800);
                    }}
                    className="storybook-btn flex items-center gap-1 rounded-xl bg-[#fde047] px-2.5 py-1 text-[11px] font-black text-ink"
                  >
                    {copiedGhost ? <Check className="h-3.5 w-3.5 text-green-700" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedGhost ? '已复制幽灵码!' : '复制 GH33 幽灵码'}
                  </button>
                </div>
                <div data-testid="gameover-ghost-code" className="truncate rounded-lg border border-ink/30 bg-white px-2 py-1 font-mono text-[10px] font-bold text-[#854d0e] select-all">
                  {summary.ghostCode}
                </div>
              </div>
            )}

            {summary.workshopCode && (
              <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#7c3aed] bg-[#f5f3ff] px-3 py-2 text-xs font-black text-[#581c87]">
                <span className="truncate">🛠 工坊关卡「{summary.workshopTitle}」分享码：{summary.workshopCode}</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(summary.workshopCode!);
                    setCopiedWorkshop(true);
                    window.setTimeout(() => setCopiedWorkshop(false), 1800);
                  }}
                  className="storybook-btn shrink-0 rounded-xl bg-[#fde047] px-2.5 py-1 text-[10px] font-black text-ink"
                >
                  {copiedWorkshop ? '已复制' : '复制分享码'}
                </button>
              </div>
            )}

            {summary.coopSummary && (
              <div className="rounded-2xl border-2 border-ink bg-gradient-to-b from-[#fffbeb] to-[#fdf2f8] p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-xs font-black">
                  <span className="text-ink">
                    {summary.coopSummary.pvpve
                      ? `⚔ 2P 竞速捣乱赛战报 · ${summary.coopSummary.pvpve.reason}`
                      : `🤝 ${summary.coopSummary.p3 ? '3P 三人' : '2P 双人'}联机贡献对比（房间 #${summary.coopSummary.roomCode}）`}
                  </span>
                  {summary.coopSummary.overloadCount > 0 && (
                    <span className="rounded-full border border-ink bg-[#fde047] px-2.5 py-0.5 text-[10px] text-[#92400e]">
                      ⚡ {summary.coopSummary.p3 ? '三重合奏超载' : '双人超载'} ×{summary.coopSummary.overloadCount}
                    </span>
                  )}
                </div>
                {summary.coopSummary.pvpve && (
                  <div className="mb-2 grid grid-cols-2 gap-2 rounded-xl border border-ink/40 bg-white p-2 text-[11px] font-black">
                    <div className="text-[#0369a1]">P1：第 {summary.coopSummary.pvpve.p1Waves}/5 波 · 积分 {summary.coopSummary.pvpve.p1Score} · 捣乱 {summary.coopSummary.pvpve.p1Disruptions} 次</div>
                    <div className="text-right text-[#be185d]">P2：第 {summary.coopSummary.pvpve.p2Waves}/5 波 · 积分 {summary.coopSummary.pvpve.p2Score} · 捣乱 {summary.coopSummary.pvpve.p2Disruptions} 次</div>
                  </div>
                )}
                {(() => {
                  const p1 = summary.coopSummary!.p1;
                  const p2 = summary.coopSummary!.p2;
                  const p3 = summary.coopSummary!.p3;
                  const players = p3 ? [p1, p2, p3] : [p1, p2];
                  const sumDmg = p1.damage + p2.damage + (p3?.damage ?? 0);
                  const p1Pct = sumDmg > 0 ? Math.round((p1.damage / sumDmg) * 100) : (p3 ? 34 : 50);
                  const p2Pct = sumDmg > 0 ? (p3 ? Math.round((p2.damage / sumDmg) * 100) : 100 - p1Pct) : (p3 ? 33 : 50);
                  const p3Pct = p3 ? Math.max(0, 100 - p1Pct - p2Pct) : 0;
                  return (
                    <>
                      <div className="mb-1 flex flex-wrap justify-between text-[11px] font-black">
                        <span className="text-[#0369a1]">P1 ({CHAR_NAME[p1.char]}) {p1Pct}% · {p1.damage}</span>
                        <span className="text-[#be185d]">P2 ({CHAR_NAME[p2.char]}) {p2Pct}% · {p2.damage}</span>
                        {p3 && <span className="text-[#15803d]">P3 ({CHAR_NAME[p3.char]}) {p3Pct}% · {p3.damage}</span>}
                      </div>
                      <div className="mb-2.5 flex h-4 w-full overflow-hidden rounded-full border-2 border-ink bg-white">
                        <div className="h-full bg-[#38bdf8]" style={{ width: `${p1Pct}%` }} />
                        <div className="h-full bg-[#ec4899]" style={{ width: `${p2Pct}%` }} />
                        {p3 && <div className="h-full bg-[#22c55e]" style={{ width: `${p3Pct}%` }} />}
                      </div>
                      <div className={`grid gap-2 ${p3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
                        {players.map((pl) => (
                          <div key={pl.slot} className="flex items-center gap-2 rounded-xl border border-ink/40 bg-white p-2 text-[10px] font-black">
                            <img src={getSkinUrl(pl.skinId)} alt="" className="h-14 w-11 shrink-0 object-contain" />
                            <div className="flex-1 leading-tight">
                              <div className={pl.slot === 'p1' ? 'text-[#0284c7]' : pl.slot === 'p2' ? 'text-[#be185d]' : 'text-[#15803d]'}>
                                {pl.slot.toUpperCase()} · {CHAR_NAME[pl.char]}
                              </div>
                              <div>伤害：{pl.damage} · 峰值 {pl.peakDps}/s</div>
                              <div>弹反：{pl.parries} · 闪避：{pl.perfectDodges} · 救：{pl.rescues}</div>
                              {pl.weaponId && (
                                <div className="mt-0.5 flex items-center gap-1 text-[#b45309]">
                                  <img src={getWeaponUrl(pl.weaponId)} alt="" className="h-4 w-4 object-contain" />
                                  {WEAPON_DEFS[pl.weaponId].name} R{pl.weaponRefine}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: '逆势回击', val: String(summary.parryCount) },
                { label: '极限闪避', val: String(summary.perfectDodges) },
                { label: '峰值 DPS', val: String(Math.round(summary.peakDps)) },
                { label: '最高评级', val: summary.bestStyleRank },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border-2 border-ink bg-white p-2 text-center">
                  <div className="text-[10px] font-bold text-ink-soft">{s.label}</div>
                  <div className="text-lg font-black text-phrolova">{s.val}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {(summary.squadRoster && summary.squadRoster.length > 0 ? summary.squadRoster : (['phoebe', 'phrolova'] as CharacterId[])).map((cid) => {
                const weap = summary.squadWeapons?.[cid] ?? (cid === 'phoebe' ? summary.equippedPhoebeWeapon : cid === 'phrolova' ? summary.equippedPhrolovaWeapon : null);
                if (!weap) return null;
                return (
                  <span key={cid} className="inline-flex items-center gap-1 rounded-xl border border-ink bg-[#fef9c3] px-2.5 py-1 text-[11px] font-black">
                    {CHAR_NAME[cid]}：<img src={getWeaponUrl(weap.id)} alt="" className="h-5 w-5 object-contain" /> {WEAPON_DEFS[weap.id].name} R{weap.refine}
                  </span>
                );
              })}
            </div>

            {summary.mode === 'illusive' && summary.illusiveRelicIds && summary.illusiveRelicIds.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1 rounded-2xl border-2 border-[#7c3aed] bg-[#f5f3ff] p-2">
                <span className="w-full text-center text-[10px] font-black text-[#6b21a8]">🌌 本局收集构筑遗物 ({summary.illusiveRelicIds.length})</span>
                {summary.illusiveRelicIds.slice(0, 10).map((rid) => {
                  const d = ILLUSIVE_RELIC_MAP[rid];
                  if (!d) return null;
                  return (
                    <span key={rid} className="rounded-lg border border-ink bg-white px-2 py-0.5 text-[10px] font-black">
                      {d.icon} {d.name}
                    </span>
                  );
                })}
              </div>
            )}

            {summary.mainEcho && (
              <div className="flex items-center justify-center gap-3 rounded-2xl border-2 border-ink bg-[#fef9c3] p-2 text-xs font-black">
                <img src={getEchoUrl(summary.mainEcho.id)} alt="" className="h-12 w-12 object-contain" />
                <div>
                  <div>主声骸：{summary.mainEcho.isDoubleCrit ? '🌈双暴 ' : ''}{ECHO_DEFS[summary.mainEcho.id].name} ({summary.mainEcho.cost}C)</div>
                  <div className="text-ink-soft">套装：{summary.activeSonatas.filter((s) => s.twoPc).map((s) => `${s.name}(${s.fivePc ? 5 : 2})`).join(' · ') || '散件'}</div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="rounded-2xl border-2 border-ink bg-[#fffcf4] p-2">
              <div className="mb-1 flex justify-between px-1 text-[11px] font-black">
                <span>实时 DPS 时间曲线（每秒采样）</span>
                <span className="text-phrolova">峰值 DPS：{Math.round(summary.peakDps)}</span>
              </div>
              <canvas ref={dpsCanvasRef} width={580} height={150} className="block w-full rounded-xl" />
            </div>

            <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-ink bg-white p-3 sm:flex-row">
              <canvas ref={pieCanvasRef} width={170} height={170} className="shrink-0" />
              <div className="flex w-full flex-col gap-1.5 text-xs font-black">
                <div className="mb-0.5 flex justify-between text-ink-soft">
                  <span>伤害构成明细</span>
                  <span>弹反成功率 {parryRate}%</span>
                </div>
                {PIE_COLORS.map((seg) => {
                  const val = Math.round(summary.damageBreakdown[seg.key] ?? 0);
                  const pct = Math.round((val / bdTotal) * 100);
                  return (
                    <div key={seg.key} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />{seg.label}</span>
                      <span className="font-mono">{val} ({pct}%)</span>
                    </div>
                  );
                })}
                <div className="mt-1 border-t border-ink/20 pt-1 text-[10px] text-ink-soft">破韧：{summary.staggerCount} 次 · 闪避：{summary.perfectDodges} 次 · 变奏：{summary.concertoSwitches} 次</div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onOpenPoster} className="storybook-btn flex flex-1 items-center justify-center gap-1 rounded-2xl bg-[#fde047] py-2.5 text-sm font-black">
            <ImageIcon className="h-4 w-4" />{summary.coopSummary ? (summary.coopSummary.p3 ? 'v3.3 三人典藏海报 PNG' : 'v3.3 联机典藏海报 PNG') : '典藏海报 PNG'}
          </button>
          <button type="button" onClick={handleCopy} className="storybook-btn flex items-center gap-1 rounded-2xl bg-[#fce7f3] px-4 py-2.5 text-sm font-black">{copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}{copied ? '已复制' : '分享种子'}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {summary.victory && summary.mode === 'standard' && !summary.endless && <button type="button" onClick={onContinueEndless} className="storybook-btn flex flex-1 items-center justify-center gap-1 rounded-2xl bg-[#9333ea] py-2.5 text-sm font-black text-white"><InfinityIcon className="h-4 w-4" />无尽加班</button>}
          <button type="button" onClick={onRestart} className="storybook-btn flex flex-1 items-center justify-center gap-1 rounded-2xl bg-[#dbeafe] py-2.5 text-sm font-black"><RotateCcw className="h-4 w-4" />再来一局</button>
          <button type="button" onClick={onMenu} className="storybook-btn flex items-center gap-1 rounded-2xl bg-cream px-5 py-2.5 text-sm font-black"><Home className="h-4 w-4" />主菜单</button>
        </div>
      </div>
    </div>
  );
};
