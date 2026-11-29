import { createSession, registerKey, uploadToIpfs } from "../services/api";
import { encryptBytes, generateKey } from "../infrastructure/encryption/crypto";
import { sha256Hex } from "../lib/hash";
import { makePreview } from "../lib/preview";

export const PUBLISH_STEPS = [
  "Prepare a 30 second preview",
  "Encrypt the audio",
  "Upload files to IPFS",
  "Store the decryption key",
  "Commit file hash on-chain",
  "Publish on-chain",
] as const;

export type PublishInput = {
  file: File;
  cover?: File | null;
  title: string;
  genre: string;
  description: string;
};

export type PreparedRelease = {
  metadataCID: string;
  audioCID: string;
  fileHash: `0x${string}`;
};

/**
 * Everything that happens before the publishTrack transaction:
 * hash, preview, encrypt, upload, then hand the key to the key service.
 * One wallet signature covers the uploads and the key registration.
 */
export async function prepareRelease(
  input: PublishInput,
  opts: { address: string; sign: (message: string) => Promise<string>; onStep: (index: number) => void },
): Promise<PreparedRelease> {
  const { file, cover, title, genre, description } = input;

  opts.onStep(0);
  const fileHash = await sha256Hex(file);
  const preview = await makePreview(file);

  opts.onStep(1);
  const key = generateKey();
  const encrypted = await encryptBytes(await file.arrayBuffer(), key);

  opts.onStep(2);
  const auth = await createSession(opts.address, opts.sign);
  const [audioCID, previewCID, coverCID] = await Promise.all([
    uploadToIpfs(encrypted, "audio.enc", auth),
    uploadToIpfs(preview.blob, "preview.wav", auth),
    cover ? uploadToIpfs(cover, cover.name, auth) : Promise.resolve(undefined),
  ]);

  const metadata = {
    title,
    description: description || undefined,
    genre: genre || undefined,
    duration: Math.round(preview.duration),
    mime: file.type || "audio/mpeg",
    preview: `ipfs://${previewCID}`,
    cover: coverCID ? `ipfs://${coverCID}` : undefined,
  };
  const metadataCID = await uploadToIpfs(
    new Blob([JSON.stringify(metadata)], { type: "application/json" }),
    "metadata.json",
    auth,
  );

  opts.onStep(3);
  await registerKey(audioCID, key, auth);

  return { metadataCID, audioCID, fileHash };
}
