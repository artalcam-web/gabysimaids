// Función personalizada de Retell ("transfer_to_human"): pasa la llamada en curso
// a una persona. Inglés → dueño, español → Gabby; si no contesta, al otro.
// Requiere TWILIO_ACCOUNT_SID y TWILIO_AUTH_TOKEN. Opcional: TRANSFER_EN, TRANSFER_ES.
import { dialTwiml, transferTargets } from "../../../lib/twilio.js";
import { notifyWhatsApp } from "../../../lib/assistant.js";

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try { body = await request.json(); } catch { return json({ result: "error" }, 400); }
  const call = body.call || {};
  const args = body.args || {};
  const callId = call.call_id || "";
  const raw = callId && env.CHATS ? await env.CHATS.get("retellcall:" + callId) : null;
  if (!raw) return json({ result: "Transfer is not available on this call. Offer to take a message and have someone call back." });
  const info = JSON.parse(raw);
  const q = new URL(request.url).searchParams.get("lang") || args.language || "";
  const lang = String(q).toLowerCase().startsWith("en") ? "en" : "es";

  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) {
    waitUntil(notifyWhatsApp(env, `📞 Cliente pidió hablar con alguien (llamada ${info.from}). Motivo: ${args.reason || "-"}. Devolver la llamada.`));
    return json({ result: "Live transfer is not available right now. Tell the caller a person will call them back very soon at this same number." });
  }
  const [first] = transferTargets(env, lang);
  const origin = new URL(request.url).origin;
  const twiml = dialTwiml(origin, info.to, first, lang, 1);
  const auth = "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN);
  const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Calls/${info.sid}.json`;
  // Pequeña pausa para que Andrea termine de despedirse antes de cortar su parte.
  waitUntil((async () => {
    await new Promise((r) => setTimeout(r, 2500));
    await fetch(url, { method: "POST", headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ Twiml: twiml }) });
  })());
  waitUntil(notifyWhatsApp(env, `📞 Transfiriendo llamada de ${info.from} (${lang === "en" ? "inglés" : "español"}). Motivo: ${args.reason || "-"}`));
  return json({ result: "Transferring now. Say one short goodbye sentence and stop talking." });
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
