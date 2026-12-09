// Webhook de Twilio para SMS y WhatsApp: la IA contesta y, si hay que escalar,
// avisa a Gabby y al dueño. Configurar en Twilio el webhook "A message comes in"
// (POST) a https://gabbysmaids.com/api/twilio/message
// Variable secreta opcional (recomendada): TWILIO_AUTH_TOKEN para validar la firma de Twilio.
import { askAI, notifyWhatsApp, saveChat, splitEscalation, loadHistory } from "../../../lib/assistant.js";

const xml = (body) =>
  new Response(body, { headers: { "content-type": "text/xml; charset=utf-8" } });
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function validSignature(request, params, token) {
  const sig = request.headers.get("x-twilio-signature") || "";
  const url = request.url;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(token), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const b64 = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return b64 === sig;
}

export async function onRequestPost({ request, env, waitUntil }) {
  const form = await request.formData();
  const params = {};
  for (const [k, v] of form.entries()) params[k] = String(v);
  if (env.TWILIO_AUTH_TOKEN && !(await validSignature(request, params, env.TWILIO_AUTH_TOKEN))) {
    return new Response("forbidden", { status: 403 });
  }
  const from = params.From || "";
  const body = (params.Body || "").trim().slice(0, 1200);
  if (!from) return xml("<Response/>");
  const isWA = from.startsWith("whatsapp:");
  const channel = isWA ? "whatsapp" : "sms";
  const digits = from.replace(/\D/g, "");
  const chatId = (isWA ? "wa" : "sms") + digits;
  const userText = body || (Number(params.NumMedia || 0) > 0 ? "[El cliente envió una foto o archivo]" : "");
  if (!userText) return xml("<Response/>");

  const history = await loadHistory(env, chatId);
  const messages = [...history, { role: "user", content: userText }];
  const style = `\nCanal: ${isWA ? "WhatsApp" : "mensaje de texto SMS"}. Responde corto (máximo 3 oraciones), sin formato markdown. El teléfono del cliente es ${from.replace("whatsapp:", "")}; no se lo vuelvas a pedir. No menciones botones ni el sitio web. Si pide hablar con una persona, dile que Gabby o el equipo le escribirán o llamarán pronto a este mismo número.`;
  let reply;
  try {
    reply = env.AI ? await askAI(env, messages, style) : "";
  } catch { reply = ""; }
  if (!reply) reply = "Thanks for writing to Gabby's Maids! We'll get back to you shortly. / ¡Gracias por escribir! Te contestamos muy pronto.";
  const sp = splitEscalation(reply);
  reply = sp.text;

  if (sp.escalate) {
    waitUntil(notifyWhatsApp(env, `🔔 Atender cliente – ${isWA ? "WhatsApp" : "SMS"} ${from.replace("whatsapp:", "")}\n\nCliente: ${userText.slice(0, 600)}\n\nIA respondió: ${reply.slice(0, 500)}\n\nVer completo: gabbysmaids.com/admin`));
  }
  waitUntil(saveChat(env, chatId, userText, reply, "", null, channel, from.replace("whatsapp:", "")));
  return xml(`<Response><Message>${esc(reply)}</Message></Response>`);
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
