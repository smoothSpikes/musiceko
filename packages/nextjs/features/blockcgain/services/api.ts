import { toBase64 } from "../infrastructure/encryption/crypto";
import { sessionMessage, unlockMessage } from "./messages";
import type { SessionAuth } from "./messages";

type Sign = (message: string) => Promise<string>;

async function failure(res: Response, fallback: string): Promise<Error> {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  return new Error(body?.error ?? fallback);
}

/** One wallet signature that covers every upload and the key registration of a publish. */
export async function createSession(address: string, sign: Sign): Promise<SessionAuth> {
  const timestamp = Date.now();
  return { address, timestamp, signature: await sign(sessionMessage(timestamp)) };
}

export async function uploadToIpfs(blob: Blob, name: string, auth: SessionAuth): Promise<string> {
  const form = new FormData();
  form.append("file", blob, name);
  const res = await fetch("/api/v1/storage/upload", {
    method: "POST",
    headers: {
      "x-blockcgain-address": auth.address,
      "x-blockcgain-timestamp": String(auth.timestamp),
      "x-blockcgain-signature": auth.signature,
    },
    body: form,
  });
  if (!res.ok) throw await failure(res, "Upload failed.");
  return ((await res.json()) as { cid: string }).cid;
}

export async function registerKey(audioCID: string, key: Uint8Array, auth: SessionAuth): Promise<void> {
  const res = await fetch("/api/v1/access/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ audioCID, key: toBase64(key), ...auth }),
  });
  if (!res.ok) throw await failure(res, "Could not store the decryption key.");
}

/** Asks the key service for a track's key. Needs a fresh signature each time. */

/** Asks the key service for a track's key using a single-use nonce. */
export async function unlockKey(
  trackId: number,
  address: string,
  sign: Sign,
): Promise<string> {
  // 1. Request a fresh nonce for this wallet.
  const nonceRes = await fetch("/api/v1/access/nonce", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address, action: "unlock" }),
  });

  if (!nonceRes.ok) {
    throw await failure(nonceRes, "Could not obtain an authentication nonce.");
  }

  const { nonce } = (await nonceRes.json()) as { nonce: string };

  // 2. Sign a message containing the nonce.
  const timestamp = Date.now();
  const signature = await sign(unlockMessage(trackId, timestamp, nonce));

  // 3. Submit the signed request.
  const res = await fetch("/api/v1/access/keys/unlock", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trackId, address, timestamp, nonce, signature }),
  });

  if (!res.ok) throw await failure(res, "Could not unlock this track.");

  return ((await res.json()) as { key: string }).key;
}

