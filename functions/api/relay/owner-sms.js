// Relevo de avisos: otros sitios del dueño (ej. smptijuana.com) mandan aquí un texto
// y este sitio se lo envía por SMS al dueño desde el número de Twilio.
// Protegido con RELAY_TOKEN. Solo manda al número del dueño (OWNER_SMS), nunca a otro.
import { sendSMS } from "../../../lib/assistant.js";

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

export async function onRequestPost({ request, env }) {
  const t = request.headers.get("x-relay-token") || "";
  if (!env.RELAY_TOKEN || t.length !== env.RELAY_TOKEN.length || t !== env.RELAY_TOKEN) return json({ error: "forbidden" }, 403);
  let b = {};
  try { b = await request.json(); } catch {}
  let text = String(b.text || "").trim();
  if (!text) return json({ error: "empty" }, 400);
  if (text.length > 600) text = text.slice(0, 597) + "...";
  const to = (env.OWNER_SMS || "+526646423088").split(",").map((x) => x.trim()).filter(Boolean);
  const res = await Promise.all(to.map((n) => sendSMS(env, n, text)));
  return json({ ok: res.every(Boolean) }, res.every(Boolean) ? 200 : 502);
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
