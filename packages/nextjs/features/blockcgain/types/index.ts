export type TrackMeta = {
  cover?: string; // ipfs://<cid>, bare CID, or https URL
  preview?: string; // free 30 second clip
  description?: string;
  genre?: string;
  mime?: string; // mime type of the original audio
  duration?: number; // seconds
};

/** A track as read from MusicRegistry plus derived, per-wallet fields. */
export type ChainTrack = {
  id: number;
  artist: `0x${string}`;
  artistName: string;
  title: string;
  metadataCID: string;
  encryptedAudioCID: string;
  fileHash: `0x${string}`;
  price: bigint; // wei
  publishedAt: number; // unix seconds
  available: boolean;
  meta: TrackMeta;
  owned: boolean; // connected wallet has purchased it
  isMine: boolean; // connected wallet is the artist
};

/** The minimum the audio player needs. */
export type PlayerTrack = {
  id: string;
  title: string;
  artist: string;
  duration: number;
  artSeed: string;
  cover?: string;
  audioCID: string;
  previewCID?: string;
  mime?: string;
  /** "full" plays the decrypted track, "preview" plays the free clip. */
  access: "full" | "preview";
};

export const toPlayerTrack = (t: ChainTrack): PlayerTrack => ({
  id: String(t.id),
  title: t.title,
  artist: t.artistName,
  duration: t.meta.duration ?? 0,
  artSeed: `${t.id}-${t.title}`,
  cover: t.meta.cover,
  audioCID: t.encryptedAudioCID,
  previewCID: t.meta.preview,
  mime: t.meta.mime,
  access: t.owned || t.isMine ? "full" : "preview",
});
