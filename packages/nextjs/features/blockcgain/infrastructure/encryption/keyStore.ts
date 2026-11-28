import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";

/**
 * Decryption keys, sealed with AES-256-GCM under KEY_MASTER_SECRET and kept in
 * a JSON file (.data/keys.json). Good for local dev and a single server.
 * On Vercel or any host with an ephemeral disk, replace putKey/getKey with a
 * database (Postgres, Upstash, DynamoDB). Nothing else needs to change.
 */
const FILE = path.join(process.cwd(), ".data", "keys.json");

type Entry = { owner: string; sealed: string };

let warned = false;

function masterKey(): Buffer {
  const hex = process.env.KEY_MASTER_SECRET;
  if (hex) {
    if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error("KEY_MASTER_SECRET must be 64 hex characters.");
    return Buffer.from(hex, "hex");
  }
  if (process.env.NODE_ENV === "production") throw new Error("KEY_MASTER_SECRET is not set.");
  if (!warned) {
    warned = true;
    console.warn("[blockcgain] KEY_MASTER_SECRET not set, using an insecure development secret.");
  }
  return crypto.createHash("sha256").update("murmur-dev-only-secret").digest();
}

function seal(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", masterKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ct].map(b => b.toString("base64")).join(".");
}

function open(sealed: string): string {
  const [iv, tag, ct] = sealed.split(".").map(p => Buffer.from(p, "base64"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", masterKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

async function readAll(): Promise<Record<string, Entry>> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    return {};
  }
}

// Serialise writes inside this process so two publishes cannot clobber each other.
let queue: Promise<unknown> = Promise.resolve();

export function putKey(audioCID: string, owner: string, keyBase64: string): Promise<void> {
  const job = queue.then(async () => {
    const all = await readAll();
    all[audioCID] = { owner: owner.toLowerCase(), sealed: seal(keyBase64) };
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    const tmp = `${FILE}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(all), "utf8");
    await fs.rename(tmp, FILE);
  });
  queue = job.catch(() => undefined);
  return job;
}

export async function getKey(audioCID: string): Promise<{ owner: string; key: string } | null> {
  const entry = (await readAll())[audioCID];
  if (!entry) return null;
  return { owner: entry.owner, key: open(entry.sealed) };
}
