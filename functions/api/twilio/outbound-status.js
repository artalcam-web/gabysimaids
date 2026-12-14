// Estado final de una llamada de regreso (Twilio StatusCallback): si se habló con el cliente
// queda como hecha; si no contestó, buzón u ocupado, se reintenta más tarde (máx. 3 intentos).
import { checkTwilio } from "../../../lib/twilio.js";
import { saveCallback, markNotReached } from "../../../lib/callback.js";

export async function onRequestPost({ request, env }) {
  const p = await checkTwilio(request, env);
  if (!p) return new Response("forbidden", { status: 403 });
  const key = new URL(request.url).searchParams.get("q") || "";
  const rec = key.startsWith("callback:") && env.CHATS ? await env.CHATS.get(key, "json") : null;
  if (!rec || rec.status !== "dialing" || (rec.call_sid && p.CallSid && rec.call_sid !== p.CallSid)) return new Response("ok");
  const st = p.CallStatus || "";
  const machine = /^machine|^fax/.test(p.AnsweredBy || rec.answered_by || "");
  const secs = +(p.CallDuration || 0);
  rec.last_status = st;
  if (st === "completed" && !machine && rec.retell_call_id && secs >= 15) {
    rec.status = "done";
    rec.done_at = new Date().toISOString();
    await saveCallback(env, key, rec);
  } else {
    await markNotReached(env, key, rec, machine ? "buzón de voz" : st === "completed" ? "colgó enseguida" : st || "sin respuesta");
  }
  return new Response("ok");
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
