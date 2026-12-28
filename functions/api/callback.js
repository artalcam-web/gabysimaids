// "Te llamamos": el cliente deja su número y avisamos al equipo (SMS por Twilio).
import { notifyWhatsApp, sendSMS } from "../../lib/assistant.js";
import { saveCallback, statusLabel } from "../../lib/callback.js";
const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

export async function onRequestPost({ request, env, waitUntil }) {
  let b;
  try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const lang = b.lang === "es" ? "es" : "en";
  const name = String(b.name || "").trim().slice(0, 80) || "Sin nombre"; // la ventana de "Call us" solo pide el teléfono
  const phone = String(b.phone || "").trim().slice(0, 30);
  const when = { asap: "lo antes posible", morning: "mañana", afternoon: "tarde", evening: "noche" }[b.when] || "lo antes posible";
  if ((phone.match(/\d/g) || []).length < 10) return json({ ok: false }, 400);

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
  // Se guarda para el panel y el equipo le llama. Andrea ya no marca sola: para volver a eso,
  // status "pending" con due: nextSlot(when, now).toISOString() (ver lib/callback.js).
  const now = new Date();
  const rec = { at: now.toISOString(), lang, name, phone, when, sms_consent: !!b.sms, consent_text_version: "2026-12-09",
    status: "team", attempts: 0 };
  const text = `📞 Pedir llamada – gabbysmaids.com\nIdioma: ${lang === "es" ? "Español" : "Inglés"}\nNombre: ${name}\nTeléfono: ${phone}\nHorario: ${when}\nAcepta SMS: ${b.sms ? "sí" : "no"}\n${statusLabel(rec)}`;
  waitUntil(notifyWhatsApp(env, text));
  const para = { "mañana": "en la mañana", tarde: "en la tarde", noche: "en la noche" }[when] || when;
  // OWNER_CALLBACK_SMS (variable en Cloudflare, no en el código): otro celular que recibe solo estas solicitudes.
  if (env.OWNER_CALLBACK_SMS) waitUntil(sendSMS(env, env.OWNER_CALLBACK_SMS,
    `Gaby's Maids: piden llamada\nNombre: ${name}\nTel: ${phone}\nPara: ${para}\nIdioma: ${lang === "es" ? "Español" : "Inglés"}`));
  if (env.CHATS) waitUntil(saveCallback(env, "callback:" + rec.at, rec));
  return json({ ok: true });
}

export function onRequest() { return json({ ok: false }, 405); }
