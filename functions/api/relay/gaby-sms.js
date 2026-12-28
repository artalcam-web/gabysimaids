// Reportes a Gabby: después de cada llamada de Emma se le manda un SMS con el resultado.
// Protegido con REPORT_TOKEN. Solo manda al número de Gabby, nunca a otro.
import { sendSMS } from "../../../lib/assistant.js";

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
const GABBY = "+12019510175"; // el mismo que está publicado en el sitio

export async function onRequestPost({ request, env }) {
  const t = request.headers.get("x-report-token") || "";
  if (!env.REPORT_TOKEN || t.length !== env.REPORT_TOKEN.length || t !== env.REPORT_TOKEN) return json({ error: "forbidden" }, 403);
  let b = {};
  try { b = await request.json(); } catch {}
  let text = String(b.text || "").trim();
  if (!text) return json({ error: "empty" }, 400);
  if (text.length > 600) text = text.slice(0, 597) + "...";
  const ok = await sendSMS(env, GABBY, text);
  return json({ ok }, ok ? 200 : 502);
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
