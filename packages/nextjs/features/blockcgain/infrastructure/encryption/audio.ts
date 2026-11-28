import { unlockKey } from "../../services/api";
import { decryptBytes, fromBase64 } from "./crypto";
import { getDemoAudioUrl } from "../../lib/demoAudio";
import { ipfsUrl } from "../storage/ipfs";
import type { PlayerTrack } from "~~/features/blockcgain/types";

const unlocked = new Map<string, string>(); // track id -> object URL of the decrypted audio

/**
 * Picks what the player should load for a track:
 *  - demo CIDs ("demo-…")   -> a generated clip, no network
 *  - not owned              -> the free 30 second preview from IPFS
 *  - owned or your own      -> ask the key service for the key (wallet signature),
 *                              download the encrypted file, decrypt it in the browser
 */
export async function resolveAudioUrl(
  track: PlayerTrack,
  wallet: { address?: string; sign: (message: string) => Promise<string> },
): Promise<string> {
  if (!track.audioCID || track.audioCID.startsWith("demo")) {
    return getDemoAudioUrl(track.id, track.duration > 0 ? track.duration : 150);
  }

  if (track.access === "preview") {
    if (!track.previewCID) throw new Error("This track has no preview. Buy it to listen.");
    return ipfsUrl(track.previewCID);
  }

  const cached = unlocked.get(track.id);
  if (cached) return cached;

  if (!wallet.address) throw new Error("Connect your wallet to play this track.");
  const key = fromBase64(await unlockKey(Number(track.id), wallet.address, wallet.sign));

  const res = await fetch(ipfsUrl(track.audioCID));
  if (!res.ok) throw new Error("Could not download the audio file from IPFS.");
  const plain = await decryptBytes(await res.arrayBuffer(), key);

  const url = URL.createObjectURL(new Blob([plain], { type: track.mime || "audio/mpeg" }));
  unlocked.set(track.id, url);
  return url;
}
