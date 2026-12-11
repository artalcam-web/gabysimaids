// Estado de los avisos por correo (sin datos de clientes).
// GET https://gabbysmaids.com/api/health/mail
export async function onRequestGet({ env }) {
  let last = null;
  if (env.CHATS) { try { last = await env.CHATS.get("diag:mail", "json"); } catch {} }
  const to = (env.NOTIFY_EMAIL || "gabrielaeuceda43@gmail.com").split(",").map((x) => x.trim()).filter(Boolean)
    .map((e) => e.replace(/^(.{2}).*(@.*)$/, "$1***$2"));
  return new Response(JSON.stringify({ mailer_bound: !!env.MAILER, storage_bound: !!env.CHATS, notify_to: to, last_send: last }), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
