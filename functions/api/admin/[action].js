import { json, auth, getList, putList, OWNER } from "../../_lib.js";
const CATS = ["national","politics","country","world","islam","economy","sports","tech","edu","health","podcast","interview"];
const clean = (s, n) => String(s ?? "").replace(/\u0000/g, "").trim().slice(0, n);
function b64ToBytes(d) { const b = atob(d); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function saveImg(env, dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl || "");
  if (!m) return null;
  const bytes = b64ToBytes(m[2]);
  if (bytes.length > 5 * 1024 * 1024) throw new Error("image-too-large");
  const key = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  await env.NEWS.put("img:" + key, bytes, { metadata: { type: m[1] } });
  return "api/img/" + key;
}
export async function onRequest({ request, env, params }) {
  const a = await auth(request, env);
  if (a.err) return a.err;
  const act = params.action;
  if (!a.isAdmin) {
    const reqs = await getList(env, "requests");
    const mine = reqs.find(x => x.email === a.email);
    if (act === "me") return json({ email: a.email, isAdmin: false, requested: !!mine });
    if (act === "request" && request.method === "POST") {
      if (!mine) { reqs.push({ email: a.email, name: clean(a.name, 80), at: new Date().toISOString() }); await putList(env, "requests", reqs.slice(-200)); }
      return json({ ok: true, requested: true });
    }
    return json({ error: "no-access" }, 403);
  }
  if (act === "me") return json({ email: a.email, isAdmin: true, owner: a.owner, admins: a.owner ? a.admins : undefined, requests: a.owner ? await getList(env, "requests") : undefined, articles: await getList(env, "articles") });
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const body = await request.json().catch(() => ({}));
  if (act === "publish") {
    const t = clean(body.title, 300), b = clean(body.body, 30000);
    if (!t || !b) return json({ error: "missing" }, 400);
    const list = await getList(env, "articles");
    let art = body.id ? list.find(x => x.id === body.id) : null;
    if (art && !a.owner && art.owner !== a.email) return json({ error: "not-yours" }, 403);
    const imgs = [];
    try { for (const d of (body.images || []).slice(0, 8)) { const u = await saveImg(env, d); if (u) imgs.push(u); } } catch (e) { return json({ error: e.message }, 400); }
    const now = new Date();
    const fields = {
      cat: CATS.includes(body.cat) ? body.cat : "national",
      date: /^\d{4}-\d{2}-\d{2}$/.test(body.date || "") ? body.date : now.toISOString().slice(0, 10),
      by: clean(body.by, 80), district: clean(body.district, 40), country: clean(body.country, 40),
      bn: { t, s: clean(body.caption, 400), b: b.split(/\n\s*\n|\n/).map(x => x.trim()).filter(Boolean) },
    };
    const yt = clean(body.yt, 200).match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/); if (yt) fields.yt = yt[1]; else if (/^[\w-]{11}$/.test(clean(body.yt, 20))) fields.yt = clean(body.yt, 20);
    const fb = clean(body.fb, 400); if (/^https:\/\/(www\.|m\.)?facebook\.com\//.test(fb)) fields.fb = fb;
    const sn = clean(body.srcName, 120), su = clean(body.srcUrl, 400); if (sn) fields.src = [sn, /^https?:\/\//.test(su) ? su : ""];
    if (art) {
      Object.assign(art, fields);
      for (const k of ["yt", "fb", "src", "district", "country"]) if (!fields[k]) delete art[k];
      if (imgs.length) { art.img = imgs[0]; art.gallery = imgs.slice(1); }
      art.edited = now.toISOString();
    } else {
      if (!imgs.length) return json({ error: "photo-required" }, 400);
      art = { id: "d" + now.getTime().toString(36), ts: now.getTime(), owner: a.email, ...fields, img: imgs[0], gallery: imgs.slice(1) };
      list.unshift(art);
    }
    await putList(env, "articles", list);
    return json({ ok: true, id: art.id });
  }
  if (act === "delete") {
    const list = await getList(env, "articles");
    const i = list.findIndex(x => x.id === body.id);
    if (i < 0) return json({ error: "not-found" }, 404);
    if (!a.owner && list[i].owner !== a.email) return json({ error: "not-yours" }, 403);
    const [gone] = list.splice(i, 1);
    await putList(env, "articles", list);
    for (const u of [gone.img, ...(gone.gallery || [])]) if (u && u.startsWith("api/img/")) await env.NEWS.delete("img:" + u.slice(8));
    return json({ ok: true });
  }
  if (act === "admins") {
    if (!a.owner) return json({ error: "owner-only" }, 403);
    const email = clean(body.email, 120).toLowerCase();
    let list = a.admins;
    let reqs = await getList(env, "requests");
    if (body.op === "add" || body.op === "accept") { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "bad-email" }, 400); if (email !== OWNER && !list.includes(email)) list.push(email); reqs = reqs.filter(x => x.email !== email); }
    else if (body.op === "reject") reqs = reqs.filter(x => x.email !== email);
    else if (body.op === "remove") list = list.filter(x => x !== email);
    await putList(env, "admins", list); await putList(env, "requests", reqs);
    return json({ ok: true, admins: list, requests: reqs });
  }
  return json({ error: "unknown" }, 404);
}
