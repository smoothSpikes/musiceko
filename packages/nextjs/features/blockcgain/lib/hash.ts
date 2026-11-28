/** SHA-256 of the original audio file as a 0x-prefixed bytes32, for publishTrack(). */
export async function sha256Hex(file: File): Promise<`0x${string}`> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const hex = Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
  return `0x${hex}`;
}
