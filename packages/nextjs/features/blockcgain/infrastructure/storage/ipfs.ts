import type { TrackMeta } from "~~/features/blockcgain/types";

const GATEWAY = (process.env.NEXT_PUBLIC_IPFS_GATEWAY ?? "https://ipfs.io/ipfs").replace(/\/$/, "");
const LOCAL_CID = /^local-[a-f0-9]{64}$/;

/**
 * Turns ipfs://cid, a bare CID, or an https URL into something the browser can load.
 * "local-<hash>" ids come from the development stand-in served at /api/ipfs.
 */
export const ipfsUrl = (uri: string): string => {
  const raw = uri.startsWith("ipfs://") ? uri.slice("ipfs://".length) : uri;
  if (LOCAL_CID.test(raw)) return `/api/v1/storage/${raw}`;
  if (/^https?:\/\//.test(raw)) return raw;
 return `/api/v1/storage/${encodeURIComponent(raw)}`;
};

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

/**
 * Metadata JSON pinned at the track's metadataCID. Every field is optional:
 * { "cover": "ipfs://…", "preview": "ipfs://…", "description": "…",
 *   "genre": "…", "duration": 214, "mime": "audio/mpeg" }
 */
export async function fetchTrackMeta(cid: string, signal?: AbortSignal): Promise<TrackMeta> {
  if (!cid || cid.startsWith("demo")) return {};
  try {
    const res = await fetch(ipfsUrl(cid), { signal });
    if (!res.ok) return {};
    const json = await res.json();
    return {
      cover: str(json.cover),
      preview: str(json.preview),
      description: str(json.description),
      genre: str(json.genre),
      mime: str(json.mime),
      duration: typeof json.duration === "number" ? json.duration : undefined,
    };
  } catch {
    return {};
  }
}
