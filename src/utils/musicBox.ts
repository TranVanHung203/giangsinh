// Synthesized warm celesta / music-box Christmas chime & interaction sounds (Web Audio API)

interface NoteStep {
  freq: number;
  beats: number;
}

// "We Wish You a Merry Christmas" gentle music box loop
const MELODY: NoteStep[] = [
  { freq: 392.0, beats: 1 }, // G4
  { freq: 523.25, beats: 1 }, // C5
  { freq: 523.25, beats: 0.5 },
  { freq: 587.33, beats: 0.5 }, // D5
  { freq: 523.25, beats: 0.5 },
  { freq: 493.88, beats: 0.5 }, // B4
  { freq: 440.0, beats: 1 }, // A4
  { freq: 440.0, beats: 1 },
  { freq: 440.0, beats: 1 },
  { freq: 587.33, beats: 1 }, // D5
  { freq: 587.33, beats: 0.5 },
  { freq: 659.25, beats: 0.5 }, // E5
  { freq: 587.33, beats: 0.5 },
  { freq: 523.25, beats: 0.5 },
  { freq: 493.88, beats: 1 }, // B4
  { freq: 392.0, beats: 1 }, // G4
  { freq: 392.0, beats: 1 },
  { freq: 659.25, beats: 1 }, // E5
  { freq: 659.25, beats: 0.5 },
  { freq: 698.46, beats: 0.5 }, // F5
  { freq: 659.25, beats: 0.5 },
  { freq: 587.33, beats: 0.5 },
  { freq: 523.25, beats: 1 }, // C5
  { freq: 440.0, beats: 1 }, // A4
  { freq: 392.0, beats: 0.5 },
  { freq: 392.0, beats: 0.5 },
  { freq: 440.0, beats: 1 }, // A4
  { freq: 587.33, beats: 1 }, // D5
  { freq: 493.88, beats: 1 }, // B4
  { freq: 523.25, beats: 2 }, // C5
];

class ChristmasAudio {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private noteTimer: number | null = null;
  private noteIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playBell(freq: number, volume = 0.06, duration = 1.6): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();
    const harmGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    harmGain.gain.setValueAtTime(0.0001, now);
    harmGain.gain.linearRampToValueAtTime(volume * 0.22, now + 0.01);
    harmGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.55);

    osc.connect(gain);
    harmonic.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.05);
    harmonic.stop(now + duration * 0.6 + 0.05);
  }

  public startMusic(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.noteIndex = 0;
    const step = () => {
      if (!this.isPlaying) return;
      const note = MELODY[this.noteIndex];
      this.playBell(note.freq, 0.045, Math.max(0.9, note.beats * 0.95));
      this.noteIndex = (this.noteIndex + 1) % MELODY.length;
      const delayMs = note.beats * 560;
      this.noteTimer = window.setTimeout(step, delayMs);
    };
    step();
  }

  public stopMusic(): void {
    this.isPlaying = false;
    if (this.noteTimer !== null) {
      window.clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
  }

  public playSparkle(): void {
    const notes = [1046.5, 1318.5, 1567.98, 2093.0];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.playBell(f, 0.032, 0.7), idx * 55);
    });
  }

  public playChatChime(isOwn: boolean): void {
    this.playBell(isOwn ? 659.25 : 783.99, 0.03, 0.55);
  }

  public playFireworkPop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.09));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.3);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }
}

export const christmasAudio = new ChristmasAudio();
