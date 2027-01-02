import { getVictoryPoseUrl } from '../engine/ActionSpriteManager';
import type { LoadedAssets } from '../engine/AssetLoader';
import { SKIN_CATALOG } from './CosmeticsCatalog';
import { ECHO_DEFS } from './EchoSystem';
import { WEAPON_DEFS } from './GachaDataBank';
import { ILLUSIVE_RELIC_MAP } from '../modes/IllusiveRelics';
import { DYNAMIC_TITLE_MAP } from '../systems/Achievements';
import type { CharacterId, CoopPlayerRecap, RunSummary, SkinId } from './types';

const CHAR_TITLE: Record<CharacterId, string> = {
  phoebe: '菲比 · 衍射',
  phrolova: '弗洛洛 · 湮灭',
  zani: '赞妮 · 炽焰',
  shorekeeper: '守岸人 · 星域',
};

const CHAR_SHORT: Record<CharacterId, string> = {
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

function loadVictoryPoseImage(skinId: SkinId): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = getVictoryPoseUrl(skinId);
  });
}

function drawVictoryAura(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.86, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function generateCoopDuoPosterDataUrl(
  summary: RunSummary,
  assets: LoadedAssets | null,
  victoryPoses?: Partial<Record<SkinId, HTMLImageElement | null>>
): string {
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
  const isTrio = Boolean(coop.p3);
  const pTag = isTrio ? '3P' : '2P';
  const modeBanner =
    coop.pvpve
      ? `⚔ 2P 竞速捣乱赛 · ${coop.pvpve.winnerSlot.toUpperCase()} 夺冠！ ⚔`
      : summary.mode === 'custom_stage'
        ? `🛠 ${pTag} 自定义工坊 · ${summary.workshopTitle ?? '魔鬼试炼'} 🛠`
        : summary.mode === 'illusive'
          ? `🌌 ${pTag} 深坠异想奇境 · ${summary.victory ? '15层制霸' : `第${summary.illusiveFloorReached ?? 1}/15层`} 🌌`
          : summary.mode === 'finale_rush'
            ? `👑 ${pTag} 6 Boss 终焉制霸 · ${(summary.exactTimeSec ?? summary.survivalSec).toFixed(2)}s 👑`
            : summary.mode === 'hologram_rush'
              ? `👑 ${pTag} 全息战略六阶 · ${summary.hologramStars ?? 0}★ · ${(summary.exactTimeSec ?? summary.survivalSec).toFixed(2)}s 👑`
              : summary.mode === 'tower'
                ? `🗼 ${pTag} 逆境深塔 · 第 ${summary.towerFloor ?? 1} 层 · ${summary.towerStars ?? 0}★ 🗼`
                : `✦ ${pTag} ${isTrio ? '三人' : '双人'}共斗典藏合影 · 房间 #${coop.roomCode} ✦`;
  ctx.fillText(modeBanner, W / 2, 74);

  ctx.fillStyle = INK;
  ctx.font = '900 40px "PingFang SC", sans-serif';
  ctx.fillText(isTrio ? '菲比啾比 & 弗诺诺 · 三人协奏合影' : '菲比啾比 & 弗诺诺 · 双人协奏纪念', W / 2, 126);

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

  // 2P side-by-side OR 3P Trio Full-Body Worn Skin Cards + Weapon PNG!
  const drawPlayerCard = (cx: number, cardW: number, pl: CoopPlayerRecap, borderCol: string, badgeBg: string) => {
    const compact = cardW < 300;
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(cx - cardW / 2, 240, cardW, 375, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = badgeBg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - (compact ? 82 : 90), 254, compact ? 164 : 180, 34, 17);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${compact ? 16 : 18}px "PingFang SC", sans-serif`;
    ctx.fillText(`${pl.slot.toUpperCase()} · ${CHAR_SHORT[pl.char]}`, cx, 277);

    const skinHalo = SKIN_CATALOG[pl.skinId]?.haloColor ?? borderCol;
    if (summary.victory) {
      drawVictoryAura(ctx, cx - (compact ? 10 : 18), 406, compact ? 80 : 98, skinHalo);
    } else {
      ctx.fillStyle = 'rgba(250,204,21,0.16)';
      ctx.beginPath();
      ctx.arc(cx - (compact ? 10 : 18), 406, compact ? 76 : 92, 0, Math.PI * 2);
      ctx.fill();
    }

    if (assets) {
      const poseImg = summary.victory ? victoryPoses?.[pl.skinId] : null;
      const skinImg = poseImg ?? assets.skins[pl.skinId];
      if (skinImg) {
        const aspect = skinImg.width / Math.max(1, skinImg.height);
        const h = compact ? 190 : 212;
        const w = Math.min(compact ? 156 : 200, h * aspect);
        ctx.drawImage(skinImg, cx - (compact ? 10 : 18) - w / 2, compact ? 316 : 296, w, h);
      }
      if (pl.weaponId && assets.weapons[pl.weaponId]) {
        const ws = compact ? 64 : 84;
        ctx.drawImage(assets.weapons[pl.weaponId], cx + (compact ? 48 : 82), 322, ws, ws);
      }
    }

    const skinName = SKIN_CATALOG[pl.skinId]?.name ?? '默认涂装';
    ctx.fillStyle = INK;
    ctx.font = `900 ${compact ? 17 : 20}px "PingFang SC", sans-serif`;
    ctx.fillText(`👗 ${skinName}`, cx, 536);

    if (pl.weaponId && WEAPON_DEFS[pl.weaponId]) {
      ctx.fillStyle = '#b45309';
      ctx.font = `900 ${compact ? 14 : 17}px "PingFang SC", sans-serif`;
      ctx.fillText(`⚔ ${WEAPON_DEFS[pl.weaponId].name} R${pl.weaponRefine}`, cx, 566);
    }

    ctx.fillStyle = '#57534e';
    ctx.font = `900 ${compact ? 13 : 16}px "PingFang SC", sans-serif`;
    ctx.fillText(
      coop.pvpve
        ? `捣乱 ${pl.disruptionsSent ?? 0} 次 · 弹反 ${pl.parries}`
        : `弹反 ${pl.parries} · 闪避 ${pl.perfectDodges} · 救 ${pl.rescues}`,
      cx,
      598
    );

    const dynTitle = pl.titleId ? DYNAMIC_TITLE_MAP[pl.titleId] : null;
    if (dynTitle) {
      const tw = compact ? 180 : 210;
      const tg = ctx.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
      tg.addColorStop(0, dynTitle.gradient[0]);
      tg.addColorStop(0.5, dynTitle.gradient[1]);
      tg.addColorStop(1, dynTitle.gradient[2]);
      ctx.fillStyle = '#1f1428';
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, 294, tw, 24, 12);
      ctx.fill();
      ctx.fillStyle = tg;
      ctx.font = `900 ${compact ? 11 : 13}px "PingFang SC", sans-serif`;
      ctx.fillText(dynTitle.name, cx, 311);
    }
  };

  if (coop.p3) {
    drawPlayerCard(182, 252, coop.p1, '#0284c7', '#0284c7');
    drawPlayerCard(450, 252, coop.p2, '#db2777', '#db2777');
    drawPlayerCard(718, 252, coop.p3, '#16a34a', '#16a34a');
  } else {
    drawPlayerCard(248, 370, coop.p1, '#0284c7', '#0284c7');
    drawPlayerCard(652, 370, coop.p2, '#db2777', '#db2777');
  }

  // Damage Share Bar (supports 2P & 3P!)
  const p3Dmg = coop.p3?.damage ?? 0;
  const sumDmg = coop.p1.damage + coop.p2.damage + p3Dmg;
  const p1Pct = sumDmg > 0 ? Math.round((coop.p1.damage / sumDmg) * 100) : (coop.p3 ? 34 : 50);
  const p2Pct = sumDmg > 0 ? (coop.p3 ? Math.round((coop.p2.damage / sumDmg) * 100) : 100 - p1Pct) : (coop.p3 ? 33 : 50);
  const p3Pct = coop.p3 ? Math.max(0, 100 - p1Pct - p2Pct) : 0;
  ctx.fillStyle = INK;
  ctx.font = '900 19px "PingFang SC", sans-serif';
  ctx.fillText(
    coop.p3
      ? `P1 ${coop.p1.damage} (${p1Pct}%)  ·  P2 ${coop.p2.damage} (${p2Pct}%)  ·  P3 ${p3Dmg} (${p3Pct}%)`
      : `P1 输出 ${coop.p1.damage} (${p1Pct}%)   VS   P2 输出 ${coop.p2.damage} (${p2Pct}%)`,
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
  if (coop.p3) {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(76 + barW * ((p1Pct + p2Pct) / 100), 686, barW * (p3Pct / 100) + 2, 36);
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(76, 686, W - 152, 36, 14);
  ctx.stroke();

  const totalRescues = coop.p1.rescues + coop.p2.rescues + (coop.p3?.rescues ?? 0);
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
  ctx.fillText('《共鸣纪元 · 引擎重生》v3.3 双人共斗典藏版海报', W / 2, 1134);

  return canvas.toDataURL('image/png');
}

export async function generateSharePosterDataUrlAsync(summary: RunSummary, assets: LoadedAssets | null): Promise<string> {
  if (!summary.victory) {
    return generateSharePosterDataUrl(summary, assets);
  }
  const skinIds = new Set<SkinId>();
  if (summary.coopSummary) {
    skinIds.add(summary.coopSummary.p1.skinId);
    skinIds.add(summary.coopSummary.p2.skinId);
    if (summary.coopSummary.p3) skinIds.add(summary.coopSummary.p3.skinId);
  } else {
    const roster = summary.squadRoster && summary.squadRoster.length > 0 ? summary.squadRoster : (['phoebe', 'phrolova'] as CharacterId[]);
    for (const cid of roster) {
      const sid: SkinId = summary.squadSkins?.[cid] ?? (cid === 'phoebe' ? (summary.phoebeSkinId ?? 'phoebe_default') : cid === 'phrolova' ? (summary.phrolovaSkinId ?? 'phrolova_default') : CHAR_DEF_SKIN[cid]);
      skinIds.add(sid);
    }
  }
  const poses: Partial<Record<SkinId, HTMLImageElement | null>> = {};
  await Promise.all(
    Array.from(skinIds).map(async (sid) => {
      poses[sid] = await loadVictoryPoseImage(sid);
    })
  );
  return generateSharePosterDataUrl(summary, assets, poses);
}

export function generateSharePosterDataUrl(
  summary: RunSummary,
  assets: LoadedAssets | null,
  victoryPoses?: Partial<Record<SkinId, HTMLImageElement | null>>
): string {
  if (summary.coopSummary) {
    return generateCoopDuoPosterDataUrl(summary, assets, victoryPoses);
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
    summary.mode === 'illusive'
      ? (summary.victory
          ? '👑 深坠异想奇境 · 15 层制霸构筑典藏金卡 👑'
          : `🌌 深坠异想奇境 · 第 ${summary.illusiveFloorReached ?? 1}/15 层远征纪念卡 🌌`)
      : summary.mode === 'finale_rush'
        ? (summary.victory
            ? `👑 6 Boss 终焉制霸 · 终焉车轮战典藏金卡 (${(summary.exactTimeSec ?? summary.survivalSec).toFixed(2)}s) 👑`
            : `⚔ 终焉车轮战 · 第 ${summary.finaleRushStageReached ?? 1}/6 战纪录卡 ⚔`)
        : summary.mode === 'hologram_rush'
          ? `👑 全息战略六阶 · ${summary.hologramStars ?? 0}★ 速通金卡 (${(summary.exactTimeSec ?? summary.survivalSec).toFixed(2)}s) 👑`
          : summary.mode === 'tower'
            ? `🗼 逆境深塔 · 第 ${summary.towerFloor ?? 1} 层 · ${summary.towerStars ?? 0}★ 纪念卡 🗼`
            : summary.hologramEmblem
              ? '👑 圣光与终末的狂想曲 · v3.3 典藏金卡 👑'
              : '✦ 圣光与终末的狂想曲 · v3.3 典藏战绩卡 ✦';
  ctx.fillText(headerText, W / 2, 76);

  ctx.fillStyle = INK;
  ctx.font = '900 40px "PingFang SC", sans-serif';
  const roster = summary.squadRoster && summary.squadRoster.length > 0 ? summary.squadRoster : (['phoebe', 'phrolova'] as CharacterId[]);
  ctx.fillText(roster.map((c) => CHAR_SHORT[c]).join(' × '), W / 2, 130);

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

  // Equipped Colorful Dynamic Title Pill (v3.3 Milestone 6)
  const soloDynTitle = summary.equippedTitleId ? DYNAMIC_TITLE_MAP[summary.equippedTitleId] : null;
  if (soloDynTitle) {
    ctx.fillStyle = '#1e1328';
    ctx.strokeStyle = soloDynTitle.glowColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 155, 224, 310, 30, 15);
    ctx.fill();
    ctx.stroke();
    const tg = ctx.createLinearGradient(W / 2 - 130, 0, W / 2 + 130, 0);
    tg.addColorStop(0, soloDynTitle.gradient[0]);
    tg.addColorStop(0.5, soloDynTitle.gradient[1]);
    tg.addColorStop(1, soloDynTitle.gradient[2]);
    ctx.fillStyle = tg;
    ctx.font = '900 16px "PingFang SC", sans-serif';
    ctx.fillText(`✦ ${soloDynTitle.name} ✦`, W / 2, 245);
  }

  // 3-Hero (or 2-Hero) Squad Showcase — Exact Worn Skins + Victory Poses + Equipped Weapons!
  const cardCount = roster.length;
  const cardW = cardCount >= 3 ? 248 : 350;
  const gap = cardCount >= 3 ? 18 : 40;
  const totalCardsW = cardCount * cardW + (cardCount - 1) * gap;
  const cardStartX = (W - totalCardsW) / 2;

  roster.forEach((cid, idx) => {
    const cx = cardStartX + idx * (cardW + gap) + cardW / 2;
    const sid: SkinId = summary.squadSkins?.[cid] ?? (cid === 'phoebe' ? (summary.phoebeSkinId ?? 'phoebe_default') : cid === 'phrolova' ? (summary.phrolovaSkinId ?? 'phrolova_default') : CHAR_DEF_SKIN[cid]);
    const weap = summary.squadWeapons?.[cid] ?? (cid === 'phoebe' ? summary.equippedPhoebeWeapon : cid === 'phrolova' ? summary.equippedPhrolovaWeapon : null);
    const skinDef = SKIN_CATALOG[sid] ?? SKIN_CATALOG[CHAR_DEF_SKIN[cid]];

    ctx.fillStyle = '#fffcf5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(cx - cardW / 2, 256, cardW, 260, 24);
    ctx.fill();
    ctx.stroke();

    if (summary.victory) {
      drawVictoryAura(ctx, cx, 360, cardCount >= 3 ? 72 : 88, skinDef.haloColor);
    } else {
      ctx.fillStyle = 'rgba(250,204,21,0.18)';
      ctx.beginPath();
      ctx.arc(cx, 360, cardCount >= 3 ? 68 : 82, 0, Math.PI * 2);
      ctx.fill();
    }

    if (assets) {
      const victoryImg = summary.victory ? victoryPoses?.[sid] : null;
      const drawImg = victoryImg ?? assets.skins[sid];
      if (drawImg) {
        const aspect = drawImg.width / Math.max(1, drawImg.height);
        const maxH = cardCount >= 3 ? 174 : 194;
        const maxW = cardCount >= 3 ? 172 : 194;
        const h = maxH;
        const w = Math.min(maxW, h * aspect);
        ctx.drawImage(drawImg, cx - w / 2, 268, w, h);
      }
      if (weap && assets.weapons[weap.id]) {
        const ws = cardCount >= 3 ? 58 : 74;
        ctx.drawImage(assets.weapons[weap.id], cx + cardW / 2 - ws - 10, 268, ws, ws);
      }
    }

    ctx.fillStyle = INK;
    ctx.font = cardCount >= 3 ? '900 18px "PingFang SC", sans-serif' : '900 21px "PingFang SC", sans-serif';
    ctx.fillText(CHAR_TITLE[cid], cx, 466);
    ctx.fillStyle = '#76584a';
    ctx.font = '700 14px "PingFang SC", sans-serif';
    ctx.fillText(`👗 ${skinDef.name}`, cx, 488);
    if (weap && WEAPON_DEFS[weap.id]) {
      ctx.fillStyle = '#b45309';
      ctx.font = '900 14px "PingFang SC", sans-serif';
      ctx.fillText(`⚔ ${WEAPON_DEFS[weap.id].name} R${weap.refine}`, cx, 508);
    }
  });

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

  if (summary.mode === 'illusive' && summary.illusiveRelicIds && summary.illusiveRelicIds.length > 0) {
    ctx.fillStyle = '#6b21a8';
    ctx.font = '900 15px "PingFang SC", sans-serif';
    const labels = summary.illusiveRelicIds.slice(0, 6).map((id) => {
      const d = ILLUSIVE_RELIC_MAP[id];
      return d ? `${d.icon}${d.name}` : id;
    });
    ctx.fillText(`奇境构筑遗物 (${summary.illusiveRelicIds.length})：${labels.join(' · ')}`, W / 2, 626);
  } else if (summary.mode === 'finale_rush' && summary.defeatedBosses.length > 0) {
    ctx.fillStyle = '#b45309';
    ctx.font = '900 16px "PingFang SC", sans-serif';
    ctx.fillText(`制霸周本 (${summary.defeatedBosses.length}/6)：${summary.defeatedBosses.map((id) => ECHO_DEFS[id]?.name ?? id).join(' → ')}`, W / 2, 626);
  } else if (summary.mode === 'hologram_rush' && summary.pickedMetamorphNames && summary.pickedMetamorphNames.length > 0) {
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

  // Multi-Way Damage Share Bar (all 4 heroes + Hecate + Echo + Reaction)
  ctx.textAlign = 'center';
  const bd = summary.damageBreakdown;
  const total = Math.max(1, bd.phoebe + bd.phrolova + (bd.zani ?? 0) + (bd.shorekeeper ?? 0) + bd.hecate + bd.echo + bd.reaction);
  const segs = [
    { v: bd.phoebe, col: '#6e9be8', label: '菲比' },
    { v: bd.phrolova, col: '#e11d48', label: '弗洛洛' },
    { v: bd.zani ?? 0, col: '#f97316', label: '赞妮' },
    { v: bd.shorekeeper ?? 0, col: '#38bdf8', label: '守岸人' },
    { v: bd.hecate, col: '#ff2a55', label: '赫卡忒' },
    { v: bd.echo, col: '#a855f7', label: '声骸' },
    { v: bd.reaction, col: '#facc15', label: '引爆' },
  ].filter((s) => s.v > 0);
  const displaySegs = segs.length > 0 ? segs : [{ v: 1, col: '#e5e7eb', label: '总计' }];
  ctx.fillStyle = INK;
  ctx.font = '900 17px "PingFang SC", sans-serif';
  ctx.fillText(displaySegs.map((s) => `${s.label} ${Math.round((s.v / total) * 100)}%`).join(' · '), W / 2, 990);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(76, 1008, W - 152, 30, 12);
  ctx.clip();
  let curX = 76;
  for (const s of displaySegs) {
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
  ctx.fillText('《共鸣纪元 · 引擎重生》v3.3 典藏版纪念海报', W / 2, 1140);

  return canvas.toDataURL('image/png');
}
