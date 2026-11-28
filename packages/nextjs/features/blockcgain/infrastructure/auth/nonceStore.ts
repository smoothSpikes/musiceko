
import { randomBytes } from "crypto";
import { HttpError } from "~~/lib/http";

const NONCE_TTL_MS = 5 * 60 * 1000;

type NonceEntry = {
  address: string;
  action: string;
  expiresAt: number;
};

const nonces = new Map<string, NonceEntry>();

export function createNonce(address: string, action: string): string {
  const nonce = randomBytes(32).toString("hex");

  nonces.set(nonce, {
    address: address.toLowerCase(),
    action,
    expiresAt: Date.now() + NONCE_TTL_MS,
  });

  return nonce;
}

export function consumeNonce(
  nonce: unknown,
  address: string,
  action: string,
): void {
  if (typeof nonce !== "string") {
    throw new HttpError(400, "Invalid nonce.");
  }

  const entry = nonces.get(nonce);

  // Consume it immediately, even if subsequent checks fail.
  nonces.delete(nonce);

  if (!entry) {
    throw new HttpError(401, "Nonce is invalid or already used.");
  }

  if (entry.expiresAt < Date.now()) {
    throw new HttpError(401, "Nonce expired. Try again.");
  }

  if (
    entry.address !== address.toLowerCase() ||
    entry.action !== action
  ) {
    throw new HttpError(401, "Nonce does not match this request.");
  }
}

