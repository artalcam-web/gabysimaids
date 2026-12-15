// Twilio llama aquí cuando el cliente contesta una llamada de regreso ("Te llamamos").
// Si contestó una persona, se registra la llamada en Retell (Andrea) con lo que ya sabemos
// del cliente y su saludo a la medida, y Twilio la conecta por SIP.
// Si contestó el buzón, deja un recado corto (solo la primera vez) y cuelga; se reintenta luego.
import { xml, esc, checkTwilio } from "../../../lib/twilio.js";
import { openingLine, dynamicVars, saveCallback } from "../../../lib/callback.js";

const API = "https://api.retellai.com";

function voicemail(rec) {
  const name = esc(String(rec.name || "").split(/\s+/)[0] || "");
  return rec.lang === "es"
    ? `<Response><Pause length="1"/><Say voice="Polly.Mia" language="es-MX">Hola ${name}, le llamamos de Gabby's Maids porque nos pidió en nuestra página que le llamáramos. Le volvemos a intentar más tarde, o si gusta llámenos o mándenos un mensaje a este número. ¡Gracias!</Say><Hangup/></Response>`
    : `<Response><Pause length="1"/><Say voice="Polly.Joanna" language="en-US">Hi ${name}, this is Gabby's Maids returning your call request from our website. We will try you again later, or feel free to call or text us back at this number. Thank you!</Say><Hangup/></Response>`;
}

export async function onRequestPost({ request, env }) {
  const p = await checkTwilio(request, env);
  if (!p) return new Response("forbidden", { status: 403 });
  const key = new URL(request.url).searchParams.get("q") || "";
  const rec = key.startsWith("callback:") && env.CHATS ? await env.CHATS.get(key, "json") : null;
  const callSid = p.CallSid || "";
  if (!rec || !callSid || !env.RETELL_API_KEY || !env.RETELL_AGENT_ID) return xml("<Response><Hangup/></Response>");

  const answeredBy = p.AnsweredBy || "";
  if (/^machine|^fax/.test(answeredBy)) {
    rec.answered_by = answeredBy;
    await saveCallback(env, key, rec);
    return xml(rec.attempts === 1 && !/^fax/.test(answeredBy) ? voicemail(rec) : "<Response><Hangup/></Response>");
  }

  let callId = await env.CHATS.get("twsid:" + callSid);
  if (!callId) {
    const now = new Date();
    const base = {
      agent_id: env.RETELL_AGENT_ID,
      from_number: p.From || env.TWILIO_FROM || "+15512840449",
      to_number: p.To || undefined,
      direction: "outbound",
      metadata: { twilio_call_sid: callSid, callback_key: key },
      retell_llm_dynamic_variables: dynamicVars(rec, now),
    };
    const reg = (body) => fetch(API + "/v2/register-phone-call", {
      method: "POST",
      headers: { authorization: "Bearer " + env.RETELL_API_KEY, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    try {
      let r = await reg({ ...base, agent_override: { retell_llm: { start_speaker: "agent", begin_message: openingLine(rec, now) } } });
      if (!r.ok) { rec.override_error = (await r.text()).slice(0, 300); r = await reg(base); }
      if (!r.ok) throw new Error("register " + r.status);
      callId = (await r.json()).call_id;
    } catch (e) {
      rec.retell_error = String(e.message || e).slice(0, 200);
      await saveCallback(env, key, rec);
      return xml("<Response><Hangup/></Response>");
    }
    const opt = { expirationTtl: 86400 };
    await env.CHATS.put("twsid:" + callSid, callId, opt);
    // "from" = el cliente (así lo usa send_booking_link para mandarle la liga).
    await env.CHATS.put("retellcall:" + callId, JSON.stringify({ sid: callSid, from: p.To || "", to: p.From || "", direction: "outbound", callback_key: key }), opt);
    rec.retell_call_id = callId;
    rec.answered_by = answeredBy || "human";
    await saveCallback(env, key, rec);
  }
  return xml(`<Response><Dial answerOnBridge="true"><Sip>sip:${callId}@sip.retellai.com</Sip></Dial><Play>https://gabbysmaids.com/audio/pausa-1500.wav</Play><Hangup/></Response>`);
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
