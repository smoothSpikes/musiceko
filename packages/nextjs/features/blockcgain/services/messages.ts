
/**
 * Wallet-signed messages shared by the browser and API routes.
 */

export const MESSAGE_TTL_MS = 5 * 60 * 1000;

/**
 * Authorizes the publishing workflow:
 * - Audio and media uploads
 * - Encryption key registration
 *
 * One signature intentionally covers the complete publishing session.
 */
export const sessionMessage = (timestamp: number) =>
  [
    "Blockcgain",
    "Version: 1",
    "Action: Publish session",
    "Valid for: 5 minutes",
    `Timestamp: ${timestamp}`,
  ].join("\n");

/**
 * Authorizes a request to unlock one specific track.
 */
export const unlockMessage = (
  trackId: number | string,
  timestamp: number,
  nonce: string,
) =>
  [
    "Blockcgain",
    "Version: 1",
    "Action: Unlock track",
    `Track ID: ${trackId}`,
    `Timestamp: ${timestamp}`,
    `Nonce: ${nonce}`,
  ].join("\n");

export type SessionAuth = {
  address: string;
  timestamp: number;
  signature: string;
};

