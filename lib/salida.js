// Textos que nosotros le mandamos a un cliente con el que ya hay plática (la respuesta de Gabby, un seguimiento).
// KV "salida:<id>" = { to: "+1...", texto, chatId, at, gaby } (gaby: lo que ella decidió, se queda en la plática). Solo salen de 8 AM a 9 PM de New Jersey: si es de
// noche, esperan. Los manda el cron de cada 5 min (api/callback/dispatch) o en el momento quien los crea.
import { sendSMS, appendMessage } from "./assistant.js";
import { etParts } from "./callback.js";

const GABBY = "+12019510175";   // el mismo que está publicado en el sitio

export const horaDeTextos = (ms = Date.now()) => { const h = etParts(new Date(ms)).h; return h >= 8 && h < 21; };

// Manda uno. Se borra ANTES de mandar para que no salga dos veces.
export async function mandarSalida(env, key, x) {
  await env.CHATS.delete(key);
  const ok = await sendSMS(env, x.to, x.texto);
  if (ok) {
    await appendMessage(env, x.chatId, { role: "assistant", content: x.texto }, { from: x.to, channel: "sms", espera: null, ...(x.gaby ? { gaby: x.gaby } : {}) });
    return true;
  }
  await env.CHATS.put("salidaerror:" + key.slice(7), JSON.stringify({ ...x, error_at: Date.now() }), { expirationTtl: 86400 * 14 });
  return false;
}

export async function salidas(env, ahora = Date.now()) {
  if (!horaDeTextos(ahora)) return 0;
  const list = await env.CHATS.list({ prefix: "salida:", limit: 50 });
  let n = 0;
  for (const k of list.keys) {
    const x = await env.CHATS.get(k.name, "json");
    // Recado para Gabby (chatId "gaby").
    if (x && x.chatId === "gaby" && x.to === GABBY) { await env.CHATS.delete(k.name); if (await sendSMS(env, x.to, x.texto)) n++; else await env.CHATS.put("salidaerror:" + k.name.slice(7), JSON.stringify({ ...x, error_at: ahora }), { expirationTtl: 86400 * 14 }); continue; }
    // Solo a clientes con los que ya hay una plática por texto.
    if (!x || !/^\+1\d{10}$/.test(x.to || "") || x.chatId !== "sms" + x.to.slice(1) || !(await env.CHATS.get("chat:" + x.chatId))) { await env.CHATS.delete(k.name); continue; }
    if (await mandarSalida(env, k.name, x)) n++;
  }
  return n;
}
