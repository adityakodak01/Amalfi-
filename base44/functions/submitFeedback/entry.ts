// Stores a beta tester's feedback report in the BetaFeedback entity.
// Read reports in the Base44 dashboard under Data > BetaFeedback.
import { createClientFromRequest } from "npm:@base44/sdk";

const TYPES = new Set(["Bug", "Confusing", "Idea"]);
const clip = (v: unknown, n: number) => String(v ?? "").slice(0, n);

Deno.serve(async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => null);
    const message = clip(body?.message, 4000).trim();
    if (!message) return Response.json({ error: "Empty message", code: "bad_request" });

    let tester = "";
    try { const me = await base44.auth.me(); tester = clip(me?.email, 200); } catch { /* anonymous tester */ }

    await base44.asServiceRole.entities.BetaFeedback.create({
      type: TYPES.has(body?.type) ? body.type : "Bug",
      message,
      screen: clip(body?.screen, 40),
      report: clip(body?.report, 8000),
      tester,
      tester_id: /^[a-f0-9]{32}$/.test(String(body?.tid)) ? String(body.tid).slice(0, 8) : "",
      user_agent: clip(req.headers.get("user-agent"), 300),
      status: "new",
    });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("submitFeedback failed:", String((e as Error)?.message || e));
    return Response.json({ error: "Could not save feedback", code: "failed" });
  }
});
