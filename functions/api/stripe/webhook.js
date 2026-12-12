// Webhook de Stripe: cuando alguien paga el anticipo, avisa a Gabby (SMS + correo)
// y le manda al cliente un SMS de confirmación.
// Requiere STRIPE_WEBHOOK_SECRET (el "secreto de firma" del webhook en Stripe).
import { notifyWhatsApp, sendSMS } from "../../../lib/assistant.js";

const res = (t, s = 200) => new Response(t, { status: s });

async function verify(raw, header, secret) {
  const parts = Object.fromEntries(String(header || "").split(",").map((p) => p.split("=")).filter((p) => p.length === 2).map(([k, v]) => [k, v]));
  const sigs = String(header || "").split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  const t = parts.t;
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(t + "." + raw)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((s) => s.length === hex.length && [...s].every((ch, i) => ch === hex[i]));
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.STRIPE_WEBHOOK_SECRET) return res("not_configured", 503);
  const raw = await request.text();
  if (!(await verify(raw, request.headers.get("stripe-signature"), env.STRIPE_WEBHOOK_SECRET))) return res("bad_signature", 400);
  const ev = JSON.parse(raw);
  if (ev.type !== "checkout.session.completed") return res("ignored");
  const s = ev.data.object || {};
  if (s.payment_status !== "paid") return res("unpaid");
  if (env.CHATS && (await env.CHATS.get("stripe:" + ev.id))) return res("dup");
  if (env.CHATS) await env.CHATS.put("stripe:" + ev.id, "1", { expirationTtl: 86400 * 30 });

  const cd = s.customer_details || {};
  const amount = ((s.amount_total || 0) / 100).toFixed(2) + " " + String(s.currency || "usd").toUpperCase();
  const phone = cd.phone || "";
  const ref = s.client_reference_id || "";
  const origin = ref.startsWith("call") ? "llamada" : ref.startsWith("sms") ? "SMS" : ref.startsWith("wa") ? "WhatsApp" : ref.startsWith("web") ? "chat del sitio" : "liga";
  waitUntil(notifyWhatsApp(env, `💰 Anticipo pagado: ${amount}\nCliente: ${cd.name || "-"}\nTel: ${phone || "-"}\nCorreo: ${cd.email || "-"}\nVino de: ${origin}\n\nConfirmarle día y hora.`));
  if (/^\+\d{10,15}$/.test(phone)) {
    waitUntil(sendSMS(env, phone, `Gabby's Maids: ¡Recibimos tu anticipo de $50! Gabby te escribe pronto para confirmar día y hora. / We got your $50 deposit! Gabby will text you soon to confirm the day and time.`));
  }
  return res("ok");
}

export function onRequest() { return res("method_not_allowed", 405); }
