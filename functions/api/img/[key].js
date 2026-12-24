export async function onRequestGet({ params, env }) {
  if (!env.NEWS) return new Response("not found", { status: 404 });
  const { value, metadata } = await env.NEWS.getWithMetadata("img:" + params.key, "arrayBuffer");
  if (!value) return new Response("not found", { status: 404 });
  return new Response(value, { headers: { "content-type": (metadata && metadata.type) || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
}
