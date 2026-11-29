import { mulberry32 } from '../../shared/rng';
import type { MusicStyle } from '../../config/tables';
import { DEFAULT_STYLE, barFor, beatSeconds, midiToHz, type NoteEvent } from './musicPattern';

export interface Volumes {
  readonly master: number;
  readonly music: number;
  readonly sfx: number;
}

type Ctx = AudioContext;

/**
 * Audio del juego con Web Audio, sin archivos: efectos sintetizados y música chicha procedural.
 * El contexto se crea con la primera interacción, como exigen los navegadores.
 */
export class AudioEngine {
  /**
   * @param recordedShout ruta de un grito "¡Sapo!" grabado (por ejemplo `audio/sapo.mp3` en `public/`).
   * Si es null, se usa el croar sintetizado. Se configura en `config/juice.ts`.
   */
  constructor(private readonly recordedShout: string | null = null) {}

  private ctx: Ctx | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private shout: AudioBuffer | null = null;
  private volumes: Volumes = { master: 0.8, music: 0.35, sfx: 0.8 };
  private musicTimer = 0;
  private nextBarTime = 0;
  private bar = 0;
  private intensity: 0 | 1 = 0;
  private musicOn = false;
  private readonly musicRandom = { next: mulberry32(2026) };

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** Llamar desde un evento de usuario. Seguro llamarlo varias veces. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioCtor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    this.ctx = ctx;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 3;
    this.master = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.master.connect(compressor);
    compressor.connect(ctx.destination);
    this.noise = this.makeNoise(ctx);
    this.applyVolumes();
    if (this.recordedShout) void this.loadShout(ctx, this.recordedShout);
    if (this.musicOn) this.startScheduler();
  }

  setVolumes(volumes: Volumes): void {
    this.volumes = volumes;
    this.applyVolumes();
  }

  // ---------------------------------------------------------------- música

  playMusic(intensity: 0 | 1 = 0): void {
    this.intensity = intensity;
    this.musicOn = true;
    if (this.ctx && !this.musicTimer) this.startScheduler();
  }

  setIntensity(intensity: 0 | 1): void {
    this.intensity = intensity;
  }

  /** Cambia la música al estilo del barrio (o a la cumbia brava) a partir del próximo compás. */
  setStyle(style: MusicStyle): void {
    this.style = style;
  }

  /** El estilo que suena, para las pruebas. */
  get currentStyle(): MusicStyle {
    return this.style;
  }

  private style: MusicStyle = DEFAULT_STYLE;

  stopMusic(): void {
    this.musicOn = false;
    window.clearInterval(this.musicTimer);
    this.musicTimer = 0;
  }

  private startScheduler(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    window.clearInterval(this.musicTimer);
    this.nextBarTime = ctx.currentTime + 0.1;
    // Scheduler con anticipación: programa los compases un poco antes para que nunca se desfasen.
    this.musicTimer = window.setInterval(() => {
      if (!this.musicOn) return;
      while (this.nextBarTime < ctx.currentTime + 0.25) {
        // El jefe acelera el barrio un poco más.
        const bpm = this.style.bpm + (this.intensity === 1 ? 6 : 0);
        const beat = beatSeconds(bpm);
        for (const event of barFor(this.style)(this.bar, this.intensity, this.musicRandom, this.style)) {
          this.playNote(event, this.nextBarTime + event.beat * beat, beat);
        }
        this.nextBarTime += beat * 4;
        this.bar += 1;
      }
    }, 40);
  }

  private playNote(event: NoteEvent, time: number, beat: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const out = this.musicBus;
    const length = event.length * beat;
    switch (event.instrument) {
      case 'guiro': {
        // Raspado: ruido agudo con una envolvente dentada.
        const source = this.noiseSource(ctx);
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 4200;
        band.Q.value = 1.2;
        const gain = ctx.createGain();
        const teeth = Math.max(2, Math.floor(length * 70));
        gain.gain.setValueAtTime(0, time);
        for (let i = 0; i < teeth; i++) {
          const t = time + (i / teeth) * length;
          gain.gain.linearRampToValueAtTime(0.18 * event.velocity, t + 0.002);
          gain.gain.linearRampToValueAtTime(0.03 * event.velocity, t + length / teeth);
        }
        gain.gain.linearRampToValueAtTime(0, time + length + 0.01);
        source.connect(band).connect(gain).connect(out);
        source.start(time);
        source.stop(time + length + 0.05);
        break;
      }
      case 'bass': {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = midiToHz(event.note);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 520;
        const gain = this.envelope(ctx, time, 0.005, length, 0.45 * event.velocity);
        osc.connect(filter).connect(gain).connect(out);
        osc.start(time);
        osc.stop(time + length + 0.1);
        break;
      }
      case 'guitar': {
        // Guitarra chicha: onda cuadrada con filtro que barre (wah) y un trémolo leve.
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = midiToHz(event.note + 12);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 6;
        filter.frequency.setValueAtTime(900, time);
        filter.frequency.exponentialRampToValueAtTime(2600, time + length * 0.5);
        filter.frequency.exponentialRampToValueAtTime(1100, time + length);
        const gain = this.envelope(ctx, time, 0.004, length, 0.09 * event.velocity);
        osc.connect(filter).connect(gain).connect(out);
        osc.start(time);
        osc.stop(time + length + 0.1);
        break;
      }
      case 'kick': {
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(140, time);
        osc.frequency.exponentialRampToValueAtTime(48, time + 0.16);
        const gain = this.envelope(ctx, time, 0.002, 0.18, 0.55 * event.velocity);
        osc.connect(gain).connect(out);
        osc.start(time);
        osc.stop(time + 0.25);
        break;
      }
      case 'cowbell': {
        // Cencerro: dos cuadradas desafinadas por un pasabanda, con caída corta.
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 820;
        band.Q.value = 2.4;
        const gain = this.envelope(ctx, time, 0.001, 0.16, 0.14 * event.velocity);
        band.connect(gain).connect(out);
        for (const frequency of [540, 800]) {
          const osc = ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.value = frequency;
          osc.connect(band);
          osc.start(time);
          osc.stop(time + 0.2);
        }
        break;
      }
      case 'conga': {
        // Conga: senoide que baja de tono; el golpe abierto es más agudo y trae un chasquido.
        const open = event.note === 1;
        const tone = open ? 330 : 205;
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(tone, time);
        osc.frequency.exponentialRampToValueAtTime(tone * 0.82, time + 0.15);
        osc.connect(this.envelope(ctx, time, 0.002, 0.2, 0.3 * event.velocity)).connect(out);
        osc.start(time);
        osc.stop(time + 0.26);
        if (open) {
          const slap = this.noiseSource(ctx);
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 1800;
          slap
            .connect(hp)
            .connect(this.envelope(ctx, time, 0.001, 0.03, 0.08 * event.velocity))
            .connect(out);
          slap.start(time);
          slap.stop(time + 0.05);
        }
        break;
      }
      case 'organ': {
        // Órgano de cumbia: cuadrada con su octava en senoide, cerrada por un pasabajos, golpe corto.
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 2400;
        const gain = this.envelope(ctx, time, 0.004, length, 0.045 * event.velocity);
        filter.connect(gain).connect(out);
        for (const [type, octave] of [
          ['square', 0],
          ['sine', 12],
        ] as const) {
          const osc = ctx.createOscillator();
          osc.type = type;
          osc.frequency.value = midiToHz(event.note + octave);
          osc.connect(filter);
          osc.start(time);
          osc.stop(time + length + 0.1);
        }
        break;
      }
      case 'whistle': {
        // Silbato de fiesta: senoide aguda con trino rápido; el segundo pitazo sube.
        const osc = ctx.createOscillator();
        const start = event.note === 1 ? 2300 : 2600;
        osc.frequency.setValueAtTime(start, time);
        osc.frequency.linearRampToValueAtTime(event.note === 1 ? 2950 : 2600, time + length * 0.7);
        const trill = ctx.createOscillator();
        trill.frequency.value = 26;
        const depth = ctx.createGain();
        depth.gain.value = 90;
        trill.connect(depth).connect(osc.frequency);
        osc.connect(this.envelope(ctx, time, 0.006, length, 0.06 * event.velocity)).connect(out);
        osc.start(time);
        trill.start(time);
        osc.stop(time + length + 0.05);
        trill.stop(time + length + 0.05);
        break;
      }
      case 'timbal': {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, time);
        osc.frequency.exponentialRampToValueAtTime(320, time + 0.12);
        const gain = this.envelope(ctx, time, 0.001, 0.14, 0.25 * event.velocity);
        osc.connect(gain).connect(out);
        osc.start(time);
        osc.stop(time + 0.2);
        const hit = this.noiseSource(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2500;
        hit
          .connect(hp)
          .connect(this.envelope(ctx, time, 0.001, 0.05, 0.12 * event.velocity))
          .connect(out);
        hit.start(time);
        hit.stop(time + 0.08);
        break;
      }
    }
  }

  // ---------------------------------------------------------------- efectos

  /** Clink metálico (FM con parciales inarmónicos). El tono sube con el valor del agujero. */
  clink(pitch: number, velocity = 1): void {
    this.sfx((ctx, time, out) => {
      for (const [ratio, level, decay] of [
        [1, 0.32, 0.45],
        [2.76, 0.14, 0.25],
        [5.4, 0.07, 0.12],
      ] as const) {
        const carrier = ctx.createOscillator();
        carrier.frequency.value = pitch * ratio;
        const mod = ctx.createOscillator();
        mod.frequency.value = pitch * ratio * 3.47;
        const modGain = ctx.createGain();
        modGain.gain.setValueAtTime(pitch * 1.6, time);
        modGain.gain.exponentialRampToValueAtTime(1, time + decay);
        mod.connect(modGain).connect(carrier.frequency);
        carrier.connect(this.envelope(ctx, time, 0.002, decay, level * velocity)).connect(out);
        mod.start(time);
        carrier.start(time);
        mod.stop(time + decay + 0.05);
        carrier.stop(time + decay + 0.05);
      }
    });
  }

  /** Golpe seco de madera, con volumen según la velocidad del impacto. */
  wood(speed: number): void {
    this.sfx((ctx, time, out) => {
      const source = this.noiseSource(ctx);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900 + Math.min(4, speed) * 120;
      band.Q.value = 2.2;
      source
        .connect(band)
        .connect(this.envelope(ctx, time, 0.001, 0.07, Math.min(0.5, 0.1 + speed * 0.1)))
        .connect(out);
      source.start(time);
      source.stop(time + 0.1);
      const body = ctx.createOscillator();
      body.frequency.setValueAtTime(240, time);
      body.frequency.exponentialRampToValueAtTime(120, time + 0.06);
      body.connect(this.envelope(ctx, time, 0.001, 0.06, Math.min(0.3, speed * 0.06))).connect(out);
      body.start(time);
      body.stop(time + 0.08);
    });
  }

  /** Golpe contra bronce: más brillante y con cola corta. */
  bronze(speed: number): void {
    this.clink(520 + Math.min(4, speed) * 40, Math.min(0.5, 0.1 + speed * 0.08));
  }

  swoosh(): void {
    this.sfx((ctx, time, out) => {
      const source = this.noiseSource(ctx);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 1.5;
      band.frequency.setValueAtTime(400, time);
      band.frequency.exponentialRampToValueAtTime(2400, time + 0.18);
      source
        .connect(band)
        .connect(this.envelope(ctx, time, 0.04, 0.16, 0.22))
        .connect(out);
      source.start(time);
      source.stop(time + 0.25);
    });
  }

  /** Tick de la cuenta del puntaje; sube de tono con cada paso. */
  tick(step: number): void {
    this.sfx((ctx, time, out) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 900 * 2 ** (Math.min(step, 24) / 24);
      osc.connect(this.envelope(ctx, time, 0.001, 0.03, 0.05)).connect(out);
      osc.start(time);
      osc.stop(time + 0.05);
    });
  }

  lost(): void {
    this.sfx((ctx, time, out) => {
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(180, time);
      osc.frequency.exponentialRampToValueAtTime(70, time + 0.22);
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 300;
      osc
        .connect(low)
        .connect(this.envelope(ctx, time, 0.005, 0.25, 0.3))
        .connect(out);
      osc.start(time);
      osc.stop(time + 0.3);
    });
  }

  buy(): void {
    this.notes([76, 83], 0.07, 'triangle', 0.2);
  }

  /** Moneda que cae sobre el mostrador al pagar: un clink corto que sube de tono con cada moneda. */
  coinDrop(step: number): void {
    this.clink(1180 * 2 ** (Math.min(step, 14) / 18), 0.55);
  }

  /** Caja registradora: "ka" de golpe seco y "ching" de campana. */
  register(): void {
    this.sfx((ctx, time, out) => {
      const hit = this.noiseSource(ctx);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1800;
      band.Q.value = 1.2;
      hit
        .connect(band)
        .connect(this.envelope(ctx, time, 0.001, 0.06, 0.3))
        .connect(out);
      hit.start(time);
      hit.stop(time + 0.08);
    });
    window.setTimeout(() => {
      this.clink(2093, 0.8);
      this.clink(2637, 0.6);
    }, 70);
  }

  /** Carta que se reparte sobre la mesa. */
  deal(): void {
    this.sfx((ctx, time, out) => {
      const source = this.noiseSource(ctx);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(3200, time);
      band.frequency.exponentialRampToValueAtTime(1400, time + 0.06);
      band.Q.value = 0.9;
      source
        .connect(band)
        .connect(this.envelope(ctx, time, 0.001, 0.07, 0.16))
        .connect(out);
      source.start(time);
      source.stop(time + 0.1);
    });
  }

  /** Sello de goma sobre la carta: golpe grave con un poco de madera. */
  stamp(): void {
    this.sfx((ctx, time, out) => {
      const body = ctx.createOscillator();
      body.frequency.setValueAtTime(150, time);
      body.frequency.exponentialRampToValueAtTime(55, time + 0.12);
      body.connect(this.envelope(ctx, time, 0.001, 0.14, 0.45)).connect(out);
      body.start(time);
      body.stop(time + 0.18);
    });
    this.wood(2.5);
  }

  /** Fanfarria corta para un récord o una medalla. */
  fanfare(): void {
    this.notes([72, 76, 79, 84], 0.09, 'square', 0.12);
  }

  error(): void {
    this.sfx((ctx, time, out) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 140;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 800;
      osc
        .connect(low)
        .connect(this.envelope(ctx, time, 0.005, 0.16, 0.12))
        .connect(out);
      osc.start(time);
      osc.stop(time + 0.2);
    });
  }

  /** Sonido metálico de Don Cerrojo cuando asoma la placa. */
  bossClank(): void {
    this.sfx((ctx, time, out) => {
      for (const delay of [0, 0.09]) {
        const carrier = ctx.createOscillator();
        carrier.frequency.value = 180;
        const mod = ctx.createOscillator();
        mod.frequency.value = 180 * 1.41;
        const modGain = ctx.createGain();
        modGain.gain.setValueAtTime(600, time + delay);
        modGain.gain.exponentialRampToValueAtTime(10, time + delay + 0.25);
        mod.connect(modGain).connect(carrier.frequency);
        carrier.connect(this.envelope(ctx, time + delay, 0.001, 0.3, 0.22)).connect(out);
        mod.start(time + delay);
        carrier.start(time + delay);
        mod.stop(time + delay + 0.35);
        carrier.stop(time + delay + 0.35);
      }
    });
  }

  /** Fanfarria del "¡SAPO!": arpegio que sube, croar y, si existe, el grito grabado. */
  sapo(): void {
    this.notes([72, 76, 79, 84, 88], 0.06, 'sawtooth', 0.12, 1400);
    this.croak();
    if (this.shout) {
      const ctx = this.ctx;
      if (!ctx) return;
      const source = ctx.createBufferSource();
      source.buffer = this.shout;
      source.connect(this.sfxBus);
      source.start(ctx.currentTime + 0.05);
    }
  }

  croak(): void {
    this.sfx((ctx, time, out) => {
      for (const delay of [0, 0.16]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, time + delay);
        osc.frequency.linearRampToValueAtTime(115, time + delay + 0.12);
        const trem = ctx.createOscillator();
        trem.frequency.value = 34;
        const tremGain = ctx.createGain();
        tremGain.gain.value = 0.5;
        const vca = ctx.createGain();
        vca.gain.value = 0.5;
        trem.connect(tremGain).connect(vca.gain);
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 650;
        band.Q.value = 3;
        osc
          .connect(band)
          .connect(vca)
          .connect(this.envelope(ctx, time + delay, 0.01, 0.13, 0.5))
          .connect(out);
        osc.start(time + delay);
        trem.start(time + delay);
        osc.stop(time + delay + 0.16);
        trem.stop(time + delay + 0.16);
      }
    });
  }

  /** Redoble corto de "¡mesa ganada!". */
  drum(): void {
    this.sfx((ctx, time, out) => {
      const hits = [0, 0.09, 0.18, 0.27, 0.42];
      hits.forEach((offset, i) => {
        const source = this.noiseSource(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1200;
        const level = i === hits.length - 1 ? 0.35 : 0.2;
        source
          .connect(hp)
          .connect(this.envelope(ctx, time + offset, 0.001, 0.09, level))
          .connect(out);
        source.start(time + offset);
        source.stop(time + offset + 0.12);
        const body = ctx.createOscillator();
        body.frequency.setValueAtTime(190, time + offset);
        body.frequency.exponentialRampToValueAtTime(90, time + offset + 0.1);
        body.connect(this.envelope(ctx, time + offset, 0.001, 0.1, level * 1.2)).connect(out);
        body.start(time + offset);
        body.stop(time + offset + 0.14);
      });
    });
  }

  // ---------------------------------------------------------------- utilidades

  private sfx(build: (ctx: Ctx, time: number, out: AudioNode) => void): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    build(ctx, ctx.currentTime + 0.005, this.sfxBus);
  }

  private notes(midi: readonly number[], spacing: number, type: OscillatorType, level: number, cutoff = 4000): void {
    this.sfx((ctx, time, out) => {
      midi.forEach((note, i) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = midiToHz(note);
        const low = ctx.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.value = cutoff;
        const start = time + i * spacing;
        osc
          .connect(low)
          .connect(this.envelope(ctx, start, 0.004, 0.22, level))
          .connect(out);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    });
  }

  private envelope(ctx: Ctx, time: number, attack: number, decay: number, level: number): GainNode {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, level), time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
    return gain;
  }

  private noiseSource(ctx: Ctx): AudioBufferSourceNode {
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    return source;
  }

  private makeNoise(ctx: Ctx): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const random = mulberry32(5);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    return buffer;
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.volumes.master;
    this.musicBus.gain.value = this.volumes.music;
    this.sfxBus.gain.value = this.volumes.sfx;
  }

  /** Carga el grito grabado; si falla, se queda el sintetizado. */
  private async loadShout(ctx: Ctx, path: string): Promise<void> {
    try {
      const response = await fetch(path);
      if (!response.ok) return;
      this.shout = await ctx.decodeAudioData(await response.arrayBuffer());
    } catch {
      this.shout = null;
    }
  }
}
