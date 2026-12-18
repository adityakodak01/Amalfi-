// Looks up a packaged food by barcode in Open Food Facts (free, open data).
// Returns per-serving values when the product lists them, otherwise per 100 g.
// No user data is stored.

const clean = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

Deno.serve(async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  try {
    const body = await req.json().catch(() => null);
    const code = clean(body?.code);
    if (code.length < 8 || code.length > 14) return Response.json({ error: "Bad barcode", code: "bad_request" });

    const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,serving_size,nutriments`;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(url, { signal: ctl.signal, headers: { "User-Agent": "Cortona/0.9 (beta; contact via app feedback)" } });
    clearTimeout(timer);
    if (!res.ok) return Response.json({ found: false });

    const j = await res.json();
    const p = j?.product;
    if (!p || j.status === 0) return Response.json({ found: false });
    const n = p.nutriments || {};
    const perServing = !!(n["energy-kcal_serving"] || n.proteins_serving);
    const g = (k: string) => num(n[k + (perServing ? "_serving" : "_100g")]);
    const kcal = g("energy-kcal") || Math.round(g("energy") / 4.184);
    const item = {
      found: true,
      name: (String(p.product_name || "Packaged food") + (p.brands ? " · " + String(p.brands).split(",")[0] : "")).slice(0, 60),
      serving: perServing ? String(p.serving_size || "1 serving").slice(0, 40) : "100 g",
      k: Math.round(kcal),
      p: Math.round(g("proteins")),
      c: Math.round(g("carbohydrates")),
      f: Math.round(g("fat")),
    };
    if (!(item.k > 0 || item.p + item.c + item.f > 0)) return Response.json({ found: false });
    return Response.json(item);
  } catch (_e) {
    return Response.json({ found: false, error: "lookup_failed" });
  }
});
