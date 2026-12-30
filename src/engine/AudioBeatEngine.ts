import { BEAT_SEC, BPM, type CharacterId, type EmoteIndex } from '../game/types';

export type BeatJudgment = 'perfect' | 'good' | 'miss';
export type MusicIntensity = 'calm' | 'boss' | 'overdrive';

export interface BeatJudgementResult {
  judgment: BeatJudgment;
  deltaMs: number;
  targetBeatIndex: number; // global beat number
}

/**
 * Zero-drift procedural 124 BPM Web Audio beat engine & synthesizer.
 * Uses AudioContext.currentTime lookahead scheduling (zero external audio files).
 */
export class AudioBeatEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private schedulerTimer: number | null = null;
  private isPlaying = false;
  private isPaused = false;
  private intensity: MusicIntensity = 'calm';

  private originTime = 0; // audioCtx.currentTime when beat 0 occurred
  private pausedAtTime = 0;
  private nextNoteTime = 0;
  private currentStep = 0; // 16th-note subdivisions (4 steps per beat, 16 per bar)

  private audioOffsetMs = 0;
  private bgmVolume = 0.55;
  private sfxVolume = 0.72;
  private muted = false;

  private lastBeatTriggered = -1;
  private lastJudgedTargetBeat = -1;

  // Fallback monotonic clock before AudioContext starts
  private fallbackStartMs = performance.now();

  // Chord progressions (MIDI notes): lighthearted picnic meets gothic harpsichord (F major / D minor swing)
  private readonly calmChords: readonly number[][] = [
    [62, 65, 69, 72], // Dm7
    [58, 62, 65, 69], // Bbmaj7
    [60, 64, 67, 72], // C
    [57, 61, 64, 69], // A7 (classic gothic turn!)
  ];

  private readonly bossChords: readonly number[][] = [
    [57, 60, 64, 69], // Am
    [53, 57, 60, 65], // F
    [55, 59, 62, 67], // G
    [52, 56, 59, 64], // E7
  ];

  private readonly overdriveChords: readonly number[][] = [
    [65, 69, 72, 76], // Fmaj7
    [67, 71, 74, 79], // G6
    [64, 67, 71, 74], // Em7
    [69, 72, 76, 81], // Am7
  ];

  private readonly xpScale = [65, 67, 69, 72, 74, 77, 79, 81, 84];

  private noiseBuffer: AudioBuffer | null = null;
  private shatterNoiseBuffer: AudioBuffer | null = null;

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.shatterNoiseBuffer = this.createShatterNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createShatterNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.55);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, 1.8);
      data[i] = (Math.random() * 2 - 1) * env * (i % 6 < 2 ? 1 : 0.45);
    }
    return buffer;
  }

  setSettings(opts: {
    audioOffsetMs: number;
    bgmVolume: number;
    sfxVolume: number;
    muted: boolean;
  }): void {
    this.audioOffsetMs = opts.audioOffsetMs;
    this.bgmVolume = opts.bgmVolume;
    this.sfxVolume = opts.sfxVolume;
    this.muted = opts.muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.masterGain || !this.bgmGain || !this.sfxGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.9, now, 0.02);
    this.bgmGain.gain.setTargetAtTime(this.bgmVolume, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
  }

  setIntensity(intensity: MusicIntensity): void {
    this.intensity = intensity;
  }

  start(): void {
    this.unlock();
    this.stop();
    this.isPlaying = true;
    this.isPaused = false;
    this.currentStep = 0;
    this.lastBeatTriggered = -1;
    this.lastJudgedTargetBeat = -1;

    if (this.ctx) {
      this.originTime = this.ctx.currentTime + 0.08;
      this.nextNoteTime = this.originTime;
    } else {
      this.fallbackStartMs = performance.now();
    }

    this.schedulerTimer = window.setInterval(() => this.scheduler(), 25);
  }

  pause(): void {
    if (!this.isPlaying || this.isPaused) return;
    this.isPaused = true;
    if (this.ctx) {
      this.pausedAtTime = this.ctx.currentTime;
    }
  }

  resume(): void {
    if (!this.isPlaying || !this.isPaused) return;
    this.isPaused = false;
    if (this.ctx) {
      const pausedDur = this.ctx.currentTime - this.pausedAtTime;
      this.originTime += pausedDur;
      this.nextNoteTime = Math.max(this.nextNoteTime + pausedDur, this.ctx.currentTime + 0.04);
    }
  }

  stop(): void {
    this.isPlaying = false;
    this.isPaused = false;
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  /** Continuous beat count since start (e.g., 4.35 means 35% into beat #4). */
  getBeatFloat(): number {
    if (!this.isPlaying) {
      return ((performance.now() - this.fallbackStartMs) / 1000) / BEAT_SEC;
    }
    if (this.ctx) {
      const now = this.isPaused ? this.pausedAtTime : this.ctx.currentTime;
      const offsetSec = this.audioOffsetMs / 1000;
      return Math.max(0, (now - this.originTime - offsetSec) / BEAT_SEC);
    }
    return Math.max(0, ((performance.now() - this.fallbackStartMs) / 1000) / BEAT_SEC);
  }

  getBeatIndexInBar(): number {
    return Math.floor(this.getBeatFloat()) % 4;
  }

  getBeatPhase(): number {
    const bf = this.getBeatFloat();
    return bf - Math.floor(bf);
  }

  /** Fires true once per discrete global beat transition (for enemies/bosses/skills). */
  consumeBeatPulse(): { fired: boolean; globalBeat: number; beatInBar: number } {
    const globalBeat = Math.floor(this.getBeatFloat());
    if (this.isPlaying && !this.isPaused && globalBeat > this.lastBeatTriggered && globalBeat >= 0) {
      this.lastBeatTriggered = globalBeat;
      return { fired: true, globalBeat, beatInBar: globalBeat % 4 };
    }
    return { fired: false, globalBeat, beatInBar: ((globalBeat % 4) + 4) % 4 };
  }

  /**
   * Judges player downbeat timing against nearest target beat.
   * By default, beat index 3 (the 4th beat of the 4-beat bar) is the crimson heavy beat!
   * When `anyBeatAllowed` is true (relic or Overdrive), any main beat is valid.
   */
  judgeBeat(opts: {
    forgiving: boolean;
    anyBeatAllowed: boolean;
    extraWindowMs: number;
  }): BeatJudgementResult {
    const bf = this.getBeatFloat();
    const perfectWin = (opts.forgiving ? 135 : 95) + opts.extraWindowMs;
    const goodWin = (opts.forgiving ? 235 : 180) + opts.extraWindowMs;

    let nearestBeat: number;
    if (opts.anyBeatAllowed) {
      nearestBeat = Math.round(bf);
    } else {
      // Nearest beat where beat % 4 === 3 (the 4th beat of each bar: 3, 7, 11, ...)
      nearestBeat = Math.round((bf - 3) / 4) * 4 + 3;
      if (nearestBeat < 3) nearestBeat = 3;
    }

    const deltaMs = (bf - nearestBeat) * BEAT_SEC * 1000;
    const absDelta = Math.abs(deltaMs);

    // Prevent double-mashing the same beat for free combos
    if (nearestBeat === this.lastJudgedTargetBeat && absDelta <= goodWin) {
      return { judgment: 'miss', deltaMs, targetBeatIndex: nearestBeat };
    }

    if (absDelta <= perfectWin) {
      this.lastJudgedTargetBeat = nearestBeat;
      return { judgment: 'perfect', deltaMs, targetBeatIndex: nearestBeat };
    }
    if (absDelta <= goodWin) {
      this.lastJudgedTargetBeat = nearestBeat;
      return { judgment: 'good', deltaMs, targetBeatIndex: nearestBeat };
    }
    return { judgment: 'miss', deltaMs, targetBeatIndex: nearestBeat };
  }

  private scheduler(): void {
    if (!this.isPlaying || this.isPaused || !this.ctx || !this.bgmGain) return;
    if (this.ctx.state !== 'running') return;
    const lookahead = 0.14;
    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.currentStep, this.nextNoteTime);
      this.nextNoteTime += BEAT_SEC / 4; // 16th-note step
      this.currentStep++;
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const stepInBar = step % 16;
    const beatInBar = Math.floor(stepInBar / 4);
    const sub = stepInBar % 4;
    const barIndex = Math.floor(step / 16) % 4;

    const chords =
      this.intensity === 'overdrive'
        ? this.overdriveChords
        : this.intensity === 'boss'
          ? this.bossChords
          : this.calmChords;
    const chord = chords[barIndex];

    // 1. Kick drum
    if (this.intensity === 'overdrive') {
      if (sub === 0) this.playKick(time, beatInBar === 3 ? 0.65 : 0.48);
    } else if (this.intensity === 'boss') {
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 12) {
        this.playKick(time, beatInBar === 3 ? 0.62 : 0.44);
      }
    } else {
      if (stepInBar === 0 || stepInBar === 8) this.playKick(time, 0.34);
    }

    // 2. Beat 4 crimson heavy beat cue (super clear rhythmic signifier!)
    if (stepInBar === 12) {
      this.playCueBell(time, this.midiToFreq(chord[3] + 12), this.intensity === 'calm' ? 0.22 : 0.26);
      this.playSnare(time, 0.28);
    } else if (stepInBar === 4) {
      this.playSnare(time, this.intensity === 'calm' ? 0.12 : 0.22);
    }

    // 3. Soft hi-hat groove
    if (sub === 2 || (this.intensity !== 'calm' && sub === 0)) {
      this.playHat(time, sub === 2 ? 0.09 : 0.045);
    }

    // 4. Harpsichord / picnic music-box arpeggio
    const arpPattern = [0, 2, 1, 3, 2, 3, 1, 2];
    if (stepInBar % 2 === 0) {
      const idx = arpPattern[(stepInBar / 2) % arpPattern.length];
      const note = chord[idx] + (this.intensity === 'overdrive' ? 12 : 0);
      this.playHarpsichord(time, this.midiToFreq(note), stepInBar === 12 ? 0.16 : 0.11);
    }

    // 5. Pizzicato bouncy bass
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 12) {
      const bassNote = chord[0] - 12 + (stepInBar === 6 ? 7 : 0);
      this.playBass(time, this.midiToFreq(bassNote), this.intensity === 'calm' ? 0.18 : 0.24);
    }

    // 6. Boss / Overdrive dynamic string ostinato layer
    if (this.intensity !== 'calm' && sub === 0) {
      const padFreq = this.midiToFreq(chord[beatInBar % chord.length] + 12);
      this.playStringPulse(time, padFreq, this.intensity === 'overdrive' ? 0.13 : 0.09);
    }
    if (this.intensity === 'overdrive' && (stepInBar === 0 || stepInBar === 12)) {
      this.playSparkleChord(time, chord.map((n) => this.midiToFreq(n + 24)));
    }
  }

  private playKick(time: number, gainAmt: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.12);
    gain.gain.setValueAtTime(gainAmt, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private playSnare(time: number, gainAmt: number): void {
    if (!this.ctx || !this.bgmGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, time);
    filter.Q.setValueAtTime(1.1, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainAmt, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(time);
    src.stop(time + 0.1);
  }

  private playHat(time: number, gainAmt: number): void {
    if (!this.ctx || !this.bgmGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainAmt, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(time);
    src.stop(time + 0.05);
  }

  private playHarpsichord(time: number, freq: number, gainAmt: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, time);
    filter.frequency.exponentialRampToValueAtTime(850, time + 0.18);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(gainAmt, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private playCueBell(time: number, freq: number, gainAmt: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(gainAmt, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.27);
  }

  private playBass(time: number, freq: number, gainAmt: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    gain.gain.setValueAtTime(gainAmt, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  private playStringPulse(time: number, freq: number, gainAmt: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 2.2, time);
    filter.Q.setValueAtTime(2.0, time);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(gainAmt, time + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, time + BEAT_SEC * 0.9);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + BEAT_SEC);
  }

  private playSparkleChord(time: number, freqs: number[]): void {
    if (!this.ctx || !this.bgmGain) return;
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.bgmGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, time + i * 0.025);
      gain.gain.setValueAtTime(0.045, time + i * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, time + i * 0.025 + 0.35);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(time + i * 0.025);
      osc.stop(time + i * 0.025 + 0.38);
    });
  }

  // --- Gameplay SFX ---

  playPerfect(combo = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const pitchBoost = Math.min(8, Math.floor(combo / 3));
    const baseFreq = this.midiToFreq(72 + pitchBoost);
    [baseFreq, baseFreq * 1.5, baseFreq * 2].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.015);
      g.gain.setValueAtTime(idx === 0 ? 0.24 : 0.14, t + idx * 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + idx * 0.015);
      osc.stop(t + 0.36);
    });
    // Crimson sub punch
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    sg.gain.setValueAtTime(0.32, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.24);
  }

  playGood(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587, t);
    osc.frequency.exponentialRampToValueAtTime(784, t + 0.08);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  playMiss(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Silly snapped detuned violin string
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(290, t);
    osc.frequency.exponentialRampToValueAtTime(112, t + 0.19);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(900, t);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  playDash(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(800, t);
    flt.frequency.exponentialRampToValueAtTime(2800, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.15);
  }

  playYank(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.24);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  playXp(combo = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const midi = this.xpScale[combo % this.xpScale.length];
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.midiToFreq(midi), t);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playHit(crit = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = crit ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(crit ? 920 : 280, t);
    osc.frequency.exponentialRampToValueAtTime(crit ? 460 : 120, t + 0.055);
    g.gain.setValueAtTime(crit ? 0.1 : 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  playPlayerHurt(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.22);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playPickup(kind: 'skewer' | 'chili' | 'charred' | 'ticket'): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes =
      kind === 'charred'
        ? [360, 290, 220, 175]
        : kind === 'ticket'
          ? [880, 1175]
          : kind === 'chili'
            ? [587, 740, 988]
            : [523, 659, 784];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = kind === 'charred' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.055);
      g.gain.setValueAtTime(0.14, t + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.18);
    });
  }

  playLevelUp(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.065);
      g.gain.setValueAtTime(0.16, t + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.35);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.065);
      osc.stop(t + i * 0.065 + 0.37);
    });
  }

  playEvolution(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [440, 554, 659, 880, 1109, 1318].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.055);
      g.gain.setValueAtTime(0.18, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.55);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.58);
    });
  }

  playOverdriveStart(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [349, 440, 523, 698, 880, 1046].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(500, t);
      flt.frequency.exponentialRampToValueAtTime(3600, t + 0.35);
      osc.frequency.setValueAtTime(f, t + i * 0.04);
      g.gain.setValueAtTime(0.09, t + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.04);
      osc.stop(t + 0.75);
    });
  }

  playEmote(_char: CharacterId, idx: EmoteIndex): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const base = _char === 'phoebe' ? 660 : 410;
    const patterns: Record<EmoteIndex, number[]> = {
      0: [1, 1.25],
      1: [1, 1.33, 1.66],
      2: [1, 1.4],
      3: [1.3, 0.85, 1.15, 0.7],
      4: [1.1, 1.25, 1.5],
      5: [1.1, 0.9, 0.75],
    };
    patterns[idx].forEach((m, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = _char === 'phoebe' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(base * m, t + i * 0.05);
      g.gain.setValueAtTime(0.11, t + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.12);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.14);
    });
  }

  playVictory(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 659, 1046].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const delay = i === 4 ? 0.36 : i * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + delay);
      g.gain.setValueAtTime(0.18, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + (i === 4 ? 0.8 : 0.28));
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + delay);
      osc.stop(t + delay + 0.85);
    });
  }

  playGameOver(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [392, 349, 311, 261].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.14);
      g.gain.setValueAtTime(0.15, t + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.14);
      osc.stop(t + i * 0.14 + 0.38);
    });
  }

  // --- v2.0 Action Combat SFX ---

  playMetalBlock(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [1380, 2120].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, t + 0.08);
      g.gain.setValueAtTime(0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  playParrySuccess(count = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const boost = Math.min(4, count - 1);
    const freqs = [1046, 1568, 2093].map((f) => f * (1 + boost * 0.04));
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.012);
      g.gain.setValueAtTime(0.24 - i * 0.05, t + i * 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.012);
      osc.stop(t + 0.45);
    });
    this.playKick(t, 0.55);
  }

  playExecute(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [523, 784, 1568].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2400, t);
      osc.frequency.setValueAtTime(f, t + i * 0.02);
      g.gain.setValueAtTime(0.11, t + i * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.02);
      osc.stop(t + 0.3);
    });
  }

  playLassoSnap(caughtCount = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const base = 330 + Math.min(260, caughtCount * 35);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base * 2, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.48, t + 0.22);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1600, t);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.26);
    this.playCueBell(t, base * 1.5, 0.2);
  }

  playSlingshotLaunch(power = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(520 + power * 240, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.26);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  playSniperWarn(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, t);
    osc.frequency.linearRampToValueAtTime(1760, t + 0.18);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playExplosion(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(920, t);
      flt.frequency.exponentialRampToValueAtTime(140, t + 0.38);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.44);
    }
    this.playKick(t, 0.72);
  }

  playCaptureComplete(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [587, 740, 880, 1175].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.06);
      g.gain.setValueAtTime(0.2, t + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.4);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.42);
    });
  }

  playBiomeShift(stage: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const chord = stage === 2 ? [293, 369, 440, 587] : [261, 311, 392, 523];
    chord.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1600, t);
      osc.frequency.setValueAtTime(f, t + i * 0.08);
      g.gain.setValueAtTime(0.1, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.08);
      osc.stop(t + 1.15);
    });
  }

  // --- v3.0 Wuthering Waves Signature SFX ---

  playReverseCounter(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Iconic metallic "铛——!" chime + resonant ring
    [1175, 2349, 3136].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, t + 0.52);
      g.gain.setValueAtTime(0.26 - i * 0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
    this.playKick(t, 0.72);
  }

  playStaggerBreak(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [880, 659, 440, 220].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(f * 2, t + i * 0.03);
      osc.frequency.setValueAtTime(f, t + i * 0.03);
      g.gain.setValueAtTime(0.16, t + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.03);
      osc.stop(t + 0.45);
    });
  }

  playDodgeTimeFreeze(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(84, t + 0.36);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.42);
  }

  playConcertoSwitch(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [523, 784, 1046, 1568].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.035);
      g.gain.setValueAtTime(0.16, t + i * 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.035);
      osc.stop(t + 0.38);
    });
  }

  playEchoAbsorb(shiny = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const seq = shiny ? [659, 880, 1109, 1318, 1760] : [587, 740, 880, 1175];
    seq.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.05);
      g.gain.setValueAtTime(0.16, t + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.45);
    });
  }

  playMirrorRing(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [988, 1480, 1976].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.02);
      g.gain.setValueAtTime(0.14, t + i * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.02);
      osc.stop(t + 0.4);
    });
  }

  playLiberation(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Single shared filter + 3 chord oscillators + pre-baked shatter noise buffer (zero runtime buffer alloc!)
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(520, t);
    flt.frequency.exponentialRampToValueAtTime(3600, t + 0.36);
    flt.connect(this.sfxGain);

    const freqs = [293, 440, 587];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], t + i * 0.025);
      g.gain.setValueAtTime(0.11, t + i * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
      osc.connect(g);
      g.connect(flt);
      osc.start(t + i * 0.025);
      osc.stop(t + 0.8);
    }

    if (this.shatterNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      const ng = this.ctx.createGain();
      src.buffer = this.shatterNoiseBuffer;
      ng.gain.setValueAtTime(0.18, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      src.connect(ng);
      ng.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.52);
    }
  }

  playHecateSlash(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.2);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playSlotTick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760 + Math.random() * 260, t);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  playJackpot(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.055);
      g.gain.setValueAtTime(0.18, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.48);
    });
  }

  playSadTrombone(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = [
      { f1: 311, f2: 294, s: 0, d: 0.22 },
      { f1: 294, f2: 277, s: 0.23, d: 0.22 },
      { f1: 277, f2: 247, s: 0.46, d: 0.42 },
    ];
    for (const n of notes) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f1, t + n.s);
      osc.frequency.linearRampToValueAtTime(n.f2, t + n.s + n.d);
      g.gain.setValueAtTime(0.09, t + n.s);
      g.gain.exponentialRampToValueAtTime(0.001, t + n.s + n.d);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + n.s);
      osc.stop(t + n.s + n.d + 0.02);
    }
  }

  playFusion(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(1320, t + 0.55);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.65);
  }

  playTutorialChime(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [784, 1046.5, 1318.5].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.065);
      g.gain.setValueAtTime(0.16, t + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.065);
      osc.stop(t + i * 0.065 + 0.36);
    });
  }

  getBpm(): number {
    return BPM;
  }
}
