import type { NextRequest } from "next/server";
import { attachFile } from "@/app/lib/creem";
import { appOrigin, founderSecrets } from "@/app/lib/founder";
import { getLanding, getSecrets, saveSecrets } from "@/app/lib/landing-store";

const MAX_BYTES = 20 * 1024 * 1024;

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Uploads what buyers of one product receive. A new file replaces the old one. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (req.headers.get("origin") !== appOrigin(req)) return fail("Forbidden", 403);
  const secrets = await founderSecrets(id);
  const landing = secrets && (await getLanding(id));
  if (!secrets || !landing) return fail("Not found", 404);
  if (landing.commerce?.product_type !== "download") return fail("This product has no files to deliver", 400);
  const length = Number(req.headers.get("content-length"));
  if (!length || length > MAX_BYTES + 100_000) return fail("The file must be 20 MB or smaller", 413);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const productId = form?.get("product_id");
  const tier = landing.creem.tiers.find((t) => t.product_id === productId);
  if (!tier || !(file instanceof File) || file.size === 0) return fail("Choose a file", 400);
  if (file.size > MAX_BYTES) return fail("The file must be 20 MB or smaller", 413);

  try {
    await attachFile(secrets.apiKey, tier, file);
  } catch (err) {
    console.error("File upload failed:", err);
    return fail("Creem couldn't store the file. Try again.", 502);
  }
  // Read again: something else may have been saved during the upload.
  const latest = (await getSecrets(id)) ?? secrets;
  await saveSecrets(id, { ...latest, files: { ...latest.files, [tier.product_id]: file.name } });
  return Response.json({ name: file.name });
}
