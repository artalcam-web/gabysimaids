// Datos para el panel privado. Requiere la variable ADMIN_PASSWORD en Cloudflare.
// Opcional: BILLING_MULTIPLIER (cuánto se cobra por cada dólar de Retell; 2 por defecto).
// El admin solo muestra el precio de reventa; el costo real se ve en Retell.
import { DEFAULT_MASTER, DEFAULT_TEXT_RULES, getPromptConfig, clearPromptCache, customerLang, detectLang, translate, sendSMS, sendWhatsApp, appendMessage, putChat, humanActive } from "../../../lib/assistant.js";
import { getVoicePrompt, stripMaster, pushVoicePrompt, callsSince } from "../../../lib/retell.js";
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
  if (!safeEqual(String(b.password || "").trim(), String(env.ADMIN_PASSWORD).trim())) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "wrong_password" }, 401);
  }
  const voiceOk = !!(env.RETELL_API_KEY && env.RETELL_AGENT_ID);

  if (b.prompt === "get") {
    const c = await getPromptConfig(env, true);
    let voice_rules = c.voice_rules, voice_note = "";
    if (voice_rules == null && voiceOk) {
      try { voice_rules = stripMaster((await getVoicePrompt(env)).prompt); voice_note = "from_retell"; }
      catch (e) { voice_note = "retell_error: " + e.message; }
    }
    return json({
      master: c.master || DEFAULT_MASTER,
      text_rules: c.text_rules ?? DEFAULT_TEXT_RULES,
      voice_rules: voice_rules || "",
      voice_note, voice_ok: voiceOk,
      updated: c.updated || null, retell: c.retell || null,
    });
  }
  if (b.prompt === "save") {
    const clip = (x) => String(x == null ? "" : x).slice(0, 30000);
    const c = await getPromptConfig(env, true);
    const cfg = { ...c, master: clip(b.master).trim(), text_rules: clip(b.text_rules).trim(), voice_rules: clip(b.voice_rules).trim(), updated: new Date().toISOString() };
    if (!cfg.master) return json({ error: "empty_master" }, 400);
    let retell = { ok: false, at: cfg.updated, error: "voice_not_configured" };
    if (voiceOk) {
      try {
        if (!(await env.CHATS.get("config:retell_backup"))) {
          const cur = await getVoicePrompt(env);
          await env.CHATS.put("config:retell_backup", JSON.stringify({ at: cfg.updated, ...cur }));
        }
        await pushVoicePrompt(env, cfg.voice_rules, cfg.master);
        retell = { ok: true, at: cfg.updated };
      } catch (e) { retell = { ok: false, at: cfg.updated, error: String(e.message || e).slice(0, 300) }; }
    }
    cfg.retell = retell;
    await env.CHATS.put("config:prompt", JSON.stringify(cfg));
    clearPromptCache();
    return json({ ok: true, updated: cfg.updated, retell });
  }
  if (b.usage) {
    if (!voiceOk) return json({ error: "voice_not_configured" });
    const mult = Number(env.BILLING_MULTIPLIER) > 0 ? Number(env.BILLING_MULTIPLIER) : 2;
    const now = new Date();
    const from = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1);
    let calls;
    try { calls = await callsSince(env, from); } catch (e) { return json({ error: String(e.message || e) }); }
    const months = {};
    for (const c of calls) {
      const d = new Date(c.start), k = d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
      const m = months[k] || (months[k] = { month: k, calls: 0, seconds: 0, cents: 0, missing: 0 });
      m.calls++; m.seconds += c.seconds || 0;
      if (c.cents == null) m.missing++; else m.cents += c.cents;
    }
    const list = Object.values(months).sort((a, b) => b.month.localeCompare(a.month)).map((m) => ({
      month: m.month, calls: m.calls, minutes: Math.round(m.seconds / 6) / 10,
      charge: Math.round(m.cents * mult) / 100,
      missing: m.missing,
    }));
    return json({ months: list });
  }
  if (b.calls) {
    if (!env.RETELL_API_KEY) return json({ calls: [], error: "voice_not_configured" });
    if (b.callId) {
      const g = await fetch("https://api.retellai.com/v2/get-call/" + encodeURIComponent(String(b.callId)), {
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
    const id = String(b.chatId).replace(/[^a-zA-Z0-9]/g, "");
    const rec = await env.CHATS.get("chat:" + id, "json");
    if (!rec) return json({ chat: null });
    const canReply = (rec.channel === "sms" || rec.channel === "whatsapp") && !!rec.from;

    // Gaby contesta en español; si el cliente escribe en inglés, se traduce antes de mandarlo.
    if (b.reply != null) {
      const es = String(b.reply).trim().slice(0, 1200);
      if (!es) return json({ error: "empty" }, 400);
      if (!canReply) return json({ error: "no_channel" }, 400);
      const lang = customerLang(rec);
      let out = es;
      if (lang === "en") { out = await translate(env, es, "en"); if (!out) return json({ error: "translate_failed" }, 502); }
      const sent = rec.channel === "whatsapp" ? await sendWhatsApp(env, rec.from, out) : { ok: await sendSMS(env, rec.from, out) };
      if (!sent.ok) return json({ error: "send_failed", detail: sent.error || "" }, 502);
      const until = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
      const saved = await appendMessage(env, id, { role: "assistant", by: "gaby", content: out, ...(lang === "en" ? { es } : {}) }, { human_until: until });
      return json({ ok: true, sent: out, lang, chat: saved });
    }
    // Reactivar el bot (o pausarlo) en esta conversación.
    if (b.bot != null) {
      rec.human_until = b.bot ? null : new Date(Date.now() + 12 * 3600 * 1000).toISOString();
      rec.updated = rec.updated || new Date().toISOString();
      await putChat(env, rec);
      return json({ ok: true, chat: rec, can_reply: canReply, human: humanActive(rec) });
    }

    // Traducción al español de los mensajes en inglés (se guarda para no traducir dos veces).
    let changed = false;
    const todo = rec.messages.map((m, i) => [m, i]).slice(-40).filter(([m]) => m.es == null && detectLang(m.content) === "en");
    await Promise.all(todo.map(async ([m]) => { const t = await translate(env, m.content, "es"); if (t) { m.es = t; changed = true; } }));
    if (changed) await env.CHATS.put("chat:" + id, JSON.stringify(rec), { metadata: (await env.CHATS.getWithMetadata("chat:" + id)).metadata || {} });
    return json({ chat: rec, can_reply: canReply, human: humanActive(rec), lang: customerLang(rec) });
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
