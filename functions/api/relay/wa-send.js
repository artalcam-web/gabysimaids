// Relevo para mandar WhatsApp desde los números de Twilio del dueño (SMP / Hair Transplant),
// usado por otros sitios (ej. smptijuana.com) que no tienen la clave de Twilio.
// Protegido con RELAY_TOKEN. Solo sale desde los números permitidos.
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
const ALLOWED_FROM = ["+18582424580", "+18586674558"];

export async function onRequestPost({ request, env }) {
  const t = request.headers.get("x-relay-token") || "";
  if (!env.RELAY_TOKEN || t.length !== env.RELAY_TOKEN.length || t !== env.RELAY_TOKEN) return json({ error: "forbidden" }, 403);
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) return json({ error: "no_twilio" }, 503);
  let b = {};
  try { b = await request.json(); } catch {}
  const from = String(b.from || ""), to = String(b.to || "");
  let body = String(b.body || "").trim();
  if (!ALLOWED_FROM.includes(from) || !/^\+\d{8,15}$/.test(to) || !body) return json({ error: "bad_request" }, 400);
  if (body.length > 1500) body = body.slice(0, 1497) + "...";
  const auth = "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN);
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: "POST",
    headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ From: "whatsapp:" + from, To: "whatsapp:" + to, Body: body }),
  });
  const d = await r.json().catch(() => ({}));
  return json({ ok: r.ok, sid: d.sid, error: r.ok ? null : d.message }, r.ok ? 200 : 502);
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
