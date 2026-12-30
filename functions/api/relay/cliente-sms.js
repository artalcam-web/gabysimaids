// Gabby le dijo a Emma por teléfono qué contestarle a un cliente que está por mensaje: aquí se le escribe.
// Salyum (herramienta escribir_cliente) manda { to, mensaje, nombre }; Emma lo redacta en el idioma del cliente.
// Protegido con REPORT_TOKEN. Solo a clientes con los que ya hay una plática por texto (escribieron o aceptaron textos).
import { contestarCliente } from "../../../lib/gaby.js";

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

export async function onRequestPost({ request, env }) {
  const t = request.headers.get("x-report-token") || "";
  if (!env.REPORT_TOKEN || t.length !== env.REPORT_TOKEN.length || t !== env.REPORT_TOKEN) return json({ ok: false, error: "forbidden" }, 403);
  let b = {};
  try { b = await request.json(); } catch {}
  const d = String(b.to || "").replace(/\D/g, "").slice(-10), mensaje = String(b.mensaje || "").replace(/[\r\n"{}[\]]+/g, " ").trim().slice(0, 600);
  if (d.length !== 10 || !mensaje) return json({ ok: false, error: "faltan_datos" }, 400);
  const r = await contestarCliente(env, d, mensaje);
  return json(r, r.ok ? 200 : r.error === "sin_platica" ? 404 : 502);
}

export function onRequest() { return json({ ok: false, error: "method_not_allowed" }, 405); }
