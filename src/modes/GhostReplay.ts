import type { HeroActionPose } from '../engine/ActionSpriteManager';
import { ALL_BOSS_IDS } from '../game/BossRegistry';
import type { BossId, CharacterId } from '../game/types';

export interface GhostKeyframe {
  t: number; // seconds (10Hz quantized)
  x: number;
  y: number;
  char: CharacterId;
  pose: HeroActionPose;
  facingLeft: boolean;
}

export interface GhostReplayData {
  v: 1;
  targetBoss: BossId | 'classic_trio';
  stars: number;
  totalTimeSec: number;
  bossSplits: number[]; // timestamp (sec) when each boss was defeated
  label: string;
  frames: GhostKeyframe[];
}

export interface GhostSample {
  x: number;
  y: number;
  char: CharacterId;
  pose: HeroActionPose;
  facingLeft: boolean;
  finished: boolean;
}

const CHAR_CODE: CharacterId[] = ['phoebe', 'phrolova', 'zani', 'shorekeeper'];
const POSE_CODE: HeroActionPose[] = [
  'idle',
  'glide',
  'heavy_cast',
  'shield',
  'dash',
  'ultimate',
  'pierce_dash',
  'music_slash',
  'parry',
  'dodge',
  'guard_parry',
  'greatsword_slash',
  'plunge_slam',
  'dodge_counter',
  'butterfly_glide',
  'stellar_wave',
  'intro_plunge',
];

const MAX_GHOST_FRAMES = 1200; // 120s at 10Hz

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * 10Hz Hologram Ghost Recorder — records leader movement & poses with negligible memory overhead.
 */
export class GhostRecorder {
  private frames: GhostKeyframe[] = [];
  private bossSplits: number[] = [];
  private sampleAcc = 0;
  private active = false;
  private targetBoss: BossId | 'classic_trio' = 'classic_trio';
  private stars = 0;

  public start(targetBoss: BossId | 'classic_trio', stars: number): void {
    this.frames = [];
    this.bossSplits = [];
    this.sampleAcc = 0.1; // capture frame 0 immediately
    this.active = true;
    this.targetBoss = targetBoss;
    this.stars = stars;
  }

  public stop(): void {
    this.active = false;
  }

  public recordStep(
    dt: number,
    timeSec: number,
    x: number,
    y: number,
    char: CharacterId,
    pose: HeroActionPose,
    facingLeft: boolean
  ): void {
    if (!this.active || this.frames.length >= MAX_GHOST_FRAMES) return;
    this.sampleAcc += dt;
    if (this.sampleAcc < 0.1) return;
    this.sampleAcc -= 0.1;
    this.frames.push({
      t: Math.round(timeSec * 10) / 10,
      x: Math.round(x),
      y: Math.round(y),
      char,
      pose,
      facingLeft,
    });
  }

  public recordBossSplit(timeSec: number): void {
    if (!this.active) return;
    this.bossSplits.push(Math.round(timeSec * 100) / 100);
  }

  public finalize(totalTimeSec: number, label = '全息速通幽灵'): GhostReplayData {
    this.active = false;
    return {
      v: 1,
      targetBoss: this.targetBoss,
      stars: this.stars,
      totalTimeSec: Math.round(totalTimeSec * 100) / 100,
      bossSplits: [...this.bossSplits],
      label: label.slice(0, 20),
      frames: this.frames,
    };
  }
}

/**
 * Delta-encode 10Hz keyframes into a compact `GH33-...` Ghost Code for easy copy/paste sharing.
 */
export function encodeGhostCode(data: GhostReplayData): string {
  const frames = data.frames.slice(0, MAX_GHOST_FRAMES);
  const startX = frames[0]?.x ?? 1400;
  const startY = frames[0]?.y ?? 1400;
  const deltas: number[] = [];
  let prevX = startX;
  let prevY = startY;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const dx = Math.round((f.x - prevX) / 2); // 2px quantization halves string length!
    const dy = Math.round((f.y - prevY) / 2);
    prevX = prevX + dx * 2;
    prevY = prevY + dy * 2;
    const ci = Math.max(0, CHAR_CODE.indexOf(f.char));
    const pi = Math.max(0, POSE_CODE.indexOf(f.pose));
    const meta = (ci << 6) | (pi << 1) | (f.facingLeft ? 1 : 0);
    deltas.push(dx, dy, meta);
  }

  const bossIdx = data.targetBoss === 'classic_trio' ? -1 : ALL_BOSS_IDS.indexOf(data.targetBoss);
  const packed = JSON.stringify([
    1,
    bossIdx,
    data.stars,
    Math.round(data.totalTimeSec * 100),
    data.bossSplits.map((s) => Math.round(s * 100)),
    data.label.slice(0, 18),
    startX,
    startY,
    deltas,
  ]);
  return `GH33-${toBase64Url(packed)}`;
}

