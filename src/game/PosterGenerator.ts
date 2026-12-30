import type { LoadedAssets } from '../engine/AssetLoader';
import { ECHO_DEFS } from './EchoSystem';
import type { RunSummary } from './types';

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function generateSharePosterDataUrl(summary: RunSummary, assets: LoadedAssets | null): string {
  const W = 900;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const INK = '#4d362c';

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fff9eb');
  bg.addColorStop(0.55, '#f9f1dc');
  bg.addColorStop(1, '#dcebc8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(24, 24, W - 48, H - 48, 32);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = summary.hologramEmblem ? '#b45309' : '#e11d48';
  ctx.font = '900 22px "PingFang SC", sans-serif';
  ctx.fillText(summary.hologramEmblem ? '👑 野餐协奏周刊 · 全息6金章特辑 👑' : '✦ 鸣潮声骸觉醒 · v3.0 战绩纪念卡 ✦', W / 2, 82);

  ctx.fillStyle = INK;
  ctx.font = '900 44px "PingFang SC", sans-serif';
  ctx.fillText('菲比啾比 & 弗诺诺', W / 2, 138);

  // Title + Red-Name badge
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(96, 180, W - 192, 74, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '900 32px "PingFang SC", sans-serif';
  ctx.fillText(`「${summary.title}」${summary.redMobsKilled > 0 ? ' · 屠红名战神' : ''}`, W / 2, 228);

  // Dual Emotes
  const drawCard = (cx: number, char: 'phoebe' | 'phrolova', em: 0 | 1 | 2 | 3 | 4 | 5, bgCol: string, label: string) => {
    ctx.fillStyle = '#fffcf5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(cx - 165, 286, 330, 250, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bgCol;
    ctx.beginPath();
    ctx.arc(cx, 402, 88, 0, Math.PI * 2);
    ctx.fill();
    if (assets) ctx.drawImage(assets.emotes[char][em], cx - 104, 298, 208, 208);
    ctx.fillStyle = INK;
    ctx.font = '900 22px "PingFang SC", sans-serif';
    ctx.fillText(label, cx, 520);
  };
  drawCard(255, 'phoebe', summary.phoebeEmote, 'rgba(110,155,232,0.22)', '菲比 · 衍射');
  drawCard(645, 'phrolova', summary.phrolovaEmote, 'rgba(201,67,86,0.2)', '弗洛洛 · 湮灭');

  // Commentary
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(72, 562, W - 144, 68, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '700 20px "PingFang SC", sans-serif';
  ctx.fillText(summary.commentary, W / 2, 603);

  // 4 Key Stats
  const stats = [
    { label: '存活时长', value: fmtTime(summary.survivalSec), sub: `评级 ${summary.bestStyleRank}` },
    { label: '逆势回击', value: String(summary.parryCount), sub: `破韧 ${summary.staggerCount}` },
    { label: '极限闪避', value: String(summary.perfectDodges), sub: `变奏 ${summary.concertoSwitches}` },
    { label: '屠红名 / 异相', value: `${summary.redMobsKilled} / ${summary.shinyAbsorbed}`, sub: `击杀 ${summary.kills}` },
  ];
  const sw = 182;
  const startX = (W - (sw * 4 + 42)) / 2;
  stats.forEach((st, i) => {
    const x = startX + i * (sw + 14);
    ctx.fillStyle = '#fffcf4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x, 660, sw, 110, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#76584a';
    ctx.font = '700 16px "PingFang SC", sans-serif';
    ctx.fillText(st.label, x + sw / 2, 690);
    ctx.fillStyle = '#c94356';
    ctx.font = '900 32px "PingFang SC", sans-serif';
    ctx.fillText(st.value, x + sw / 2, 730);
    ctx.fillStyle = '#76584a';
    ctx.font = '700 14px "PingFang SC", sans-serif';
    ctx.fillText(st.sub, x + sw / 2, 756);
  });

  // Main 12-COST Echo Showcase + Active Sonatas
  ctx.fillStyle = '#fef9c3';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(72, 804, W - 144, 150, 22);
  ctx.fill();
  ctx.stroke();
  if (summary.mainEcho && assets) {
    ctx.drawImage(assets.echoes[summary.mainEcho.id], 106, 822, 112, 112);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = '900 24px "PingFang SC", sans-serif';
    ctx.fillText(`主声骸：${summary.mainEcho.shiny ? '🌈 异相·' : ''}${ECHO_DEFS[summary.mainEcho.id].name} (${summary.mainEcho.cost}C)`, 240, 862);
    const sonataText = summary.activeSonatas.filter((s) => s.twoPc).map((s) => `${s.name} ${s.fivePc ? '5件套' : '2件套'}`).join('  |  ') || '未激活合鸣套装';
    ctx.fillStyle = '#9f1239';
    ctx.font = '700 19px "PingFang SC", sans-serif';
    ctx.fillText(`激活合鸣：${sonataText}`, 240, 908);
  } else {
    ctx.fillStyle = INK;
    ctx.font = '900 22px "PingFang SC", sans-serif';
    ctx.fillText('未装备主声骸', W / 2, 886);
  }

  // Damage share bar
  ctx.textAlign = 'center';
  const total = Math.max(1, summary.phoebeDamage + summary.phrolovaDamage + summary.echoDamage);
  const pPct = Math.round((summary.phoebeDamage / total) * 100);
  const ePct = Math.round((summary.echoDamage / total) * 100);
  const rPct = Math.max(0, 100 - pPct - ePct);
  ctx.fillStyle = INK;
  ctx.font = '900 20px "PingFang SC", sans-serif';
  ctx.fillText(`伤害占比：菲比 ${pPct}% · 声骸 ${ePct}% · 弗洛洛 ${rPct}%`, W / 2, 1002);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(76, 1020, W - 152, 28, 12);
  ctx.clip();
  ctx.fillStyle = '#6e9be8';
  ctx.fillRect(76, 1020, (W - 152) * (pPct / 100), 28);
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(76 + (W - 152) * (pPct / 100), 1020, (W - 152) * (ePct / 100), 28);
  ctx.fillStyle = '#c94356';
  ctx.fillRect(76 + (W - 152) * ((pPct + ePct) / 100), 1020, (W - 152) * (rPct / 100), 28);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(76, 1020, W - 152, 28, 12);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '900 22px monospace';
  ctx.fillText(`SEED: ${summary.seed}`, W / 2, 1110);
  ctx.fillStyle = '#76584a';
  ctx.font = '700 16px "PingFang SC", sans-serif';
  ctx.fillText('打开同种子挑战链接即可体验完全一致的声骸波次！', W / 2, 1142);

  return canvas.toDataURL('image/png');
}
