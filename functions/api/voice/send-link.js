// Función personalizada de Retell ("send_booking_link"): Andrea la usa durante la llamada
// para mandarle al cliente, por SMS, la liga de pago del anticipo de $50.
import { sendSMS, depositLink } from "../../../lib/assistant.js";

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return json({ result: "error" }, 400); }
  const call = body.call || {};
  const args = body.args || {};
  const callId = call.call_id || "";
  // Solo llamadas registradas por nuestro número (evita que alguien de fuera use esta función).
  const raw = callId && env.CHATS ? await env.CHATS.get("retellcall:" + callId) : null;
  if (!raw) return json({ result: "The link could not be sent on this call. Tell the caller Gabby will text them the payment link soon." });
  const info = JSON.parse(raw);
  const to = info.from || call.from_number || "";
  if (!/^\+\d{10,15}$/.test(to)) return json({ result: "The caller number is hidden, so the link cannot be texted. Ask them to text this same number and they will get the link." });
  if (await env.CHATS.get("linksent:" + callId)) return json({ result: "The link was already sent by text message during this call." });
  const en = String(args.language || "").toLowerCase().startsWith("en");
  const name = String(args.name || "").trim().slice(0, 40);
  const link = depositLink(env, "call" + to.replace(/\D/g, ""));
  const msg = en
    ? `Hi${name ? " " + name : ""}! This is Gabby's Maids. To book your cleaning, pay the $50 deposit here (it is deducted from your total): ${link}`
    : `¡Hola${name ? " " + name : ""}! Somos Gabby's Maids. Para apartar tu limpieza paga aquí el anticipo de $50 (se descuenta del total): ${link}`;
  const ok = await sendSMS(env, to, msg);
  if (!ok) return json({ result: "The text message could not be sent. Tell the caller Gabby will send the payment link soon." });
  await env.CHATS.put("linksent:" + callId, "1", { expirationTtl: 86400 * 3 });
  return json({ result: "Done: the payment link was sent by text message to the caller's phone. Tell them to check their messages." });
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