export function decodeGhostCode(
  raw: string
): { ok: true; ghost: GhostReplayData } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed.toUpperCase().startsWith('GH33-')) {
    return { ok: false, error: '幽灵码格式无效（应以 GH33- 开头）' };
  }
  try {
    const parsed = JSON.parse(fromBase64Url(trimmed.slice(5).trim())) as unknown;
    if (!Array.isArray(parsed) || parsed.length < 9 || parsed[0] !== 1) {
      return { ok: false, error: '幽灵码版本不兼容或数据残缺' };
    }
    const bossIdx = Number(parsed[1]);
    const targetBoss: BossId | 'classic_trio' =
      bossIdx === -1 ? 'classic_trio' : (ALL_BOSS_IDS[bossIdx] ?? 'classic_trio');
    const stars = Math.max(0, Math.round(Number(parsed[2]) || 0));
    const totalTimeSec = Math.max(0.1, (Number(parsed[3]) || 1000) / 100);
    const bossSplits = Array.isArray(parsed[4])
      ? parsed[4].map((v: unknown) => Math.max(0, (Number(v) || 0) / 100))
      : [];
    const label = typeof parsed[5] === 'string' && parsed[5].trim() ? parsed[5].trim().slice(0, 20) : '幽灵速通记录';
    let curX = Number(parsed[6]) || 1400;
    let curY = Number(parsed[7]) || 1400;
    const deltas = Array.isArray(parsed[8]) ? parsed[8] : [];

    const frames: GhostKeyframe[] = [];
    for (let i = 0; i + 2 < deltas.length && frames.length < MAX_GHOST_FRAMES; i += 3) {
      curX += (Number(deltas[i]) || 0) * 2;
      curY += (Number(deltas[i + 1]) || 0) * 2;
      const meta = Number(deltas[i + 2]) || 0;
      const facingLeft = (meta & 1) === 1;
      const pi = (meta >> 1) & 0x1f;
      const ci = (meta >> 6) & 0x3;
      frames.push({
        t: Math.round(frames.length) * 0.1,
        x: curX,
        y: curY,
        char: CHAR_CODE[ci] ?? 'phoebe',
        pose: POSE_CODE[pi] ?? 'idle',
        facingLeft,
      });
    }
    if (frames.length === 0) {
      return { ok: false, error: '幽灵码中不包含有效轨迹帧' };
    }
    return {
      ok: true,
      ghost: { v: 1, targetBoss, stars, totalTimeSec, bossSplits, label, frames },
    };
  } catch {
    return { ok: false, error: '幽灵码解析失败，请确认粘贴完整' };
  }
}

/** 60fps smooth linear interpolation over 10Hz ghost keyframes. */
export function sampleGhostAtTime(ghost: GhostReplayData, timeSec: number): GhostSample | null {
  const frames = ghost.frames;
  if (frames.length === 0) return null;
  if (timeSec <= 0) {
    const f = frames[0];
    return { x: f.x, y: f.y, char: f.char, pose: f.pose, facingLeft: f.facingLeft, finished: false };
  }
  const idxF = timeSec * 10;
  const idx0 = Math.floor(idxF);
  if (idx0 >= frames.length - 1) {
    const last = frames[frames.length - 1];
    return {
      x: last.x,
      y: last.y,
      char: last.char,
      pose: last.pose,
      facingLeft: last.facingLeft,
      finished: timeSec >= ghost.totalTimeSec,
    };
  }
  const a = frames[idx0];
  const b = frames[idx0 + 1];
  const alpha = Math.max(0, Math.min(1, idxF - idx0));
  return {
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    char: a.char,
    pose: a.pose,
    facingLeft: a.facingLeft,
    finished: false,
  };
}

/** Compute live ±0.01s pace delta against ghost splits or overall finish time. */
export function computeGhostPaceDelta(
  ghost: GhostReplayData,
  currentTimeSec: number,
  currentBossProgressRatio: number // 0..1 across total boss queue
): { deltaSec: number; ahead: boolean } {
  const expectedTimeAtProgress = ghost.totalTimeSec * Math.max(0, Math.min(1, currentBossProgressRatio));
  const delta = Math.round((currentTimeSec - expectedTimeAtProgress) * 100) / 100;
  return { deltaSec: delta, ahead: delta <= 0 };
}
