import { isAddress } from "viem";
import { publicClient } from "../blockchain/chain";
import { HttpError } from "../../../../lib/http";
import { MESSAGE_TTL_MS } from "~~/features/blockcgain/services/messages";

/** Checks the timestamp is fresh and that `signature` really is `address` signing `message`. */
export async function verifySigned(address: unknown, message: string, signature: unknown, timestamp: unknown) {
  if (typeof address !== "string" || !isAddress(address)) throw new HttpError(400, "Invalid wallet address.");
  if (typeof signature !== "string" || !/^0x[0-9a-fA-F]+$/.test(signature)) {
    throw new HttpError(400, "Invalid signature.");
  }
  if (typeof timestamp !== "number" || Math.abs(Date.now() - timestamp) > MESSAGE_TTL_MS) {
    throw new HttpError(401, "Signature expired. Try again.");
  }
  let ok = false;
  try {
    ok = await publicClient.verifyMessage({ address, message, signature: signature as `0x${string}` });
  } catch {
    ok = false;
  }
  if (!ok) throw new HttpError(401, "Signature does not match this wallet.");
  return address as `0x${string}`;
}
