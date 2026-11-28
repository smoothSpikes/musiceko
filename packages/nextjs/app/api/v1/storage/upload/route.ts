
import { verifySigned } from "~~/features/blockcgain/infrastructure/auth/auth";
import { isRegisteredArtist } from "~~/features/blockcgain/infrastructure/blockchain/chain";
import { addToKubo } from "~~/features/blockcgain/infrastructure/storage/kubo";
import { sessionMessage } from "~~/features/blockcgain/services/messages";
import { HttpError, handle } from "~~/lib/http";

export const runtime = "nodejs";

const MAX_BYTES = 100 * 1024 * 1024;

export async function POST(req: Request) {
  return handle(async () => {
    // 1. Authenticate the artist.
    const timestamp = Number(
      req.headers.get("x-blockcgain-timestamp"),
    );

    const address = await verifySigned(
      req.headers.get("x-blockcgain-address"),
      sessionMessage(timestamp),
      req.headers.get("x-blockcgain-signature"),
      timestamp,
    );

    // 2. Check artist registration.
    if (!(await isRegisteredArtist(address))) {
      throw new HttpError(
        403,
        "Register as an artist before uploading.",
      );
    }

    // 3. Validate the uploaded file.
    const form = await req.formData();
    const file = form.get("file");

    if (!(file instanceof Blob)) {
      throw new HttpError(400, "No file in the request.");
    }

    if (file.size === 0) {
      throw new HttpError(400, "The file is empty.");
    }

    if (file.size > MAX_BYTES) {
      throw new HttpError(413, "File is larger than 100 MB.");
    }

    // 4. Upload directly to Kubo.
    const name = file instanceof File ? file.name : "upload";
    const cid = await addToKubo(file, name);

    return { cid };
  });
}

