import { verifySigned } from "~~/features/blockcgain/infrastructure/auth/auth";
import { getTrackInfo, hasPurchased } from "~~/features/blockcgain/infrastructure/blockchain/chain";
import { HttpError, handle } from "~~/lib/http";
import { getKey } from "~~/features/blockcgain/infrastructure/encryption/keyStore";
import { unlockMessage } from "~~/features/blockcgain/services/messages";
import { consumeNonce } from "~~/features/blockcgain/infrastructure/auth/nonceStore";

export const runtime = "nodejs";

/**
 * Releases a track's decryption key to its artist or to a wallet that has
 * bought it. Ownership is read from MusicMarketplace on every request.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => null)) as {
      trackId?: unknown;
      address?: unknown;
      timestamp?: unknown;
      signature?: unknown;
      nonce?: unknown;
    } | null;
    if (!body) throw new HttpError(400, "Invalid request body.");

    const trackId = Number(body.trackId);
    if (!Number.isInteger(trackId) || trackId < 1) throw new HttpError(400, "Invalid track id.");

if (typeof body.address !== "string") {
  throw new HttpError(400, "Invalid wallet address.");
}

const address = await verifySigned(
  body.address,
  unlockMessage(trackId, Number(body.timestamp), String(body.nonce)),
  body.signature,
  body.timestamp,
);

// Consume only after the signature has been verified.
consumeNonce(body.nonce, address, "unlock");
    const track = await getTrackInfo(trackId);
    if (!track) throw new HttpError(404, "Track not found.");

    const isArtist = track.artist.toLowerCase() === address.toLowerCase();
    if (!isArtist && !(await hasPurchased(trackId, address))) {
      throw new HttpError(403, "Buy this track to unlock it.");
    }

    const entry = await getKey(track.encryptedAudioCID);
    // The key must have been stored by the track's own artist, not by someone who guessed the CID.
    if (!entry || entry.owner !== track.artist.toLowerCase()) {
      throw new HttpError(404, "The artist has not stored a key for this track.");
    }

    return { key: entry.key };
  });
}
