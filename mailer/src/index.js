// Pequeño Worker para enviar avisos por correo. Solo lo llama el sitio
// gabbys-maids por "service binding" (no tiene URL pública).
import { EmailMessage } from "cloudflare:email";

function mime(from, to, subject, text) {
  const enc = (s) => "=?UTF-8?B?" + btoa(unescape(encodeURIComponent(s))) + "?=";
  const body = btoa(unescape(encodeURIComponent(text))).replace(/.{76}/g, "$&\r\n");
  return [
    `From: Gabby's Maids <${from}>`,
    `To: ${to}`,
    `Subject: ${enc(subject)}`,
    `Message-ID: <${crypto.randomUUID()}@gabbysmaids.com>`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    body,
  ].join("\r\n");
}

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("no", { status: 405 });
    let b;
    try { b = await request.json(); } catch { return new Response("bad", { status: 400 }); }
    const from = "avisos@gabbysmaids.com";
    const list = Array.isArray(b.to) ? b.to : [b.to];
    const results = [];
    for (const to of list.filter(Boolean)) {
      try {
        await env.EMAIL.send(new EmailMessage(from, to, mime(from, to, String(b.subject || "Aviso"), String(b.text || ""))));
        results.push({ to, ok: true });
      } catch (e) {
        results.push({ to, ok: false, error: String(e && e.message || e) });
      }
    }
    return Response.json({ results });
  },
};
