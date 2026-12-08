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
  if (b.calls) {
    if (!env.RETELL_API_KEY) return json({ calls: [], error: "voice_not_configured" });
    if (b.callId) {
      const g = await fetch("https://api.retellai.com/v1/get-call/" + encodeURIComponent(String(b.callId)), {
        headers: { authorization: "Bearer " + env.RETELL_API_KEY },
      });
      if (!g.ok) return json({ error: "retell_" + g.status });
      const c = await g.json();
      return json({ call: { transcript: c.transcript || "", recording: c.recording_url || "", summary: (c.call_analysis && c.call_analysis.call_summary) || "" } });
    }
    const body = { sort_order: "descending", limit: 100 };
    if (env.RETELL_AGENT_ID) body.filter_criteria = { agent: [{ agent_id: env.RETELL_AGENT_ID }] };
    const r = await fetch("https://api.retellai.com/v3/list-calls", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + env.RETELL_API_KEY },
      body: JSON.stringify(body),
    });
    if (!r.ok) return json({ calls: [], error: "retell_" + r.status, detail: (await r.text()).slice(0, 300) });
    const list = await r.json();
    const arr = (Array.isArray(list) ? list : (list.items || list.calls || [])).filter((c) => c.call_status !== "registered" && c.call_status !== "not_connected");
    return json({
      calls: arr.map((c) => ({
        id: c.call_id,
        start: c.start_timestamp || null,
        duration: c.duration_ms || (c.end_timestamp && c.start_timestamp ? c.end_timestamp - c.start_timestamp : null),
        status: c.call_status || "",
        lang: (c.retell_llm_dynamic_variables && c.retell_llm_dynamic_variables.preferred_language) || "",
        summary: (c.call_analysis && c.call_analysis.call_summary) || "",
        transcript: c.transcript || "",
        recording: c.recording_url || "",
      })),
    });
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
