import { verifySigned } from "~~/features/blockcgain/infrastructure/auth/auth";
import { isRegisteredArtist } from "~~/features/blockcgain/infrastructure/blockchain/chain";
import { HttpError, handle } from "~~/lib/http";
import { getKey, putKey } from "~~/features/blockcgain/infrastructure/encryption/keyStore";
import { sessionMessage } from "~~/features/blockcgain/services/messages";

export const runtime = "nodejs";

/** An artist stores the AES key for an encrypted upload, before publishing the track. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => null)) as {
      audioCID?: unknown;
      key?: unknown;
      address?: unknown;
      timestamp?: unknown;
      signature?: unknown;
    } | null;
    if (!body) throw new HttpError(400, "Invalid request body.");

    const { audioCID, key } = body;
    if (typeof audioCID !== "string" || audioCID.length < 8 || audioCID.length > 200) {
      throw new HttpError(400, "Invalid audio CID.");
    }
    if (typeof key !== "string" || Buffer.from(key, "base64").length !== 32) {
      throw new HttpError(400, "Key must be 32 bytes, base64 encoded.");
    }

    const address = await verifySigned(body.address, sessionMessage(Number(body.timestamp)), body.signature, body.timestamp);
    if (!(await isRegisteredArtist(address))) throw new HttpError(403, "Only registered artists can store keys.");

  const existing = await getKey(audioCID);

if (existing) {
  throw new HttpError(
    409,
    "A key is already registered for this audio. Key replacement is not allowed.",
  );
}

await putKey(audioCID, address, key); 
    await putKey(audioCID, address, key);
    return { ok: true };
  });
}
