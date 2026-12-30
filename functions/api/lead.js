// Contactos de los formularios de Facebook. Los manda Make en cuanto alguien llena el formulario.
// Solo acepta los formularios de KV "config:leads", una vez por contacto y con tope diario (ver lib/lead.js).
import { recibir, avanzar, avisar } from "../../lib/lead.js";
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json" } });

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.CHATS) return json({ ok: false }, 503);
  let b;
  try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const { status, out, r } = await recibir(env, b);
  if (r) waitUntil((async () => { await avanzar(env, r); await avisar(env, r); })());
  return json(out, status);
}
export function onRequest() { return json({ ok: false }, 405); }
