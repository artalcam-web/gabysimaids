// Webhook de Twilio para SMS y WhatsApp: la IA contesta y, si hay que escalar,
// avisa a Gabby y al dueño. Configurar en Twilio el webhook "A message comes in"
// (POST) a https://gabbysmaids.com/api/twilio/message
// Variable secreta opcional (recomendada): TWILIO_AUTH_TOKEN para validar la firma de Twilio.
import { notifyWhatsApp, notifyEmail, saveChat, loadHistory, humanActive, detectLang, idiomaDe, translate, appendMessage } from "../../../lib/assistant.js";
import { askEmma, resumenParaGaby, esperando, sinLlamadas } from "../../../lib/emma.js";
import { novedad, anotar, recibirDeGaby, equipo, COMO_CONTESTAR } from "../../../lib/gaby.js";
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
  const team = equipo(env);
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

  // Gabby (o el dueño) contesta por texto qué decirle a un cliente: Emma se lo escribe al cliente y le confirma.
  if (!isWA && team.includes(from) && env.CHATS) {
    waitUntil(recibirDeGaby(env, from, userText).catch((e) => console.log("gaby:", String(e))));
    return xml("<Response/>");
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
    const av = `${who0} (${isWA ? "WhatsApp" : "SMS"}) te escribió:\n\n${(es || userText).slice(0, 380)}\n\n${isWA ? "Contesta desde gabbysmaids.com/admin" : COMO_CONTESTAR}`;
    waitUntil(notifyWhatsApp(env, av).then(() => anotar(env, "emma", av, [digits])));
    return xml("<Response/>");
  }

  // Dijo que no puede hablar o que ya no le llamen: queda guardado (Emma ya no hace llamadas).
  const noLlamar = sinLlamadas(userText) || !!current?.sin_llamadas;
  const yaEsperaba = esperando(current);
  if (current && noLlamar) current.sin_llamadas = true;

  const history = await loadHistory(env, chatId);
  const messages = [...history, { role: "user", content: userText }];
  // Emma contesta con las mismas reglas que por teléfono (lib/emma.js).
  let em;
  try { em = env.AI ? await askEmma(env, messages, chatId, from.replace("whatsapp:", ""), new Date(), current) : null; } catch { em = null; }
  const failed = !em || (!em.text && !em.silent);
  const reply = failed ? (idiomaDe(messages) === "es" ? "Gracias por escribir a Gabby's Maids. Te contestamos muy pronto." : "Thanks for writing to Gabby's Maids! We'll get back to you shortly.") : em.text;

  const who = from.replace("whatsapp:", "");
  const canal = isWA ? "WhatsApp" : "SMS";
  // Publicidad, códigos o insistencia: se guarda en el panel, pero no se contesta ni se avisa.
  // Tampoco un "ok, gracias" mientras Gabby contesta. Si trae algo nuevo para Gabby, eso sí se le cuenta.
  const callado = !!(em && em.silent);
  if (callado) {
    waitUntil(appendMessage(env, chatId, { role: "user", content: userText }, { from: who, channel, ...(noLlamar ? { sin_llamadas: true } : {}) }));
    if (!em.escalate && !(yaEsperaba && sinLlamadas(userText))) return xml("<Response/>");
  }
  // Teléfonos de prueba (KV config:leads "test"): no se le avisa a Gabby.
  let prueba = false;
  try { prueba = ((await env.CHATS.get("config:leads", "json"))?.test || []).includes("+" + digits); } catch {}
  if (!prueba) waitUntil((async () => {
    const resumen = failed ? "" : await resumenParaGaby(env, callado ? messages : [...messages, { role: "assistant", content: reply }], em.cita);
    const datos = resumen || "Dijo: " + userText.slice(0, 250);
    const jobs = [];
    if (failed || (em.escalate && !yaEsperaba) || em.cita) {
      // Pide respuesta (una vez, no por cada mensaje) o es cita: sale en el momento, y Gabby contesta ese mismo mensaje.
      const av = `${em && em.cita ? "Cita nueva, ya está en la agenda" : "Un cliente espera tu respuesta"} (${canal}) ${who}\n\n${failed ? "No le pude contestar. " : ""}${datos.slice(0, 430)}\n\n${em && em.cita ? "Si hay que cambiar algo, contéstame aquí." : isWA ? "Contesta desde gabbysmaids.com/admin" : COMO_CONTESTAR}`;
      if (env.CHATS) jobs.push(env.CHATS.delete("aviso:" + chatId));
      jobs.push(notifyWhatsApp(env, av).then(() => anotar(env, "emma", av, [digits])));
    } else if (!/we're not interested/i.test(reply)) {
      // Lo demás se junta y sale cada 5 min. A un vendedor que ya se le dijo que no, no hace falta contarlo.
      jobs.push(novedad(env, { texto: `Un cliente escribió por mensaje. ${datos}`, clave: chatId, tel: digits }));
    }
    await Promise.all(jobs);
  })());
  if (callado) return xml("<Response/>");
  if (!failed && !em.escalate) {
    // Correo a Gabby por cada mensaje que llega (el SMS queda para cuando hay que atender).
    waitUntil(notifyEmail(env, `💬 Mensaje nuevo – ${canal} ${who}\n\nCliente: ${userText.slice(0, 600)}\n\nEmma respondió: ${reply.slice(0, 500)}`));
  }
  waitUntil(saveChat(env, chatId, userText, reply, "", null, channel, from.replace("whatsapp:", ""), {
    ...(em && em.cita ? { espera: null } : failed || em.escalate ? { espera: yaEsperaba ? current.espera : { at: new Date().toISOString() } } : {}),
    ...(noLlamar ? { sin_llamadas: true } : {}),
  }));
  const res = xml(`<Response><Message>${esc(reply)}</Message></Response>`);
  if (failed || em.escalate) res.headers.set("x-avisa-gaby", failed ? "falla" : "si");
  return res;
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
