// "Te llamamos": el cliente deja su número y avisamos por WhatsApp (CallMeBot).
// Inglés -> dueño (NOTIFY_OWNER_*). Español -> Gabby (NOTIFY_GABBY_*).
const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

async function send(phone, key, text) {
  if (!phone || !key) return false;
  const url = "https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(phone) +
    "&text=" + encodeURIComponent(text) + "&apikey=" + encodeURIComponent(key);
  try { const r = await fetch(url); return r.ok; } catch { return false; }
}

export async function onRequestPost({ request, env, waitUntil }) {
  let b;
  try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const lang = b.lang === "es" ? "es" : "en";
  const name = String(b.name || "").trim().slice(0, 80);
  const phone = String(b.phone || "").trim().slice(0, 30);
  const when = { asap: "lo antes posible", morning: "mañana", afternoon: "tarde", evening: "noche" }[b.when] || "lo antes posible";
  if (!name || (phone.match(/\d/g) || []).length < 10) return json({ ok: false }, 400);

  const text = `📞 Pedir llamada – gabbysmaids.com\nIdioma: ${lang === "es" ? "Español" : "Inglés"}\nNombre: ${name}\nTeléfono: ${phone}\nHorario: ${when}\nAcepta SMS: ${b.sms ? "sí" : "no"}`;
  const primary = lang === "es"
    ? [env.NOTIFY_GABBY_PHONE, env.NOTIFY_GABBY_KEY]
    : [env.NOTIFY_OWNER_PHONE, env.NOTIFY_OWNER_KEY];
  const backup = lang === "es"
    ? [env.NOTIFY_OWNER_PHONE, env.NOTIFY_OWNER_KEY]
    : [env.NOTIFY_GABBY_PHONE, env.NOTIFY_GABBY_KEY];
  waitUntil((async () => { if (!(await send(...primary, text))) await send(...backup, text); })());
  if (b.sms && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN) {
    const to = "+1" + phone.replace(/\D/g, "").slice(-10);
    const body = lang === "es"
      ? "Gabby's Maids: ¡Gracias! Te contactaremos pronto sobre tu limpieza. Recibirás mensajes sobre tu cotización y cita. Frecuencia variable. Pueden aplicar tarifas. Responde STOP para cancelar, HELP para ayuda."
      : "Gabby's Maids: Thanks! We'll contact you soon about your cleaning. You'll get texts about your quote and appointment. Msg frequency varies. Msg & data rates may apply. Reply STOP to opt out, HELP for help.";
    waitUntil(fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: "POST",
      headers: { authorization: "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN), "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: to, From: env.TWILIO_FROM || "+15512840449", Body: body }),
    }).catch(() => {}));
  }
  if (env.CHATS) {
    const now = new Date().toISOString();
    waitUntil(env.CHATS.put("callback:" + now, JSON.stringify({ at: now, lang, name, phone, when, sms_consent: !!b.sms, consent_text_version: "2026-12-09" }), {
      metadata: { at: now, lang, name, phone, when },
    }));
  }
  return json({ ok: true });
}

export function onRequest() { return json({ ok: false }, 405); }
