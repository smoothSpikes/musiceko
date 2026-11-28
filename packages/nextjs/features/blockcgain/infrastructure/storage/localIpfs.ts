import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";

/**
 * Local stand-in for IPFS, used when PINATA_JWT is not set. Files live in
 * .data/ipfs and get ids like "local-<sha256>". Content-addressed, so the same
 * bytes always give the same id, just like a real CID.
 */
const DIR = path.join(process.cwd(), ".data", "ipfs");
export const LOCAL_CID = /^local-[a-f0-9]{64}$/;

export async function saveLocal(bytes: Buffer, contentType: string): Promise<string> {
  const cid = `local-${crypto.createHash("sha256").update(bytes).digest("hex")}`;
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, cid), bytes);
  await fs.writeFile(path.join(DIR, `${cid}.type`), contentType || "application/octet-stream", "utf8");
  return cid;
}

export async function readLocal(cid: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!LOCAL_CID.test(cid)) return null; // also blocks path traversal
  try {
    const bytes = await fs.readFile(path.join(DIR, cid));
    const contentType = await fs.readFile(path.join(DIR, `${cid}.type`), "utf8").catch(() => "application/octet-stream");
    return { bytes, contentType };
  } catch {
    return null;
  }
}
