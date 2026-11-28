/**
 * Demo audio: renders a short generative piece per track into a WAV blob so the
 * player has real, seekable audio before any music is uploaded.
 *
 * When you have real files (IPFS, Arweave, S3), add `audioUrl` to the Track type
 * and use it in PlayerProvider instead of calling getDemoAudioUrl().
 */
import { hashSeed, mulberry32 } from "./rng";

const SAMPLE_RATE = 11025;
const cache = new Map<string, string>();

function render(seed: string, seconds: number): Float32Array {
  const rng = mulberry32(hashSeed(seed));
  const n = Math.floor(seconds * SAMPLE_RATE);
  const out = new Float32Array(n);

  const root = 40 + Math.floor(rng() * 10); // MIDI note
  const scale = [0, 3, 5, 7, 10, 12, 15, 17];
  const bpm = 66 + Math.floor(rng() * 30);
  const step = 60 / bpm / 2; // eighth note in seconds
  const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

  const tone = (t0: number, freq: number, dur: number, amp: number, attack: number, decay: number) => {
    const start = Math.floor(t0 * SAMPLE_RATE);
    const len = Math.min(Math.floor(dur * SAMPLE_RATE), n - start);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, t / attack) * Math.exp(-t * decay);
      const ph = 2 * Math.PI * freq * t;
      out[start + i] += amp * env * (Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph));
    }
  };

  const kick = (t0: number) => {
    const start = Math.floor(t0 * SAMPLE_RATE);
    const len = Math.min(Math.floor(0.22 * SAMPLE_RATE), n - start);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      phase += (2 * Math.PI * (45 + 90 * Math.exp(-t * 28))) / SAMPLE_RATE;
      out[start + i] += 0.45 * Math.exp(-t * 14) * Math.sin(phase);
    }
  };

  const hat = (t0: number) => {
    const start = Math.floor(t0 * SAMPLE_RATE);
    const len = Math.min(Math.floor(0.05 * SAMPLE_RATE), n - start);
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const x = rng() * 2 - 1;
      out[start + i] += 0.05 * Math.exp(-(i / SAMPLE_RATE) * 70) * (x - prev);
      prev = x;
    }
  };

  const melody = Array.from({ length: 8 }, () => scale[Math.floor(rng() * scale.length)]);
  const chordRoots = [0, 0, 5, 3];
  const steps = Math.floor(seconds / step);

  for (let s = 0; s < steps; s++) {
    const t = s * step;
    const chord = chordRoots[Math.floor(s / 16) % chordRoots.length];

    if (s % 16 === 0) {
      tone(t, hz(root + chord + 12), step * 16, 0.05, 0.8, 0.5);
      tone(t, hz(root + chord + 19), step * 16, 0.04, 0.9, 0.5);
      tone(t, hz(root + chord + 15), step * 16, 0.04, 1.0, 0.5);
    }
    if (s % 8 === 0) tone(t, hz(root + chord - 12), step * 8, 0.18, 0.01, 1.6);
    if (s % 4 === 0) kick(t);
    if (s % 2 === 1) hat(t);
    if (rng() < 0.72) tone(t, hz(root + chord + 12 + melody[s % 8]), step * 3, 0.09, 0.005, 5);
  }

  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  const gain = peak > 0 ? 0.85 / peak : 1;
  const fade = Math.min(n / 2, Math.floor(0.6 * SAMPLE_RATE));
  for (let i = 0; i < n; i++) {
    let g = gain;
    if (i < fade) g *= i / fade;
    if (i > n - fade) g *= (n - i) / fade;
    out[i] *= g;
  }
  return out;
}

function toWav(samples: Float32Array): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export function getDemoAudioUrl(trackId: string, seconds: number): string {
  const cached = cache.get(trackId);
  if (cached) return cached;
  const url = URL.createObjectURL(toWav(render(trackId, seconds)));
  cache.set(trackId, url);
  return url;
}
