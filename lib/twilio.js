// Utilidades de Twilio compartidas por las funciones del sitio.
export const xml = (body) =>
  new Response(body, { headers: { "content-type": "text/xml; charset=utf-8" } });
export const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function readForm(request) {
  const form = await request.formData();
  const params = {};
  for (const [k, v] of form.entries()) params[k] = String(v);
  return params;
}

// Valida la firma X-Twilio-Signature (solo si TWILIO_AUTH_TOKEN está configurado).
export async function validSignature(request, params, token) {
  const sig = request.headers.get("x-twilio-signature") || "";
  const data = request.url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(token), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const b64 = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return b64 === sig;
}

export async function checkTwilio(request, env) {
  const params = await readForm(request);
  if (env.TWILIO_AUTH_TOKEN && !(await validSignature(request, params, env.TWILIO_AUTH_TOKEN))) return null;
  return params;
}

// A quién se transfiere: inglés → dueño, español → Gabby. El otro es respaldo.
export function transferTargets(env, lang) {
  const en = env.TRANSFER_EN || "+526641846098";
  const es = env.TRANSFER_ES || "+12019510175";
  return lang === "en" ? [en, es] : [es, en];
}

// TwiML que marca a una persona; si no contesta, sigue en /api/twilio/after-dial.
export function dialTwiml(origin, callerId, target, lang, stage) {
  const say = lang === "en"
    ? "One moment please, connecting you with our team."
    : "Un momento por favor, le comunico con nuestro equipo.";
  const voice = lang === "en" ? "Polly.Joanna" : "Polly.Mia";
  const langAttr = lang === "en" ? "en-US" : "es-MX";
  const action = `${origin}/api/twilio/after-dial?lang=${lang}&amp;stage=${stage}`;
  return `<Response>${stage === 1 ? `<Say voice="${voice}" language="${langAttr}">${say}</Say>` : ""}<Dial callerId="${esc(callerId)}" timeout="25" answerOnBridge="true" action="${action}">${esc(target)}</Dial></Response>`;
}
