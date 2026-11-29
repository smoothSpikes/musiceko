/**
 * Browser-side encryption. Audio is encrypted with AES-256-GCM before it leaves
 * the artist's machine. Stored layout: [12-byte IV][ciphertext + auth tag].
 */
const IV_LEN = 12;

export function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromBase64(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}

export function generateKey(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

const importKey = (raw: Uint8Array, usage: "encrypt" | "decrypt") =>
  crypto.subtle.importKey("raw", raw as BufferSource, "AES-GCM", false, [usage]);

export async function encryptBytes(data: ArrayBuffer, rawKey: Uint8Array): Promise<Blob> {
  validateKey(rawKey);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await importKey(rawKey, "encrypt"), data);
  return new Blob([iv as BlobPart, ct], { type: "application/octet-stream" });
}
function validateKey(rawKey: Uint8Array): void {
  if (rawKey.length !== 32) {
    throw new Error("Invalid encryption key. AES-256 requires 32 bytes.");
  }
}

export async function decryptBytes(blob: ArrayBuffer, rawKey: Uint8Array): Promise<ArrayBuffer> {
	  validateKey(rawKey);

  if (blob.byteLength <= IV_LEN) throw new Error("The audio file is corrupted.");
  const iv = new Uint8Array(blob, 0, IV_LEN);
  try {
    return await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await importKey(rawKey, "decrypt"), blob.slice(IV_LEN));
  } catch {
    throw new Error("Could not decrypt this track. The key does not match the file.");
  }
}
