// Datos para el panel privado. Requiere la variable ADMIN_PASSWORD en Cloudflare.
const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD) return json({ error: "no_password_configured" }, 503);
  if (!env.CHATS) return json({ error: "no_storage" }, 503);
  let b = {};
  try { b = await request.json(); } catch {}
  if (!safeEqual(String(b.password || ""), env.ADMIN_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "wrong_password" }, 401);
  }
  if (b.chatId) {
    const rec = await env.CHATS.get("chat:" + String(b.chatId).replace(/[^a-zA-Z0-9]/g, ""), "json");
    return json({ chat: rec });
  }
  const chats = [], callbacks = [];
  for (const [prefix, out] of [["chat:", chats], ["callback:", callbacks]]) {
    let cursor;
    do {
      const r = await env.CHATS.list({ prefix, cursor, limit: 1000 });
      for (const k of r.keys) out.push({ id: k.name.slice(prefix.length), ...(k.metadata || {}) });
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor && out.length < 3000);
  }
  chats.sort((a, b) => String(b.updated || "").localeCompare(String(a.updated || "")));
  callbacks.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  return json({ chats, callbacks });
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
