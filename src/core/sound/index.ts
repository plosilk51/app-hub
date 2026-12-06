/** Tiny synthesized sounds (no audio files, works offline). Respects the hub's Sounds toggle. */
export type SoundName = 'correct' | 'wrong' | 'tap' | 'complete';

let enabled = true;
let ctx: AudioContext | null = null;

export function setSoundsEnabled(on: boolean) {
  enabled = on;
}
export function soundsEnabled() {
  return enabled;
}

const TONES: Record<SoundName, { freq: number[]; dur: number; type: OscillatorType; gain: number }> = {
  correct: { freq: [880], dur: 0.08, type: 'sine', gain: 0.08 },
  wrong: { freq: [220], dur: 0.14, type: 'triangle', gain: 0.1 },
  tap: { freq: [600], dur: 0.03, type: 'sine', gain: 0.03 },
  complete: { freq: [660, 880, 1100], dur: 0.09, type: 'sine', gain: 0.07 },
};

export function playSound(name: SoundName) {
  if (!enabled || typeof AudioContext === 'undefined') return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const tone = TONES[name];
    tone.freq.forEach((f, i) => {
      const c = ctx!;
      const t = c.currentTime + i * tone.dur;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = tone.type;
      osc.frequency.value = f;
      g.gain.setValueAtTime(tone.gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + tone.dur);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + tone.dur);
    });
  } catch {
    /* audio is optional */
  }
}
