
import { HttpError } from "~~/lib/http";

const KUBO_API_URL = (
  process.env.KUBO_API_URL ?? "http://127.0.0.1:5001"
).replace(/\/$/, "");

export async function addToKubo(
  file: Blob,
  name: string,
): Promise<string> {
  const form = new FormData();

  form.append("file", file, name);

  let response: Response;

  try {
    response = await fetch(
      `${KUBO_API_URL}/api/v0/add?pin=true&cid-version=1`,
      {
        method: "POST",
        body: form,
      },
    );
  } catch {
    throw new HttpError(
      502,
      "Could not connect to the Kubo IPFS node.",
    );
  }

  if (!response.ok) {
    throw new HttpError(
      502,
      `Kubo upload failed (${response.status}).`,
    );
  }

  const responseText = await response.text();

  try {
    // Kubo returns newline-delimited JSON.
    const lines = responseText.trim().split("\n");
    const result = JSON.parse(lines[lines.length - 1]) as {
      Hash?: string;
    };

    if (!result.Hash) {
      throw new Error("Missing CID");
    }

    return result.Hash;
  } catch {
    throw new HttpError(
      502,
      "Kubo returned an invalid upload response.",
    );
  }
}

