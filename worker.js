// Lern-Zentrale – Cloudflare Worker
// /api/state  → Lernstand & eigene Einheiten (KV „LZ“), damit Handy und Pi gleich sind
// /api/ocr    → Vokabeln aus einem Foto auslesen (Workers AI, kein API-Schlüssel nötig)
// alles andere → statische Dateien aus ./public

const J = (o, s = 200) => new Response(JSON.stringify(o), {
  status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

// Zwei Stände zusammenführen: pro Eintrag gewinnt der neuere Zeitstempel (ts)
function merge(a, b) {
  a = a || {}; b = b || {};
  const out = { v: 1 };
  for (const k of ["custom", "prog"]) {
    out[k] = Object.assign({}, a[k] || {});
    for (const [id, e] of Object.entries(b[k] || {})) {
      const o = out[k][id];
      if (!o || (e.ts || 0) >= (o.ts || 0)) out[k][id] = e;
    }
  }
  out.cfg = ((b.cfg && b.cfg.ts) || 0) >= ((a.cfg && a.cfg.ts) || 0) ? (b.cfg || a.cfg || null) : a.cfg;
  return out;
}

const okCode = c => /^[A-Za-z0-9_-]{4,64}$/.test(c || "");

async function state(req, env, url) {
  if (!env.LZ) return J({ error: "kv-missing" }, 503);
  const code = url.searchParams.get("code");
  if (!okCode(code)) return J({ error: "code" }, 400);
  const key = "state:" + code;
  const cur = (await env.LZ.get(key, "json")) || { v: 1, custom: {}, prog: {}, cfg: null };
  if (req.method === "GET") return J(cur);
  if (req.method === "PUT" || req.method === "POST") {
    const body = await req.text();
    if (body.length > 4_000_000) return J({ error: "too-big" }, 413);
    let inc; try { inc = JSON.parse(body); } catch { return J({ error: "json" }, 400); }
    const m = merge(cur, inc);
    await env.LZ.put(key, JSON.stringify(m));
    return J(m);
  }
  return J({ error: "method" }, 405);
}

const LANG = { en: "Englisch", nl: "Niederländisch" };

function promptFor(lang) {
  const L = LANG[lang] || "Fremdsprache";
  return `Das Bild zeigt eine Vokabelliste (${L} – Deutsch) aus einem Schulheft oder Schulbuch, evtl. handschriftlich.
Lies ALLE Vokabelpaare genau so aus, wie sie dastehen. Behalte Artikel (de/het, der/die/das), "(to)" und Klammern.
Antworte NUR mit JSON, ohne Erklärung, in genau dieser Form:
{"words":[{"f":"<Wort auf ${L}>","d":"<deutsche Bedeutung>"}]}`;
}

function parseWords(txt) {
  if (txt && typeof txt === "object") txt = JSON.stringify(txt);
  txt = String(txt || "");
  const i = txt.indexOf("{"), j = txt.lastIndexOf("}");
  let words = [];
  if (i >= 0 && j > i) {
    try { words = (JSON.parse(txt.slice(i, j + 1)).words) || []; } catch { }
  }
  if (!words.length) { // Notfall: Zeilen „wort – Bedeutung“
    words = txt.split(/\n/).map(l => l.split(/\s[–—=-]\s|\t/)).filter(p => p.length >= 2)
      .map(p => ({ f: p[0].replace(/^[\s*\d.)-]+/, ""), d: p.slice(1).join(" – ") }));
  }
  return words.map(w => ({ f: String(w.f || "").trim(), d: String(w.d || "").trim() })).filter(w => w.f && w.d).slice(0, 120);
}

const outText = r => (r && (r.response ?? r.result?.response ?? r.choices?.[0]?.message?.content)) || "";

async function ocr(req, env) {
  if (req.method !== "POST") return J({ error: "method" }, 405);
  if (!env.AI) return J({ error: "ai-missing" }, 503);
  const { image, lang } = await req.json().catch(() => ({}));
  if (!image || !/^data:image\//.test(image) || image.length > 8_000_000) return J({ error: "image" }, 400);
  const prompt = promptFor(lang);
  const tries = [
    () => env.AI.run("@cf/meta/llama-4-scout-17b-16e-instruct", {
      messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: image } }] }],
      max_tokens: 3000, temperature: 0.1
    }),
    () => env.AI.run("@cf/google/gemma-4-26b-a4b-it", {
      messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: image } }] }],
      max_tokens: 3000, temperature: 0.1
    }),
    async () => {
      await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt: "agree" }).catch(() => { });
      return env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt, image: image.split(",")[1], max_tokens: 2048 });
    }
  ];
  const errs = [];
  for (const t of tries) {
    try {
      const words = parseWords(outText(await t()));
      if (words.length) return J({ words });
      errs.push("leer");
    } catch (e) { errs.push(String(e && e.message || e).slice(0, 160)); }
  }
  return J({ error: "ocr-failed", details: errs }, 502);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === "/api/state") return await state(req, env, url);
      if (url.pathname === "/api/ocr") return await ocr(req, env);
      if (url.pathname === "/api/ping") return J({ ok: true, kv: !!env.LZ, ai: !!env.AI });
    } catch (e) {
      return J({ error: "server", details: String(e && e.message || e) }, 500);
    }
    return env.ASSETS.fetch(req);
  }
};
