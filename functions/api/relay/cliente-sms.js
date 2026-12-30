// Gabby le dijo a Emma por teléfono qué contestarle a un cliente que está por mensaje: aquí se le escribe.
// Salyum (herramienta escribir_cliente) manda { to, mensaje, nombre }; Emma lo redacta en el idioma del cliente.
// Protegido con REPORT_TOKEN. Solo a clientes con los que ya hay una plática por texto (escribieron o aceptaron textos).
import { textoDeGaby } from "../../../lib/emma.js";
import { putChat } from "../../../lib/assistant.js";
import { mandarSalida, horaDeTextos } from "../../../lib/salida.js";

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

export async function onRequestPost({ request, env }) {
  const t = request.headers.get("x-report-token") || "";
  if (!env.REPORT_TOKEN || t.length !== env.REPORT_TOKEN.length || t !== env.REPORT_TOKEN) return json({ ok: false, error: "forbidden" }, 403);
  let b = {};
  try { b = await request.json(); } catch {}
  const d = String(b.to || "").replace(/\D/g, "").slice(-10), mensaje = String(b.mensaje || "").replace(/[\r\n"{}[\]]+/g, " ").trim().slice(0, 600);
  if (d.length !== 10 || !mensaje) return json({ ok: false, error: "faltan_datos" }, 400);
  const to = "+1" + d, chatId = "sms1" + d;
  const rec = await env.CHATS.get("chat:" + chatId, "json");
  const hayPlatica = rec && (rec.messages || []).some((m) => m.role === "assistant" || (m.role === "user" && !m.content.startsWith("(")));
  if (!hayPlatica) return json({ ok: false, error: "sin_platica" }, 404);

  const texto = await textoDeGaby(env, rec, mensaje);
  if (!texto) return json({ ok: false, error: "sin_texto" }, 502);
  // Lo que Gabby decidió se queda en la plática, para que Emma lo respete en lo que sigue.
  rec.gaby = [...(rec.gaby || []), { at: new Date().toISOString(), txt: mensaje }].slice(-6);
  rec.espera = null;
  await putChat(env, rec);

  const key = "salida:" + chatId + ":" + Date.now(), x = { to, texto, chatId, at: Date.now(), gaby: rec.gaby };
  await env.CHATS.put(key, JSON.stringify(x), { expirationTtl: 86400 * 2 });
  if (!horaDeTextos()) return json({ ok: true, cuando: "8am", texto });
  const ok = await mandarSalida(env, key, x);
  return json({ ok, texto }, ok ? 200 : 502);
}

export function onRequest() { return json({ ok: false, error: "method_not_allowed" }, 405); }
