/**
 * Local Audio Dynamic Beat Analyzer (MP3 / WAV / OGG) via Web Audio API AnalyserNode.
 * - Real-time bass-band energy (20Hz ~ 180Hz) with rolling adaptive threshold peak detection.
 * - Zero CPU cost when no custom audio file is loaded.
 * - Complete teardown of AudioBufferSourceNode / AnalyserNode / AudioBuffer on stop/unload.
 */
export interface BeatAnalyzerState {
  loaded: boolean;
  playing: boolean;
  trackName: string;
  bassEnergy: number; // 0..1 instantaneous bass magnitude
  beatPulse: number; // 0..1 visual pulse that snaps to 1 on beat & decays cleanly
  estimatedBpm: number;
  inBeatWindow: boolean;
  beatCount: number;
}

export class BeatAnalyzer {
  private ctx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private gain: GainNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;

  private loaded = false;
  private playing = false;
  private trackName = '';
  private volume = 0.55;
  private muted = false;

  // Rolling bass energy history for adaptive threshold peak detection
  private readonly history = new Float32Array(44);
  private historyIdx = 0;
  private historyFilled = 0;
  private lastBeatMs = 0;
  private prevIntervalMs = 500;
  private estimatedBpm = 120;
  private beatPulse = 0;
  private bassEnergy = 0;
  private beatCount = 0;
  private lastPeakFrame = false;

  public async loadFile(file: File): Promise<{ ok: true; trackName: string; durationSec: number } | { ok: false; error: string }> {
    try {
      const arrayBuf = await file.arrayBuffer();
      return await this.loadArrayBuffer(arrayBuf, file.name);
    } catch {
      return { ok: false, error: '无法读取音频文件，请使用 MP3 / WAV / OGG 格式' };
    }
  }

  public async loadArrayBuffer(
    arrayBuf: ArrayBuffer,
    trackName: string
  ): Promise<{ ok: true; trackName: string; durationSec: number } | { ok: false; error: string }> {
    this.stopSourceOnly();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    try {
      const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
      this.buffer = decoded;
      this.loaded = true;
      this.trackName = trackName.replace(/\.[^.]+$/, '').slice(0, 32) || '本地音乐';
      this.resetDetectors();
      return { ok: true, trackName: this.trackName, durationSec: decoded.duration };
    } catch {
      return { ok: false, error: '音频解码失败，请确认文件未损坏（支持 MP3/WAV/OGG）' };
    }
  }

  private resetDetectors(): void {
    this.history.fill(0);
    this.historyIdx = 0;
    this.historyFilled = 0;
    this.lastBeatMs = 0;
    this.prevIntervalMs = 500;
    this.estimatedBpm = 120;
    this.beatPulse = 0;
    this.bassEnergy = 0;
    this.beatCount = 0;
    this.lastPeakFrame = false;
  }

  public setVolume(vol: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public startPlayback(): boolean {
    if (!this.loaded || !this.buffer || !this.ctx) return false;
    this.stopSourceOnly();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.loop = true;

    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.52;

    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : this.volume;

    src.connect(analyser);
    analyser.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(0);

    this.source = src;
    this.analyser = analyser;
    this.gain = gain;
    this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    this.playing = true;
    this.lastBeatMs = performance.now();
    return true;
  }

  public pauseOrStopPlayback(): void {
    this.stopSourceOnly();
    this.beatPulse = 0;
    this.bassEnergy = 0;
  }

  private stopSourceOnly(): void {
    this.playing = false;
    if (this.source) {
      try {
        this.source.stop();
      } catch {
        // already stopped
      }
      try {
        this.source.disconnect();
      } catch {
        // ignore
      }
      this.source = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // ignore
      }
      this.analyser = null;
    }
    if (this.gain) {
      try {
        this.gain.disconnect();
      } catch {
        // ignore
      }
      this.gain = null;
    }
    this.freqBins = null;
  }

  /** Full cleanup releasing decoded AudioBuffer & closing AudioContext cleanly. */
  public unload(): void {
    this.stopSourceOnly();
    this.buffer = null;
    this.loaded = false;
    this.trackName = '';
    this.resetDetectors();
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // ignore
      }
      this.ctx = null;
    }
  }

  /** Zero overhead when unloaded; updates bass energy & adaptive beat peak when active. */
  public update(dt: number): boolean {
    if (!this.playing || !this.analyser || !this.freqBins || !this.ctx) {
      this.beatPulse = Math.max(0, this.beatPulse - dt * 5);
      return false;
    }

    this.analyser.getByteFrequencyData(this.freqBins);
    const binHz = this.ctx.sampleRate / this.analyser.fftSize;
    const minBin = Math.max(1, Math.floor(20 / binHz));
    const maxBin = Math.min(this.freqBins.length - 1, Math.ceil(180 / binHz));

    let sum = 0;
    let count = 0;
    for (let i = minBin; i <= maxBin; i++) {
      sum += this.freqBins[i] / 255;
      count++;
    }
    const energy = count > 0 ? sum / count : 0;
    this.bassEnergy = energy;

    // Adaptive local average over ~0.72s rolling window
    let avg = 0;
    const n = this.historyFilled;
    for (let i = 0; i < n; i++) avg += this.history[i];
    avg = n > 0 ? avg / n : 0.15;

    this.history[this.historyIdx] = energy;
    this.historyIdx = (this.historyIdx + 1) % this.history.length;
    if (this.historyFilled < this.history.length) this.historyFilled++;

    const now = performance.now();
    const minGapMs = 240; // cap ~250 BPM
    const threshold = Math.max(0.22, avg * 1.32 + 0.065);
    let beatFired = false;

    if (energy > threshold && !this.lastPeakFrame && now - this.lastBeatMs >= minGapMs) {
      const interval = now - this.lastBeatMs;
      if (interval >= 260 && interval <= 1100) {
        this.prevIntervalMs = this.prevIntervalMs * 0.72 + interval * 0.28;
        this.estimatedBpm = Math.round(Math.max(65, Math.min(220, 60000 / this.prevIntervalMs)));
      }
      this.lastBeatMs = now;
      this.beatPulse = 1;
      this.beatCount++;
      this.lastPeakFrame = true;
      beatFired = true;
    } else {
      if (energy < threshold * 0.88) this.lastPeakFrame = false;
      this.beatPulse = Math.max(0, this.beatPulse - dt * 4.2);
    }

    return beatFired;
  }

  /** Returns true when player action falls within ±windowMs (default 120ms) of a beat peak! */
  public isWithinBeatWindow(windowMs = 120): boolean {
    if (!this.playing || this.lastBeatMs <= 0) return false;
    const now = performance.now();
    const sinceLast = now - this.lastBeatMs;
    if (sinceLast <= windowMs) return true;
    const expectedNext = this.lastBeatMs + this.prevIntervalMs;
    return Math.abs(now - expectedNext) <= windowMs;
  }

  public isActive(): boolean {
    return this.loaded && this.playing;
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public getState(): BeatAnalyzerState {
    return {
      loaded: this.loaded,
      playing: this.playing,
      trackName: this.trackName,
      bassEnergy: this.bassEnergy,
      beatPulse: this.beatPulse,
      estimatedBpm: this.estimatedBpm,
      inBeatWindow: this.isWithinBeatWindow(120),
      beatCount: this.beatCount,
    };
  }
}
