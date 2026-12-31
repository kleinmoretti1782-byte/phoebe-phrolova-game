import type { LoadedAssets } from '../engine/AssetLoader';
import { SKIN_CATALOG } from './CosmeticsCatalog';
import { ECHO_DEFS } from './EchoSystem';
import { WEAPON_DEFS } from './GachaDataBank';
import type { CoopPlayerRecap, RunSummary } from './types';

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function generateCoopDuoPosterDataUrl(summary: RunSummary, assets: LoadedAssets | null): string {
  const coop = summary.coopSummary!;
  const W = 900;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const INK = '#4d362c';

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#eef8ff');
  bg.addColorStop(0.5, '#fff9eb');
  bg.addColorStop(1, '#fce7f3');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = summary.victory ? '#ca8a04' : INK;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(24, 24, W - 48, H - 48, 34);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#be123c';
  ctx.font = '900 22px "PingFang SC", sans-serif';
  const modeBanner =
    summary.mode === 'hologram_rush'
      ? `👑 2P 全息战略六阶 · ${summary.hologramStars ?? 0}★ · ${(summary.exactTimeSec ?? summary.survivalSec).toFixed(2)}s 👑`
      : summary.mode === 'tower'
        ? `🗼 2P 逆境深塔 · 第 ${summary.towerFloor ?? 1} 层 · ${summary.towerStars ?? 0}★ 🗼`
        : `✦ 2P 双人共斗典藏合影 · 房间 #${coop.roomCode} ✦`;
  ctx.fillText(modeBanner, W / 2, 74);

  ctx.fillStyle = INK;
  ctx.font = '900 40px "PingFang SC", sans-serif';
  ctx.fillText('菲比啾比 & 弗诺诺 · 双人协奏纪念', W / 2, 126);

  // Title banner
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(80, 152, W - 160, 62, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '900 28px "PingFang SC", sans-serif';
  ctx.fillText(
    `「${summary.title}」${coop.overloadCount > 0 ? ` · ⚡超载×${coop.overloadCount}` : ''}`,
    W / 2,
    193
  );

  // Side-by-side P1 & P2 Full-Body Worn Skin Cards + Weapon PNG!
  const drawDuoCard = (cx: number, pl: CoopPlayerRecap, borderCol: string, badgeBg: string) => {
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(cx - 185, 240, 370, 375, 28);
    ctx.fill();
    ctx.stroke();

    // Slot badge
    ctx.fillStyle = badgeBg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - 90, 254, 180, 34, 17);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 18px "PingFang SC", sans-serif';
    ctx.fillText(`${pl.slot.toUpperCase()} · ${pl.char === 'phoebe' ? '菲比' : '弗洛洛'}`, cx, 277);

    // Aura circle behind worn full-body skin
    ctx.fillStyle = pl.slot === 'p1' ? 'rgba(56,189,248,0.18)' : 'rgba(236,72,153,0.18)';
    ctx.beginPath();
    ctx.arc(cx - 18, 402, 92, 0, Math.PI * 2);
    ctx.fill();

    if (assets) {
      const skinImg = assets.skins[pl.skinId];
      if (skinImg) {
        const aspect = skinImg.width / Math.max(1, skinImg.height);
        const h = 212;
        const w = Math.min(200, h * aspect);
        ctx.drawImage(skinImg, cx - 18 - w / 2, 296, w, h);
      }
      if (pl.weaponId && assets.weapons[pl.weaponId]) {
        ctx.drawImage(assets.weapons[pl.weaponId], cx + 82, 312, 84, 84);
      }
    }

    const skinName = SKIN_CATALOG[pl.skinId]?.name ?? '默认涂装';
    ctx.fillStyle = INK;
    ctx.font = '900 20px "PingFang SC", sans-serif';
    ctx.fillText(`👗 ${skinName}`, cx, 536);

    if (pl.weaponId && WEAPON_DEFS[pl.weaponId]) {
      ctx.fillStyle = '#b45309';
      ctx.font = '900 17px "PingFang SC", sans-serif';
      ctx.fillText(`⚔ ${WEAPON_DEFS[pl.weaponId].name} R${pl.weaponRefine}`, cx, 566);
    }

    ctx.fillStyle = '#57534e';
    ctx.font = '900 16px "PingFang SC", sans-serif';
    ctx.fillText(`弹反 ${pl.parries} · 闪避 ${pl.perfectDodges} · 救援 ${pl.rescues}`, cx, 598);
  };

  drawDuoCard(248, coop.p1, '#0284c7', '#0284c7');
  drawDuoCard(652, coop.p2, '#db2777', '#db2777');

  // P1 vs P2 Damage Share Dual Bar (0-dmg safe, zero NaN!)
  const sumDmg = coop.p1.damage + coop.p2.damage;
  const p1Pct = sumDmg > 0 ? Math.round((coop.p1.damage / sumDmg) * 100) : 50;
  const p2Pct = sumDmg > 0 ? 100 - p1Pct : 50;
  ctx.fillStyle = INK;
  ctx.font = '900 21px "PingFang SC", sans-serif';
  ctx.fillText(
    `P1 输出 ${coop.p1.damage} (${p1Pct}%)   VS   P2 输出 ${coop.p2.damage} (${p2Pct}%)`,
    W / 2,
    668
  );

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(76, 686, W - 152, 36, 14);
  ctx.clip();
  const barW = W - 152;
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(76, 686, barW * (p1Pct / 100), 36);
  ctx.fillStyle = '#ec4899';
  ctx.fillRect(76 + barW * (p1Pct / 100), 686, barW * (p2Pct / 100) + 1, 36);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(76, 686, W - 152, 36, 14);
  ctx.stroke();

  // 4 Key Co-op Team Stats
  const totalRescues = coop.p1.rescues + coop.p2.rescues;
  const stats = [
    { label: '共斗时长', value: summary.mode === 'hologram_rush' ? `${(summary.exactTimeSec ?? summary.survivalSec).toFixed(2)}s` : fmtTime(summary.survivalSec), sub: `击杀 ${summary.kills}` },
    { label: '全队逆势回击', value: String(summary.parryCount), sub: `破韧 ${summary.staggerCount}` },
    { label: '倒地互救', value: `${totalRescues} 次`, sub: `超载 ×${coop.overloadCount}` },
    { label: '峰值 DPS', value: String(Math.round(summary.peakDps)), sub: `评级 ${summary.bestStyleRank}` },
  ];
  const sw = 182;
  const startX = (W - (sw * 4 + 42)) / 2;
  stats.forEach((st, i) => {
    const x = startX + i * (sw + 14);
    ctx.fillStyle = '#fffcf4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x, 756, sw, 112, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#76584a';
    ctx.font = '700 16px "PingFang SC", sans-serif';
    ctx.fillText(st.label, x + sw / 2, 788);
    ctx.fillStyle = '#c94356';
    ctx.font = '900 30px "PingFang SC", sans-serif';
    ctx.fillText(st.value, x + sw / 2, 826);
    ctx.fillStyle = '#76584a';
    ctx.font = '700 14px "PingFang SC", sans-serif';
    ctx.fillText(st.sub, x + sw / 2, 852);
  });

  // Emote Commentary Strip
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(72, 902, W - 144, 128, 22);
  ctx.fill();
  ctx.stroke();
  if (assets) {
    ctx.drawImage(assets.emotes[coop.p1.char][summary.phoebeEmote], 96, 916, 100, 100);
    ctx.drawImage(assets.emotes[coop.p2.char][summary.phrolovaEmote], W - 196, 916, 100, 100);
  }
  ctx.fillStyle = INK;
  ctx.font = '900 20px "PingFang SC", sans-serif';
  ctx.fillText(summary.commentary, W / 2, 956);
  ctx.fillStyle = '#9f1239';
  ctx.font = '700 17px "PingFang SC", sans-serif';
  ctx.fillText(
    totalRescues > 0 ? '“倒地别慌，我来拉你！这就是双人协奏的羁绊！”' : '“双人同台协奏拉满，拉古那最强搭档认证！”',
    W / 2,
    994
  );

  ctx.fillStyle = INK;
  ctx.font = '900 22px monospace';
  ctx.fillText(`ROOM: #${coop.roomCode}  ·  SEED: ${summary.seed}  ·  星声 +${summary.astriteEarned}`, W / 2, 1094);
  ctx.fillStyle = '#76584a';
  ctx.font = '700 16px "PingFang SC", sans-serif';
  ctx.fillText('《圣光与终末的狂想曲》v3.2 双人共斗典藏版海报', W / 2, 1134);

  return canvas.toDataURL('image/png');
}

export function generateSharePosterDataUrl(summary: RunSummary, assets: LoadedAssets | null): string {
  if (summary.coopSummary) {
    return generateCoopDuoPosterDataUrl(summary, assets);
  }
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
