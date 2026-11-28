
import { isAddress } from "viem";
import { createNonce } from "~~/features/blockcgain/infrastructure/auth/nonceStore";
import { HttpError, handle } from "~~/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => null);

    if (!body || typeof body.address !== "string" || !isAddress(body.address)) {
      throw new HttpError(400, "Invalid wallet address.");
    }

    if (body.action !== "unlock") {
      throw new HttpError(400, "Invalid authentication action.");
    }

    const nonce = createNonce(body.address, "unlock");

    return {
      nonce,
      expiresIn: 300,
    };
  });
}

