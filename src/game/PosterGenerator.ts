import type { LoadedAssets } from '../engine/AssetLoader';
import { EVOLUTIONS, RELICS, WEAPONS } from './UpgradePool';
import type { RunSummary } from './types';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Generates a crisp 900×1200 magazine/comic-style Share Poster PNG
 * embedding the processed Phoebe & Phrolova emote cutouts directly on Canvas!
 */
export function generateSharePosterDataUrl(
  summary: RunSummary,
  assets: LoadedAssets | null
): string {
  const W = 900;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const INK = '#4d362c';

  // 1. Warm storybook meadow & gingham backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fff9eb');
  bg.addColorStop(0.55, '#f9f1dc');
  bg.addColorStop(1, '#dcebc8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle picnic gingham header band
  ctx.save();
  ctx.fillStyle = 'rgba(201, 67, 86, 0.08)';
  for (let y = 0; y < 220; y += 32) ctx.fillRect(0, y, W, 16);
  for (let x = 0; x < W; x += 32) ctx.fillRect(x, 0, 16, 220);
  ctx.restore();

  // Outer comic magazine frame
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(24, 24, W - 48, H - 48, 32);
  ctx.stroke();

  ctx.strokeStyle = summary.victory ? '#f5b942' : '#c94356';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(38, 38, W - 76, H - 76, 24);
  ctx.stroke();

  // 2. Magazine Masthead
  ctx.textAlign = 'center';
  ctx.fillStyle = summary.despairEmblem ? '#b45309' : summary.victory ? '#e11d48' : '#7c5c4a';
  ctx.font = '900 22px "PingFang SC", "Microsoft YaHei UI", sans-serif';
  ctx.fillText(
    summary.despairEmblem
      ? '👑 野餐协奏周刊 · 终末绝望金章特辑 👑'
      : summary.victory
        ? '✦ 野餐协奏周刊 · 通关特辑 ✦'
        : '✦ 野餐协奏周刊 · 翻车号外 ✦',
    W / 2,
    86
  );

  ctx.fillStyle = '#4d362c';
  ctx.font = '900 44px "PingFang SC", "Microsoft YaHei UI", sans-serif';
  ctx.fillText('菲比啾比 & 弗诺诺', W / 2, 140);

  ctx.fillStyle = '#76584a';
  ctx.font = '700 20px "PingFang SC", "Microsoft YaHei UI", sans-serif';
  ctx.fillText('《没头脑与不高兴的协奏大冒险》 战绩纪念卡', W / 2, 174);

  // 3. Title Stamp Ribbon
  ctx.save();
  ctx.fillStyle = summary.victory ? '#fde047' : '#fecdd3';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(96, 204, W - 192, 80, 22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '900 36px "PingFang SC", "Microsoft YaHei UI", sans-serif';
  ctx.fillText(`「${summary.title}」`, W / 2, 256);
  ctx.restore();

  // 4. Dual Character Emote Showcase + Speech Banner
  const cardY = 308;
  const drawPortraitCard = (
    cx: number,
    char: 'phoebe' | 'phrolova',
    emoteIdx: 0 | 1 | 2 | 3 | 4 | 5,
    accent: string,
    label: string
  ) => {
    ctx.save();
    ctx.fillStyle = '#fffcf5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(cx - 165, cardY, 330, 260, 26);
    ctx.fill();
    ctx.stroke();

    // Inner pastel backdrop circle
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cardY + 122, 92, 0, Math.PI * 2);
    ctx.fill();

    if (assets) {
      const img = assets.emotes[char][emoteIdx];
      ctx.drawImage(img, cx - 108, cardY + 12, 216, 216);
    }

    ctx.fillStyle = INK;
    ctx.font = '900 22px "PingFang SC", "Microsoft YaHei UI", sans-serif';
    ctx.fillText(label, cx, cardY + 244);
    ctx.restore();
  };

  drawPortraitCard(255, 'phoebe', summary.phoebeEmote, 'rgba(110, 155, 232, 0.22)', '菲比啾比');
  drawPortraitCard(645, 'phrolova', summary.phrolovaEmote, 'rgba(201, 67, 86, 0.18)', '弗诺诺');

  // Commentary box
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(72, 592, W - 144, 72, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '700 20px "PingFang SC", "Microsoft YaHei UI", sans-serif';
  ctx.fillText(summary.commentary, W / 2, 635);
  ctx.restore();

  // 5. Core Stat Grid (4 cards)
  const stats = [
    { label: '存活时长', value: formatTime(summary.survivalSec), sub: `Lv.${summary.level} · 最高 ${summary.bestStyleRank}` },
    { label: '击杀 / 抢点', value: `${summary.kills}/${summary.captureClears}`, sub: `演出票 +${summary.ticketsEarned}` },
    { label: '画圈 / 弹反', value: `${summary.lassoCount}/${summary.parryCount}`, sub: `斩杀 ${summary.executeCount}` },
    { label: '弹弓 / 闪避', value: `${summary.slingshotHits}/${summary.perfectDodges}`, sub: summary.despairEmblem ? '👑 绝望金章' : `P率 ${summary.perfectRate}%` },
  ];
  const sw = 182;
  const gap = 14;
  const startX = (W - (sw * 4 + gap * 3)) / 2;
  stats.forEach((st, idx) => {
    const x = startX + idx * (sw + gap);
    const y = 688;
    ctx.fillStyle = '#fffcf4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x, y, sw, 114, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#76584a';
    ctx.font = '700 16px "PingFang SC", sans-serif';
    ctx.fillText(st.label, x + sw / 2, y + 30);

    ctx.fillStyle = '#c94356';
    ctx.font = '900 32px "PingFang SC", sans-serif';
    ctx.fillText(st.value, x + sw / 2, y + 72);

    ctx.fillStyle = '#76584a';
    ctx.font = '700 14px "PingFang SC", sans-serif';
    ctx.fillText(st.sub, x + sw / 2, y + 98);
  });

  // 6. Dual Damage Share Bar
  const totalDmg = Math.max(1, summary.phoebeDamage + summary.phrolovaDamage + summary.tetherDamage);
  const pPct = Math.round((summary.phoebeDamage / totalDmg) * 100);
  const tPct = Math.round((summary.tetherDamage / totalDmg) * 100);
  const rPct = Math.max(0, 100 - pPct - tPct);

  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '900 20px "PingFang SC", sans-serif';
  ctx.fillText(`输出占比   菲比 ${pPct}% · 共鸣弦 ${tPct}% · 弗诺诺 ${rPct}%`, 76, 846);

  const bx = 76;
  const by = 860;
  const bw = W - 152;
  const bh = 32;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.clip();
  ctx.fillStyle = '#6e9be8';
  ctx.fillRect(bx, by, bw * (pPct / 100), bh);
  ctx.fillStyle = '#f5b942';
  ctx.fillRect(bx + bw * (pPct / 100), by, bw * (tPct / 100), bh);
  ctx.fillStyle = '#c94356';
  ctx.fillRect(bx + bw * ((pPct + tPct) / 100), by, bw, bh);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.stroke();

  // 7. Build Icon Wall (Evolutions, Weapons, Relics)
  ctx.fillStyle = INK;
  ctx.font = '900 20px "PingFang SC", sans-serif';
  ctx.fillText('本局构筑收藏墙', 76, 934);

  const chips: Array<{ icon: string; name: string; color: string }> = [];
  for (const evo of summary.evolutions) {
    chips.push({ icon: EVOLUTIONS[evo].icon, name: EVOLUTIONS[evo].name, color: '#fef08a' });
  }
  for (const w of summary.weapons) {
    chips.push({ icon: WEAPONS[w.id].icon, name: `Lv.${w.level}`, color: '#e0f2fe' });
  }
  for (const r of summary.relics.slice(0, 10)) {
    chips.push({ icon: RELICS[r.id].icon, name: `×${r.level}`, color: '#fce7f3' });
  }

  let cx = 76;
  let cy = 952;
  for (const ch of chips.slice(0, 16)) {
    const cw = ch.name.length > 4 ? 168 : 88;
    if (cx + cw > W - 72) {
      cx = 76;
      cy += 50;
    }
    if (cy > 1060) break;
    ctx.fillStyle = ch.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, 40, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '700 18px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${ch.icon} ${ch.name}`, cx + cw / 2, cy + 27);
    cx += cw + 10;
  }

  // 8. Seed Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4d362c';
  ctx.font = '900 22px monospace';
  ctx.fillText(`CHALLENGE SEED: ${summary.seed}`, W / 2, 1110);

  ctx.fillStyle = '#76584a';
  ctx.font = '700 16px "PingFang SC", sans-serif';
  ctx.fillText('打开同种子挑战链接即可体验完全一致的波次与升级序列！', W / 2, 1142);

  return canvas.toDataURL('image/png');
}
