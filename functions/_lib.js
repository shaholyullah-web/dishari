// Shared helpers for Dishari's admin API (Google sign-in + Cloudflare KV storage).
export const OWNER = "shaholyullah@gmail.com";
export const CLIENT_ID = "958756998410-pn5k2q1pae4e23e9k5ubiqasgebcio6n.apps.googleusercontent.com";
export const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
export async function getList(env, key) { try { return JSON.parse((await env.NEWS.get(key)) || "[]"); } catch (e) { return []; } }
export async function putList(env, key, v) { await env.NEWS.put(key, JSON.stringify(v)); }
export async function auth(request, env) {
  if (!env.NEWS) return { err: json({ error: "storage-not-bound" }, 500) };
  const h = request.headers.get("authorization") || "";
  const tok = h.replace(/^Bearer\s+/i, "");
  if (!tok) return { err: json({ error: "login-required" }, 401) };
  const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(tok));
  if (!r.ok) return { err: json({ error: "bad-token" }, 401) };
  const t = await r.json();
  if (t.aud !== CLIENT_ID || String(t.email_verified) !== "true") return { err: json({ error: "bad-token" }, 401) };
  const email = String(t.email || "").toLowerCase();
  const admins = await getList(env, "admins");
  const owner = email === OWNER;
  const isAdmin = owner || admins.includes(email);
  return { email, name: t.name || "", owner, admins, isAdmin };
}
