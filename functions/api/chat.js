// Chat de Gabby's Maids: responde con Workers AI y avisa por WhatsApp (CallMeBot) solo cuando hay que escalar.
//
// Configuración en Cloudflare Pages -> gabbys-maids -> Settings:
//   Binding de Workers AI con el nombre: AI
//   Variables (para los avisos por WhatsApp con CallMeBot):
//     NOTIFY_GABBY_PHONE +12019510175    NOTIFY_GABBY_KEY  apikey de CallMeBot de Gabby
//     NOTIFY_OWNER_PHONE +5216641846098  NOTIFY_OWNER_KEY  apikey de CallMeBot del dueño

import { askAI, askedForCard, notifyWhatsApp, notifyEmail, saveChat, splitEscalation } from "../../lib/assistant.js";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

function cleanMessages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-16)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
}

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const messages = cleanMessages(body.messages);
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return json({ error: "bad_request" }, 400);
  }
  const chatId = String(body.chatId || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24) || "sinid" + Date.now();
  const lastUser = messages[messages.length - 1].content;

  if (!env.AI) {
    return json({
      reply:
        "Gracias por escribir. Deja tu nombre y teléfono con el botón azul y te llamamos. / Thanks! Leave your name and phone with the blue button and we'll call you.",
    });
  }

  let reply;
  try {
    reply = await askAI(env, messages);
  } catch {
    reply =
      "Perdón, tuve un problema. Deja tu número con el botón azul y te llamamos. / Sorry, something went wrong — leave your number with the blue button and we'll call you.";
  }

  const sp = splitEscalation(reply, env, "web" + String(chatId).replace(/[^A-Za-z0-9]/g, "").slice(0, 40), askedForCard([messages[messages.length - 1].content]) ? "force" : askedForCard(messages.filter((m) => m.role === "user").map((m) => m.content)));
  reply = sp.text;
  const userTurns = messages.filter((m) => m.role === "user").length;
  if (!sp.escalate && userTurns === 1) {
    // Correo a Gabby cuando empieza una conversación nueva en el chat del sitio.
    waitUntil(notifyEmail(env, `💬 Chat nuevo en el sitio (#${chatId})\n\nCliente: ${lastUser.slice(0, 600)}\n\nIA respondió: ${reply.slice(0, 500)}`));
  }
  if (sp.escalate) {
    const notice = `🔔 Atender cliente – chat del sitio (#${chatId})\n\nCliente: ${lastUser.slice(0, 600)}\n\nIA respondió: ${reply.slice(0, 500)}\n\nVer completo: gabbysmaids.com/admin`;
    waitUntil(notifyWhatsApp(env, notice));
  }
  waitUntil(saveChat(env, chatId, lastUser, reply, String(body.lang || ""), request, "web"));

  return json({ reply });
}

export function onRequest() {
  return json({ error: "method_not_allowed" }, 405);
}
