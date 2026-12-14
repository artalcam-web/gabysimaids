// Herramienta de configuración de WhatsApp en Twilio (protegida con WA_SETUP_TOKEN).
// GET  = estado: remitentes de WhatsApp de la cuenta y configuración del número de Gaby's Maids.
// POST = acciones: { create: {...} } registra un remitente, { verify: {sid, code} } lo verifica,
//        { update: {sid, ...} } cambia webhook/perfil.
import { translate, detectLang } from "../../../lib/assistant.js";
const json = (o, s = 200) => new Response(JSON.stringify(o, null, 2), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const NUMBER = "+15512840449";
const HOOK = "https://gabbysmaids.com/api/twilio/message";

function authed(request, env) {
  const t = request.headers.get("x-setup-token") || "";
  return env.WA_SETUP_TOKEN && t.length === env.WA_SETUP_TOKEN.length && t === env.WA_SETUP_TOKEN;
}
const auth = (env) => "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN);

async function tw(env, method, url, body) {
  const r = await fetch(url, {
    method,
    headers: { authorization: auth(env), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let d; try { d = JSON.parse(text); } catch { d = text.slice(0, 500); }
  return { status: r.status, data: d };
}

export async function onRequestGet({ request, env }) {
  if (!authed(request, env)) return json({ error: "forbidden" }, 403);
  const senders = await tw(env, "GET", "https://messaging.twilio.com/v2/Channels/Senders?Channel=whatsapp&PageSize=50");
  const nums = await tw(env, "GET", `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(NUMBER)}`);
  const n = nums.data && nums.data.incoming_phone_numbers && nums.data.incoming_phone_numbers[0];
  return json({
    senders: senders.status === 200 ? (senders.data.senders || []).map((s) => ({ sid: s.sid, sender_id: s.sender_id, status: s.status, waba_id: s.configuration && s.configuration.waba_id, name: s.profile && s.profile.name, callback: s.webhook && s.webhook.callback_url, offline_reasons: s.offline_reasons })) : senders,
    number: n ? { sid: n.sid, phone: n.phone_number, sms_url: n.sms_url, voice_url: n.voice_url, capabilities: n.capabilities } : nums,
  });
}

export async function onRequestPost({ request, env }) {
  if (!authed(request, env)) return json({ error: "forbidden" }, 403);
  let b = {};
  try { b = await request.json(); } catch {}
  if (b.create) {
    const c = b.create;
    const body = {
      sender_id: "whatsapp:" + NUMBER,
      configuration: { waba_id: c.waba_id, ...(c.verification_method ? { verification_method: c.verification_method } : {}) },
      webhook: { callback_url: HOOK, callback_method: "POST" },
      profile: { name: c.name || "Gabby's Maids", ...(c.about ? { about: c.about } : {}), ...(c.vertical ? { vertical: c.vertical } : {}) },
    };
    return json(await tw(env, "POST", "https://messaging.twilio.com/v2/Channels/Senders", body));
  }
  if (b.verify) {
    return json(await tw(env, "POST", "https://messaging.twilio.com/v2/Channels/Senders/" + b.verify.sid, { configuration: { verification_code: String(b.verify.code) } }));
  }
  if (b.update) {
    const { sid, ...rest } = b.update;
    return json(await tw(env, "POST", "https://messaging.twilio.com/v2/Channels/Senders/" + sid, rest));
  }
  if (b.translate) return json({ out: await translate(env, b.translate.text, b.translate.target), detected: detectLang(b.translate.text) });
  if (b.delete) return json(await tw(env, "DELETE", "https://messaging.twilio.com/v2/Channels/Senders/" + b.delete));
  if (b.get) return json(await tw(env, "GET", "https://messaging.twilio.com/v2/Channels/Senders/" + b.get));
  return json({ error: "bad_request" }, 400);
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
