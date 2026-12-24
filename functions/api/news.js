import { json, getList } from "../_lib.js";
export async function onRequestGet({ env }) {
  if (!env.NEWS) return json({ articles: [] });
  const a = await getList(env, "articles");
  return new Response(JSON.stringify({ articles: a }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=30" } });
}
