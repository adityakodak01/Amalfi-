// Cortona AI: every AI feature in the app (meal photos, label and menu scans,
// meal ideas, the in-workout weight coach and the weekly review) calls this.
// The app sends a prompt and up to 2 images; this returns parsed JSON.
import { createClientFromRequest } from "npm:@base44/sdk";

// Model preset for InvokeLLM. Override with the APOLLO_MODEL secret if needed.
const MODEL = Deno.env.get("APOLLO_MODEL") || "claude_opus_5_5";
const MAX_PROMPT = 24000;
const MAX_IMAGES = 2;
const MAX_IMAGE_B64 = 6_000_000; // about 4.5 MB per image after base64

function ok(body: unknown) {
  return Response.json(body);
}
function fail(code: string, error: string) {
  // App-level errors return 200 so the app can read the code and show a friendly message.
  return Response.json({ error, code });
}

function parseJSON(text: string): unknown {
  const t = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try { return JSON.parse(t); } catch { /* fall through */ }
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a > -1 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { /* ignore */ } }
  return null;
}

function decodeImage(dataUrl: string): File | null {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || m[2].length > MAX_IMAGE_B64) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const ext = m[1] === "image/png" ? "png" : m[1] === "image/webp" ? "webp" : "jpg";
  return new File([bytes], `meal.${ext}`, { type: m[1] });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => null);
    const prompt = body && typeof body.prompt === "string" ? body.prompt : "";
    if (!prompt.trim() || prompt.length > MAX_PROMPT) return fail("bad_request", "Missing or oversized prompt.");

    const core = base44.asServiceRole.integrations.Core;
    const images = Array.isArray(body.images) ? body.images.slice(0, MAX_IMAGES) : [];
    const file_urls: string[] = [];
    for (const img of images) {
      const file = decodeImage(String(img));
      if (!file) return fail("bad_image", "Photo could not be read. Try a smaller photo.");
      // Personal photos: private storage with a 10-minute link only. Never fall back to a public URL.
      try {
        const up = await core.UploadPrivateFile({ file });
        const signed = await core.CreateFileSignedUrl({ file_uri: up.file_uri, expires_in: 600 });
        if (!signed?.signed_url) throw new Error("no signed url");
        file_urls.push(signed.signed_url);
      } catch {
        return fail("photo_storage", "Photo analysis isn't available right now. Try again later.");
      }
    }

    const out = await core.InvokeLLM({
      prompt: prompt + "\n\nRespond with valid JSON only. No markdown.",
      ...(file_urls.length ? { file_urls } : {}),
      model: MODEL,
    });

    const result = typeof out === "string" ? parseJSON(out) : out;
    if (result === null || typeof result !== "object") return fail("bad_response", "The AI response could not be read.");
    return ok({ result });
  } catch (e) {
    const msg = String((e as Error)?.message || e);
    if (/rate|429|quota|credit/i.test(msg)) return fail("rate_limited", "Too many requests.");
    console.error("apolloAI failed:", msg);
    return fail("failed", "AI request failed.");
  }
});
