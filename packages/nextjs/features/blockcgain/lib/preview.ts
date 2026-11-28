import { encodeWav } from "./wav";

const PREVIEW_SECONDS = 30;
const PREVIEW_RATE = 22050;
const FADE_SECONDS = 1.5;

/**
 * Cuts a 30 second, mono, 22 kHz preview out of the full track in the browser.
 * The preview is stored unencrypted so anyone can hear it before buying.
 * Also returns the full track's duration in seconds.
 */
export async function makePreview(file: File): Promise<{ blob: Blob; duration: number }> {
  const Ctx: typeof AudioContext =
    window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();

  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error("This browser could not read that audio file. Try MP3, WAV, M4A or OGG.");
  } finally {
    ctx.close().catch(() => undefined);
  }

  const seconds = Math.min(PREVIEW_SECONDS, decoded.duration);
  // Start a quarter of the way in, so the preview is not just the intro.
  const offset = Math.max(0, Math.min(decoded.duration * 0.25, decoded.duration - seconds));

  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(seconds * PREVIEW_RATE)), PREVIEW_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0, offset);

  const samples = (await offline.startRendering()).getChannelData(0).slice();
  const fade = Math.min(samples.length, Math.floor(FADE_SECONDS * PREVIEW_RATE));
  for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= i / fade;

  return { blob: encodeWav(samples, PREVIEW_RATE), duration: decoded.duration };
}
