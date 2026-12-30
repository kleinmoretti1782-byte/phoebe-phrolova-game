import type { LoadedAssets } from '../engine/AssetLoader';
import { ECHO_DEFS } from './EchoSystem';
import { WEAPON_DEFS } from './GachaDataBank';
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

  ctx.strokeStyle = summary.hologramEmblem ? '#ca8a04' : INK;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(24, 24, W - 48, H - 48, 32);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = summary.mode === 'hologram_rush' ? '#b45309' : summary.hologramEmblem ? '#b45309' : '#e11d48';
  ctx.font = '900 22px "PingFang SC", sans-serif';
  const headerText =
    summary.mode === 'hologram_rush'
      ? `👑 全息战略六阶 · ${summary.hologramStars ?? 0}★ 速通金卡 (${(summary.exactTimeSec ?? summary.survivalSec).toFixed(2)}s) 👑`
      : summary.mode === 'tower'
        ? `🗼 逆境深塔 · 第 ${summary.towerFloor ?? 1} 层 · ${summary.towerStars ?? 0}★ 纪念卡 🗼`
        : summary.hologramEmblem
          ? '👑 圣光与终末的狂想曲 · v3.1 典藏金卡 👑'
          : '✦ 圣光与终末的狂想曲 · v3.1 典藏战绩卡 ✦';
  ctx.fillText(headerText, W / 2, 76);

  ctx.fillStyle = INK;
  ctx.font = '900 42px "PingFang SC", sans-serif';
  ctx.fillText('菲比啾比 & 弗诺诺', W / 2, 130);

  // Title + Red-Name badge
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(88, 162, W - 176, 68, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '900 30px "PingFang SC", sans-serif';
  ctx.fillText(`「${summary.title}」${summary.redMobsKilled > 0 ? ' · 屠红名' : ''}`, W / 2, 207);

  // Dual Emotes + Equipped Weapon Transparent PNG!
  const drawCard = (cx: number, char: 'phoebe' | 'phrolova', em: 0 | 1 | 2 | 3 | 4 | 5, bgCol: string, label: string, weap: { id: keyof typeof WEAPON_DEFS; refine: number } | null) => {
    ctx.fillStyle = '#fffcf5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(cx - 175, 256, 350, 260, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bgCol;
    ctx.beginPath();
    ctx.arc(cx, 366, 82, 0, Math.PI * 2);
    ctx.fill();
    if (assets) {
      const sid = char === 'phoebe' ? summary.phoebeSkinId : summary.phrolovaSkinId;
      const isDef = !sid || sid === 'phoebe_default' || sid === 'phrolova_default';
      if (isDef) {
        ctx.drawImage(assets.emotes[char][em], cx - 96, 270, 192, 192);
      } else {
        ctx.drawImage(assets.skins[sid!], cx - 72, 264, 144, 190);
      }
    }
    if (weap && assets) {
      ctx.drawImage(assets.weapons[weap.id], cx + 82, 272, 74, 74);
    }
    ctx.fillStyle = INK;
    ctx.font = '900 21px "PingFang SC", sans-serif';
    ctx.fillText(label, cx, 476);
    if (weap) {
      ctx.fillStyle = '#b45309';
      ctx.font = '900 17px "PingFang SC", sans-serif';
      ctx.fillText(`${WEAPON_DEFS[weap.id].name} R${weap.refine}`, cx, 502);
    }
  };
  drawCard(255, 'phoebe', summary.phoebeEmote, 'rgba(110,155,232,0.22)', '菲比 · 衍射', summary.equippedPhoebeWeapon);
  drawCard(645, 'phrolova', summary.phrolovaEmote, 'rgba(201,67,86,0.2)', '弗洛洛 · 湮灭', summary.equippedPhrolovaWeapon);

  // Commentary
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(72, 540, W - 144, 60, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '700 19px "PingFang SC", sans-serif';
  ctx.fillText(summary.commentary, W / 2, 576);

  if (summary.mode === 'hologram_rush' && summary.pickedMetamorphNames && summary.pickedMetamorphNames.length > 0) {
    ctx.fillStyle = '#92400e';
    ctx.font = '900 17px "PingFang SC", sans-serif';
    ctx.fillText(`心象蜕变：${summary.pickedMetamorphNames.join(' · ')}`, W / 2, 626);
  }

  // 4 Key Stats
  const stats = [
    { label: '时长 / 评级', value: `${fmtTime(summary.survivalSec)}`, sub: `最高 ${summary.bestStyleRank}` },
    { label: '逆势回击', value: String(summary.parryCount), sub: `破韧 ${summary.staggerCount}` },
    { label: '峰值 DPS', value: String(Math.round(summary.peakDps)), sub: `闪避 ${summary.perfectDodges}` },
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
    ctx.roundRect(x, 650, sw, 108, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#76584a';
    ctx.font = '700 16px "PingFang SC", sans-serif';
    ctx.fillText(st.label, x + sw / 2, 680);
    ctx.fillStyle = '#c94356';
    ctx.font = '900 30px "PingFang SC", sans-serif';
    ctx.fillText(st.value, x + sw / 2, 718);
    ctx.fillStyle = '#76584a';
    ctx.font = '700 14px "PingFang SC", sans-serif';
    ctx.fillText(st.sub, x + sw / 2, 744);
  });

  // Main Echo Showcase (highlights double-crit!)
  ctx.fillStyle = summary.mainEcho?.isDoubleCrit ? '#fef08a' : '#fef9c3';
  ctx.strokeStyle = summary.mainEcho?.isDoubleCrit ? '#ca8a04' : INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(72, 790, W - 144, 150, 22);
  ctx.fill();
  ctx.stroke();
  if (summary.mainEcho && assets) {
    ctx.drawImage(assets.echoes[summary.mainEcho.id], 106, 808, 112, 112);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = '900 24px "PingFang SC", sans-serif';
    ctx.fillText(`主声骸：${summary.mainEcho.isDoubleCrit ? '🌈双暴极品 ' : summary.mainEcho.shiny ? '🌈 异相·' : ''}${ECHO_DEFS[summary.mainEcho.id].name} (${summary.mainEcho.cost}C)`, 240, 848);
    const sonataText = summary.activeSonatas.filter((s) => s.twoPc).map((s) => `${s.name} ${s.fivePc ? '5件套' : '2件套'}`).join('  |  ') || '散件搭配';
    ctx.fillStyle = '#9f1239';
    ctx.font = '700 19px "PingFang SC", sans-serif';
    ctx.fillText(`激活合鸣：${sonataText}`, 240, 894);
  } else {
    ctx.fillStyle = INK;
    ctx.font = '900 22px "PingFang SC", sans-serif';
    ctx.fillText('未装备主声骸', W / 2, 872);
  }

  // 5-Way Damage Share Bar
  ctx.textAlign = 'center';
  const bd = summary.damageBreakdown;
  const total = Math.max(1, bd.phoebe + bd.phrolova + bd.hecate + bd.echo + bd.reaction);
  const segs = [
    { v: bd.phoebe, col: '#6e9be8', label: '菲比' },
    { v: bd.phrolova, col: '#e11d48', label: '弗洛洛' },
    { v: bd.hecate, col: '#ff2a55', label: '赫卡忒' },
    { v: bd.echo, col: '#a855f7', label: '声骸' },
    { v: bd.reaction, col: '#facc15', label: '引爆' },
  ];
  ctx.fillStyle = INK;
  ctx.font = '900 19px "PingFang SC", sans-serif';
  ctx.fillText(segs.map((s) => `${s.label} ${Math.round((s.v / total) * 100)}%`).join(' · '), W / 2, 990);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(76, 1008, W - 152, 30, 12);
  ctx.clip();
  let curX = 76;
  for (const s of segs) {
    const w = (W - 152) * (s.v / total);
    ctx.fillStyle = s.col;
    ctx.fillRect(curX, 1008, w + 1, 30);
    curX += w;
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(76, 1008, W - 152, 30, 12);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '900 22px monospace';
  ctx.fillText(`SEED: ${summary.seed}  ·  星声 +${summary.astriteEarned}`, W / 2, 1106);
  ctx.fillStyle = '#76584a';
  ctx.font = '700 16px "PingFang SC", sans-serif';
  ctx.fillText('《圣光与终末的狂想曲》v3.1 典藏版纪念海报', W / 2, 1140);

  return canvas.toDataURL('image/png');
}
