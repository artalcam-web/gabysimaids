// Llamadas entrantes al número de Twilio: se registran en Retell y Twilio marca
// al agente (Andrea) por SIP. Configurar en Twilio "A call comes in" (POST) a
// https://gabbysmaids.com/api/twilio/voice
// Requiere RETELL_API_KEY y RETELL_AGENT_ID (ya existen). Opcional: TWILIO_AUTH_TOKEN.
import { xml, checkTwilio } from "../../../lib/twilio.js";

const sorry = `<Response><Say voice="Polly.Joanna" language="en-US">Thank you for calling Gabby's Maids. Please send us a text message at this number and we will help you right away.</Say><Say voice="Polly.Mia" language="es-MX">Gracias por llamar a Gabby's Maids. Envíenos un mensaje de texto a este número y le atendemos de inmediato.</Say></Response>`;

export async function onRequestPost({ request, env }) {
  const p = await checkTwilio(request, env);
  if (!p) return new Response("forbidden", { status: 403 });
  const callSid = p.CallSid || "";
  if (!env.RETELL_API_KEY || !env.RETELL_AGENT_ID || !callSid) return xml(sorry);

  // Twilio puede repetir el webhook: reutilizar el registro si ya existe.
  let callId = env.CHATS ? await env.CHATS.get("twsid:" + callSid) : null;
  if (!callId) {
    try {
      const r = await fetch("https://api.retellai.com/v2/register-phone-call", {
        method: "POST",
        headers: { authorization: "Bearer " + env.RETELL_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({
          agent_id: env.RETELL_AGENT_ID,
          from_number: p.From || undefined,
          to_number: p.To || undefined,
          direction: "inbound",
          metadata: { twilio_call_sid: callSid },
          retell_llm_dynamic_variables: { call_type: "inbound" },
        }),
      });
      if (!r.ok) return xml(sorry);
      callId = (await r.json()).call_id;
    } catch { return xml(sorry); }
    if (!callId) return xml(sorry);
    if (env.CHATS) {
      const opt = { expirationTtl: 86400 };
      await env.CHATS.put("twsid:" + callSid, callId, opt);
      await env.CHATS.put("retellcall:" + callId, JSON.stringify({ sid: callSid, from: p.From || "", to: p.To || "" }), opt);
    }
  }
  return xml(`<Response><Dial answerOnBridge="true"><Sip>sip:${callId}@sip.retellai.com</Sip></Dial><Play>https://gabbysmaids.com/audio/pausa-1500.wav</Play><Hangup/></Response>`);
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
