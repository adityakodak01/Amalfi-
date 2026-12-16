// Private cloud backup for each tester's local data. The app's 128-bit backup
// code is the only key: save, load or delete one backup by code.
import { createClientFromRequest } from "npm:@base44/sdk";

const TID = /^[a-f0-9]{32}$/;
const MAX = 1_900_000; // characters of JSON

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("apollo:" + s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => null);
    const action = String(body?.action || "");
    const tid = String(body?.tid || "");
    if (!TID.test(tid)) return Response.json({ error: "Bad code", code: "bad_request" });
    // Store a hash of the code, never the code itself.
    const key = await sha(tid);
    const db = base44.asServiceRole.entities.CloudBackup;
    const found = await db.filter({ key });
    const row = found && found[0];

    if (action === "save") {
      const data = String(body?.data || "");
      if (!data || data.length > MAX) return Response.json({ error: "Backup too large", code: "too_large" });
      try { const o = JSON.parse(data); if (!o || !o.P || !o.S) throw 0; } catch { return Response.json({ error: "Bad data", code: "bad_request" }); }
      const rec = { key, data, bytes: data.length, saved_at: new Date().toISOString() };
      if (row) await db.update(row.id, rec); else await db.create(rec);
      return Response.json({ ok: true });
    }
    if (action === "load") {
      if (!row) return Response.json({ error: "Not found", code: "not_found" });
      return Response.json({ data: row.data, saved_at: row.saved_at });
    }
    if (action === "delete") {
      if (row) await db.delete(row.id);
      return Response.json({ ok: true });
    }
    return Response.json({ error: "Unknown action", code: "bad_request" });
  } catch (e) {
    console.error("cloudBackup failed:", String((e as Error)?.message || e));
    return Response.json({ error: "Backup service error", code: "failed" });
  }
});
