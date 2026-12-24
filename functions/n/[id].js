// Share page for one news item: gives Facebook/Messenger/WhatsApp a proper preview, then opens the article.
function hsh(t){let h=5381;for(const ch of String(t||""))h=((h<<5)+h+ch.codePointAt(0))|0;return (h>>>0).toString(36)}
const sid = x => x.id || ("n" + String(x.date || "").replace(/-/g, "") + "-" + hsh(x.bn && x.bn.t));
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export async function onRequest({ params, request, env }) {
  const url = new URL(request.url);
  const id = String(params.id || "").replace(/\.html$/, "");
  let a = null;
  try {
    const r = await env.ASSETS.fetch(new URL("/content/news.json", url.origin));
    const d = await r.json();
    a = (d.articles || []).find(x => sid(x) === id);
    if (!a && env.NEWS) { const k = JSON.parse((await env.NEWS.get("articles")) || "[]"); a = k.find(x => x.id === id); }
  } catch (e) {}
  const target = `/#/a/${encodeURIComponent(id)}`;
  if (!a) return Response.redirect(new URL(target, url.origin).toString(), 302);
  const t = (a.bn && a.bn.t) || "দিশারি";
  const s = (a.bn && a.bn.s) || "যেখানে অনুপ্রেরণা মেলে";
  const im = a.img ? (/\//.test(a.img) ? a.img.replace(/^\//, "") : `assets/img/${a.img}`) : "assets/img/og.jpg";
  const img = new URL("/" + im, url.origin).toString();
  const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)} | দিশারি</title><meta name="description" content="${esc(s)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="দিশারি | Dishari">
<meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(s)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1280"><meta property="og:image:height" content="720">
<meta property="og:url" content="${esc(url.origin + "/n/" + id)}"><meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${esc(url.origin + target)}"><meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body><script>location.replace(${JSON.stringify(target)})</script><p><a href="${esc(target)}">${esc(t)}</a></p></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}
