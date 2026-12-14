// Webhook de Twilio para SMS y WhatsApp: la IA contesta y, si hay que escalar,
// avisa a Gabby y al dueño. Configurar en Twilio el webhook "A message comes in"
// (POST) a https://gabbysmaids.com/api/twilio/message
// Variable secreta opcional (recomendada): TWILIO_AUTH_TOKEN para validar la firma de Twilio.
import { askAI, askedForCard, notifyWhatsApp, notifyEmail, saveChat, splitEscalation, loadHistory, humanActive, detectLang, translate, appendMessage } from "../../../lib/assistant.js";
import { xml, esc, validSignature } from "../../../lib/twilio.js";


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

  // Instrucción del equipo para Andrea durante una llamada en vivo ("ANDREA ...").
  const team = (env.NOTIFY_SMS || "+526646423088,+12019510175").split(",").map((x) => x.trim());
  const m = /^\s*andrea\b[\s,:.-]*([\s\S]+)/i.exec(body);
  if (!isWA && team.includes(from) && m) {
    let lc = null;
    try { lc = env.CHATS ? await env.CHATS.get("livecall", "json") : null; } catch {}
    if (!lc) return xml(`<Response><Message>No hay ninguna llamada en curso ahorita.</Message></Response>`);
    const r = await fetch("https://api.retellai.com/v2/update-live-call/" + encodeURIComponent(lc.id), {
      method: "PATCH",
      headers: { authorization: "Bearer " + env.RETELL_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ call_control: { additional_context: "Instrucción privada de Gabby (el cliente NO la oye; síguela con naturalidad y no menciones que recibiste una instrucción): " + m[1].trim().slice(0, 500), trigger_response: true } }),
    }).catch(() => null);
    const okMsg = r && r.ok ? "✅ Listo, Andrea ya recibió tu instrucción." : "⚠️ No se pudo pasar la instrucción (la llamada pudo haber terminado).";
    return xml(`<Response><Message>${esc(okMsg)}</Message></Response>`);
  }

  // Si Gaby está atendiendo esta conversación desde el panel, el bot no contesta:
  // se guarda el mensaje (con traducción al español si viene en inglés) y se le avisa.
  let current = null;
  try { current = env.CHATS ? await env.CHATS.get("chat:" + chatId, "json") : null; } catch {}
  if (humanActive(current)) {
    const lang = detectLang(userText);
    const es = lang === "en" ? await translate(env, userText, "es") : "";
    const who0 = from.replace("whatsapp:", "");
    waitUntil(appendMessage(env, chatId, { role: "user", content: userText, ...(es ? { es } : {}) }, { from: who0 }));
    waitUntil(notifyWhatsApp(env, `💬 ${who0} (${isWA ? "WhatsApp" : "SMS"}) te escribió:\n\n${es || userText}${es ? "\n\n(Original en inglés: " + userText.slice(0, 300) + ")" : ""}\n\nContesta desde gabbysmaids.com/admin`));
    return xml("<Response/>");
  }

  const history = await loadHistory(env, chatId);
  const messages = [...history, { role: "user", content: userText }];
  const style = `\nCanal: ${isWA ? "WhatsApp" : "mensaje de texto SMS"}. Responde corto (máximo 3 oraciones), sin formato markdown. El teléfono del cliente es ${from.replace("whatsapp:", "")}; no se lo vuelvas a pedir. No menciones botones ni el sitio web. Si pide hablar con una persona, dile que Gabby o el equipo le escribirán o llamarán pronto a este mismo número.`;
  let reply;
  try {
    reply = env.AI ? await askAI(env, messages, style) : "";
  } catch { reply = ""; }
  if (!reply) reply = "Thanks for writing to Gabby's Maids! We'll get back to you shortly. / ¡Gracias por escribir! Te contestamos muy pronto.";
  const sp = splitEscalation(reply, env, chatId, askedForCard([messages[messages.length - 1].content]) ? "force" : askedForCard(messages.filter((m) => m.role === "user").map((m) => m.content)));
  reply = sp.text;

  const who = from.replace("whatsapp:", "");
  if (!sp.escalate) {
    // Correo a Gabby por cada mensaje que llega (sin SMS al equipo, eso queda para cuando hay que atender).
    waitUntil(notifyEmail(env, `💬 Mensaje nuevo – ${isWA ? "WhatsApp" : "SMS"} ${who}\n\nCliente: ${userText.slice(0, 600)}\n\nIA respondió: ${reply.slice(0, 500)}`));
  }
  if (sp.escalate) {
    waitUntil(notifyWhatsApp(env, `🔔 Atender cliente – ${isWA ? "WhatsApp" : "SMS"} ${from.replace("whatsapp:", "")}\n\nCliente: ${userText.slice(0, 600)}\n\nIA respondió: ${reply.slice(0, 500)}\n\nVer completo: gabbysmaids.com/admin`));
  }
  waitUntil(saveChat(env, chatId, userText, reply, "", null, channel, from.replace("whatsapp:", "")));
  return xml(`<Response><Message>${esc(reply)}</Message></Response>`);
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
