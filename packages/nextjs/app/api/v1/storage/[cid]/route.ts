import { readLocal } from "~~/features/blockcgain/infrastructure/storage/localIpfs";

export const runtime = "nodejs";

const KUBO_GATEWAY = (
  process.env.KUBO_GATEWAY_URL ?? "http://127.0.0.1:8080"
).replace(/\/$/, "");

const LOCAL_CID = /^local-[a-f0-9]{64}$/;
const CID_V0 = /^Qm[1-9A-HJ-NP-Za-km-z]{44}$/;
const CID_V1 = /^b[a-z2-7]{20,}$/;

export async function GET(
  req: Request,
  ctx: { params: Promise<{ cid: string }> },
) {
  const { cid } = await ctx.params;

  // Keep the existing local development storage behavior.
  if (LOCAL_CID.test(cid)) {
    const file = await readLocal(cid);
    if (!file) return new Response("Not found", { status: 404 });

    const { bytes, contentType } = file;
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=31536000, immutable",
    };

    const range = /^bytes=(\d*)-(\d*)$/.exec(
      req.headers.get("range") ?? "",
    );

    if (range && (range[1] || range[2])) {
      let start = range[1] ? Number(range[1]) : bytes.length - Number(range[2]);
      let end =
        range[1] && range[2] ? Number(range[2]) : bytes.length - 1;

      start = Math.max(0, start);
      end = Math.min(bytes.length - 1, end);

      if (start > end) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${bytes.length}` },
        });
      }

      const slice = new Uint8Array(bytes.subarray(start, end + 1));

      return new Response(slice, {
        status: 206,
        headers: {
          ...headers,
          "Content-Range": `bytes ${start}-${end}/${bytes.length}`,
          "Content-Length": String(slice.length),
        },
      });
    }

    return new Response(new Uint8Array(bytes), {
      headers: {
        ...headers,
        "Content-Length": String(bytes.length),
      },
    });
  }

  // Only accept valid-looking IPFS CIDs.
  if (!CID_V0.test(cid) && !CID_V1.test(cid)) {
    return new Response("Invalid IPFS CID", { status: 400 });
  }

  // Fetch from the local Kubo gateway, preserving audio range requests.
  const upstreamHeaders = new Headers();
  const range = req.headers.get("range");
  const ifRange = req.headers.get("if-range");

  if (range) upstreamHeaders.set("Range", range);
  if (ifRange) upstreamHeaders.set("If-Range", ifRange);

  let upstream: Response;

  try {
    upstream = await fetch(
      `${KUBO_GATEWAY}/ipfs/${encodeURIComponent(cid)}`,
      {
        headers: upstreamHeaders,
        cache: "no-store",
      },
    );
  } catch {
    return new Response("Could not connect to the local IPFS gateway", {
      status: 502,
    });
  }

  if (![200, 206, 416].includes(upstream.status)) {
    return new Response("IPFS content could not be retrieved", {
      status: upstream.status === 404 ? 404 : 502,
    });
  }

  const headers = new Headers();

  for (const name of [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "etag",
    "last-modified",
  ]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  if (!headers.has("content-type")) {
    headers.set("Content-Type", "application/octet-stream");
  }

  headers.set("Cache-Control", "public, max-age=31536000, immutable");

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}
