// Lo llama cada 5 minutos el Worker "gabbys-cron" (header x-cron-token = CRON_TOKEN).
// Marca a los clientes que pidieron llamada y ya les toca, por Twilio desde el número del negocio;
// al contestar, /api/twilio/outbound los pasa con Andrea (Retell).
import { MAX_ATTEMPTS, saveCallback, markNotReached, openNow, ensureCallbackRule, ensureSpecialRule, e164 } from "../../../lib/callback.js";
import { pendientes } from "../../../lib/lead.js";
import { salidas } from "../../../lib/salida.js";
import { avisos } from "../../../lib/gaby.js";

const json = (o, s = 200) => new Response(JSON.stringify(o, null, 2), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function authed(request, env) {
  const t = request.headers.get("x-cron-token") || "";
  return env.CRON_TOKEN && t.length === env.CRON_TOKEN.length && t === env.CRON_TOKEN;
}

export async function onRequestPost({ request, env }) {
  if (!authed(request, env)) return json({ error: "forbidden" }, 403);
  if (!env.CHATS || !env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) return json({ error: "not_configured" }, 503);
  const out = { rule: null, dialed: [], skipped: 0 };
  try { out.leads = await pendientes(env); } catch (e) { out.leads = "error: " + String(e.message || e).slice(0, 200); }
  try { out.salidas = await salidas(env); } catch (e) { out.salidas = "error: " + String(e.message || e).slice(0, 200); }
  try { out.avisos = await avisos(env); } catch (e) { out.avisos = "error: " + String(e.message || e).slice(0, 200); }
  try { out.rule = await ensureCallbackRule(env); } catch (e) { out.rule = "error: " + String(e.message || e).slice(0, 200); }
  try { out.special = await ensureSpecialRule(env); } catch (e) { out.special = "error: " + String(e.message || e).slice(0, 200); }

  const now = Date.now();
  const list = await env.CHATS.list({ prefix: "callback:", limit: 1000 });
  for (const k of list.keys) {
    const m = k.metadata || {};
    if (!["pending", "retry", "dialing"].includes(m.status)) continue;
    const rec = await env.CHATS.get(k.name, "json");
    if (!rec) continue;
    // Llamada que se quedó colgada sin respuesta de Twilio: contar como no contestada.
    if (rec.status === "dialing") {
      if (now - Date.parse(rec.dialing_at || 0) > 20 * 60000) await markNotReached(env, k.name, rec, "sin estado de Twilio");
      continue;
    }
    if (Date.parse(rec.due) > now || !openNow(new Date(now))) { out.skipped++; continue; }
    if (out.dialed.length >= 3) break; // de poco en poco: Andrea atiende pocas a la vez

    rec.attempts = (rec.attempts || 0) + 1;
    rec.status = "dialing";
    rec.dialing_at = new Date(now).toISOString();
    await saveCallback(env, k.name, rec);

    const origin = "https://gabbysmaids.com";
    const q = encodeURIComponent(k.name);
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Calls.json`, {
      method: "POST",
      headers: { authorization: "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN), "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        To: e164(rec.phone),
        From: env.TWILIO_FROM || "+15512840449",
        Url: `${origin}/api/twilio/outbound?q=${q}`,
        Method: "POST",
        StatusCallback: `${origin}/api/twilio/outbound-status?q=${q}`,
        StatusCallbackMethod: "POST",
        MachineDetection: "Enable",
        MachineDetectionTimeout: "8",
        Timeout: "30",
      }),
    }).catch((e) => ({ ok: false, text: async () => String(e) }));
    if (!r.ok) {
      const err = (await r.text()).slice(0, 300);
      rec.twilio_error = err;
      await markNotReached(env, k.name, rec, "Twilio rechazó la llamada");
      out.dialed.push({ key: k.name, ok: false, err });
    } else {
      const c = await r.json();
      rec.call_sid = c.sid;
      await saveCallback(env, k.name, rec);
      out.dialed.push({ key: k.name, ok: true, sid: c.sid, attempt: rec.attempts });
    }
  }
  return json(out);
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
