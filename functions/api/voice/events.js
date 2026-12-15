// Webhook de Retell (eventos de llamada). Cuando termina y se analiza una llamada,
// avisa a Gabby (SMS + correo) con el resumen. Si el cliente quería apartar y no se le
// mandó la liga durante la llamada, se la manda por SMS.
// Por seguridad no se confía en el cuerpo: se vuelve a pedir la llamada a Retell con nuestra clave.
import { notifyWhatsApp, sendSMS, depositLink } from "../../../lib/assistant.js";
import { coachCall } from "../../../lib/coach.js";

const ok = () => new Response("ok");

async function getCall(env, id) {
  const r = await fetch("https://api.retellai.com/v2/get-call/" + encodeURIComponent(id), {
    headers: { authorization: "Bearer " + env.RETELL_API_KEY },
  });
  return r.ok ? r.json() : null;
}

function wantsToBook(c) {
  const t = ((c.call_analysis && c.call_analysis.call_summary) || "") + " " + (c.transcript || "");
  return /(apartar|agendar|reservar|cita|book|booking|appointment|schedule|deposit|anticipo)/i.test(t);
}

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try { body = await request.json(); } catch { return ok(); }
  const id = body.call && body.call.call_id;
  if (!id || !env.RETELL_API_KEY || !env.CHATS) return ok();

  // Llamada que empieza: avisar al equipo por SMS para que pueda seguirla en vivo
  // y mandarle instrucciones escritas a Andrea contestando el mensaje.
  if (body.event === "call_started") {
    if (await env.CHATS.get("callstarted:" + id)) return ok();
    waitUntil((async () => {
      const c = await getCall(env, id);
      if (!c || c.agent_id !== env.RETELL_AGENT_ID) return;
      await env.CHATS.put("callstarted:" + id, "1", { expirationTtl: 86400 });
      await env.CHATS.put("livecall", JSON.stringify({ id, from: c.from_number || "", at: Date.now() }), { expirationTtl: 3600 });
      const team = (env.NOTIFY_SMS || "+526646423088,+12019510175").split(",").map((x) => x.trim()).filter(Boolean);
      const out = c.direction === "outbound";
      const who = out ? c.to_number : c.from_number;
      const msg = `📞 ${out ? "Andrea le está regresando la llamada a" : "Andrea está atendiendo una llamada de"} ${who || "número oculto"}.\nEscúchala en vivo: dashboard.retellai.com → Live Monitoring.\nPara darle una instrucción a Andrea (el cliente no la oye), contesta este mensaje empezando con ANDREA, por ejemplo: ANDREA ofrécele 10% de descuento.`;
      await Promise.all(team.filter((t) => t !== who).map((t) => sendSMS(env, t, msg)));
    })());
    return ok();
  }
  if (body.event === "call_ended") {
    try { const lc = await env.CHATS.get("livecall", "json"); if (lc && lc.id === id) await env.CHATS.delete("livecall"); } catch {}
    return ok();
  }
  if (body.event !== "call_analyzed") return ok();
  if (await env.CHATS.get("callnotified:" + id)) return ok();

  waitUntil((async () => {
    const c = await getCall(env, id);
    if (!c || c.agent_id !== env.RETELL_AGENT_ID) return;
    await env.CHATS.put("callnotified:" + id, "1", { expirationTtl: 86400 * 7 });
    const from = (c.direction === "outbound" ? c.to_number : c.from_number) || "";
    const secs = Math.round((c.duration_ms || ((c.end_timestamp || 0) - (c.start_timestamp || 0))) / 1000);
    const summary = (c.call_analysis && c.call_analysis.call_summary) || "";
    let linkNote = (await env.CHATS.get("linksent:" + id)) ? "Se le mandó la liga de anticipo por SMS durante la llamada." : "";
    if (false && !linkNote) { // Ya no se manda sola al colgar: primero se ofrece Zelle y la liga solo si piden tarjeta.
      const en = /\b(the|and|cleaning|please|thank)\b/i.test(c.transcript || "") && !/\b(limpieza|gracias|por favor)\b/i.test(c.transcript || "");
      const link = depositLink(env, "call" + from.replace(/\D/g, ""));
      const msg = en
        ? `Thanks for calling Gabby's Maids! To book your cleaning, pay the $50 deposit here (it is deducted from your total): ${link}`
        : `¡Gracias por llamar a Gabby's Maids! Para apartar tu limpieza paga aquí el anticipo de $50 (se descuenta del total): ${link}`;
      if (await sendSMS(env, from, msg)) {
        await env.CHATS.put("linksent:" + id, "1", { expirationTtl: 86400 * 3 });
        linkNote = "Se le mandó la liga de anticipo por SMS al terminar la llamada.";
      }
    }
    let coach = "";
    try { coach = await coachCall(env, c.transcript); } catch {}
    if (coach) { try { await env.CHATS.put("coach:" + id, JSON.stringify({ at: Date.now(), from, coach }), { expirationTtl: 86400 * 90 }); } catch {} }
    const mins = Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0");
    await notifyWhatsApp(env, `📞 ${c.direction === "outbound" ? "Llamada de regreso terminada" : "Llamada terminada"} – ${from || "número oculto"} (${mins} min)\n\n${summary || "Sin resumen."}${linkNote ? "\n\n" + linkNote : ""}${coach ? "\n\n🎯 Opinión de venta:\n" + coach : ""}\n\nVer en: gabbysmaids.com/admin`);
  })());
  return ok();
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
