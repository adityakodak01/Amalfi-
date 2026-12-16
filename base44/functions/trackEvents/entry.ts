// Anonymous usage events from beta testers (app opens, onboarding, workouts,
// runs, meals, AI use, errors). Read them in the dashboard under Data > TesterEvent.
import { createClientFromRequest } from "npm:@base44/sdk";

const ALLOWED = new Set([
  "app_open", "onboarding_done", "tab", "workout_done", "run_saved", "meal_logged",
  "weigh_in", "ai", "feedback_sent", "install", "cloud_restore", "error",
]);
const TID = /^[a-f0-9]{32}$/;

function cleanProps(p: unknown) {
  const out: Record<string, string | number | boolean> = {};
  if (!p || typeof p !== "object") return out;
  for (const [k, v] of Object.entries(p as Record<string, unknown>).slice(0, 20)) {
    const key = k.slice(0, 40);
    if (typeof v === "number" && isFinite(v)) out[key] = v;
    else if (typeof v === "boolean") out[key] = v;
    else if (v != null) out[key] = String(v).slice(0, 200);
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => null);
    const tid = String(body?.tid || "");
    if (!TID.test(tid)) return Response.json({ error: "Bad tester id", code: "bad_request" });
    const events = (Array.isArray(body?.events) ? body.events : []).slice(0, 50)
      .filter((e: any) => e && ALLOWED.has(e.e))
      .map((e: any) => ({
        tester: tid.slice(0, 8),
        event: e.e,
        screen: String(e.s || "").slice(0, 20),
        props: cleanProps(e.p),
        at: new Date(Number(e.t) || Date.now()).toISOString(),
        user_agent: String(req.headers.get("user-agent") || "").slice(0, 200),
      }));
    if (events.length) await base44.asServiceRole.entities.TesterEvent.bulkCreate(events);
    return Response.json({ ok: true, n: events.length });
  } catch (e) {
    console.error("trackEvents failed:", String((e as Error)?.message || e));
    return Response.json({ error: "Could not save events", code: "failed" });
  }
});
