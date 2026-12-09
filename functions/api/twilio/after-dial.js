// Si la persona no contestó la transferencia: probar con la otra; si tampoco,
// despedirse, guardar "pedir llamada" y avisar por WhatsApp.
import { xml, checkTwilio, dialTwiml, transferTargets } from "../../../lib/twilio.js";
import { notifyWhatsApp } from "../../../lib/assistant.js";

export async function onRequestPost({ request, env, waitUntil }) {
  const p = await checkTwilio(request, env);
  if (!p) return new Response("forbidden", { status: 403 });
  const u = new URL(request.url);
  const lang = u.searchParams.get("lang") === "en" ? "en" : "es";
  const stage = Number(u.searchParams.get("stage") || 1);
  if (p.DialCallStatus === "completed") return xml("<Response><Hangup/></Response>");
  if (stage === 1) {
    const [, backup] = transferTargets(env, lang);
    return xml(dialTwiml(u.origin, p.To || "", backup, lang, 2));
  }
  const from = p.From || "";
  if (env.CHATS) {
    const at = new Date().toISOString();
    waitUntil(env.CHATS.put("callback:" + at, JSON.stringify({ at, lang, name: "", phone: from, when: "Llamada no contestada" }), { metadata: { at, lang, name: "", phone: from, when: "Llamada no contestada" } }));
  }
  waitUntil(notifyWhatsApp(env, `📞 Llamada perdida de ${from}: nadie contestó la transferencia. Devolver la llamada.`));
  const msg = lang === "en"
    ? `<Say voice="Polly.Joanna" language="en-US">Sorry, our team could not answer right now. We will call you back very soon at this number. Thank you!</Say>`
    : `<Say voice="Polly.Mia" language="es-MX">Lo sentimos, nuestro equipo no pudo contestar en este momento. Le regresamos la llamada muy pronto a este número. ¡Gracias!</Say>`;
  return xml(`<Response>${msg}<Hangup/></Response>`);
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
