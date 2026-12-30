// Contactos de los formularios de Facebook (Make los manda a /api/lead).
// 1. Emma les manda el primer mensaje de texto, solo si marcaron la casilla de textos y de 8 AM a 9 PM de New Jersey.
// 2. El contacto pasa a Salyum, siempre sin llamada: Emma ya no le marca a nadie, todo es por texto (30-dic-2026).
// Lo que queda pendiente (de noche) lo termina el cron de cada 5 min (api/callback/dispatch).
// Formularios aceptados y teléfonos de prueba: KV "config:leads" = { forms: { "<id>": "<nombre>" }, test: ["+1..."], max: 80 }
import { sendSMS, appendMessage, humanActive, notifyWhatsApp } from "./assistant.js";
import { novedad, anotar } from "./gaby.js";
import { etParts } from "./callback.js";

const REPETIDO_S = 3 * 86400;
export const TEXTO_LLAMADAS = "Call me. I agree that Gabby's Maids may call me at the number above about its services, offers and appointments, including with automated technology and an artificial (AI) voice. Calls may be recorded.";

export const si = (v) => v === true || v === 1 || /^(1|true|yes|on)$/i.test(String(v ?? "").trim());
const limpio = (v, n) => String(v ?? "").replace(/_/g, " ").replace(/[\r\n[\]|{}<>]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, n);

// Teléfono de Estados Unidos o Canadá en formato +1XXXXXXXXXX, o "" si no sirve.
export function telUS(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (d.length === 11 && d[0] === "1") d = d.slice(1);
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? "+1" + d : "";
}
// Solo el primer nombre y solo letras: este texto sale de nuestro número.
export function primerNombre(v) {
  const n = (limpio(v, 60).split(" ")[0] || "").replace(/[^\p{L}'-]/gu, "").slice(0, 20);
  return n.length > 1 ? n[0].toUpperCase() + n.slice(1) : "";
}
// Cotización según el tamaño que escogió en el formulario. Mismos precios que lib/emma.js y Emma por teléfono (Salyum).
const PRECIOS = [
  { si: /studio|1 bedroom, 1 bath/i, casa: "", precio: "$99 total", tiempo: "1 hour", es: "1 hora, $99 total" },
  { si: /^1 bedroom/i, casa: "your 1 bedroom with more than 1 bath", precio: "$150 total", tiempo: "an hour and a half", es: "1 hora y media, $150 total" },
  { si: /^2 bedrooms?, 2/i, casa: "your 2 bedrooms and 2 baths", precio: "$200 total", tiempo: "2 hours", es: "2 horas, $200 total" },
  { si: /^2 bedroom/i, casa: "your 2 bedrooms", precio: "$150 total", tiempo: "an hour and a half", es: "1 hora y media, $150 total" },
  { si: /^3 bedrooms?, 1 bath/i, casa: "your 3 bedrooms", precio: "$200 total", tiempo: "2 hours", es: "2 horas, $200 total" },
  { si: /^3 bedroom/i, casa: "your 3 bedrooms", precio: "from $200 total", tiempo: "2 hours", es: "desde $200 total por 2 horas; Gabby confirma el precio", nota: " Gabby confirms the final price." },
  { si: /^4/i, casa: "your home", precio: "from $200 total", tiempo: "2 hours", es: "desde $200 total por 2 horas; Gabby confirma el precio", nota: " Gabby confirms the final price." },
];
export const cotizar = (size) => PRECIOS.find((p) => p.si.test(String(size || "").trim())) || null;
export function primerTexto(nombre, size = "", city = "") {
  const c = cotizar(size), lejos = /somewhere else/i.test(city);
  const oferta = !c ? "Thanks for asking about our $99 Apartment Refresh!"
    : !c.casa ? `Your place is ${c.precio}: two cleaners for ${c.tiempo}, kitchen, bathroom and floors, supplies included.`
      : `The $99 special is for 1 bed, 1 bath, but we can do ${c.casa} for a little more: ${c.precio}, two cleaners for ${c.tiempo}.${c.nota || ""}`;
  return `Hi${nombre ? " " + nombre : ""}, it's Emma from Gabby's Maids. ${oferta} ` +
    (lejos ? "What's your ZIP code?" : "What day works for you?") + " Reply STOP to opt out.";
}
export const horarioTextos = (ms) => { const h = etParts(new Date(ms)).h; return h >= 8 && h < 21; };

// Make usa la misma estructura que manda a Salyum: source = id del formulario, page = id del contacto,
// message = "ciudad | casa | cuándo", consent = { calls, texts }.
export function leerLead(b) {
  const [city, size, when] = String(b?.message || "").split("|");
  return {
    form: String(b?.source || "").replace(/\D/g, "").slice(0, 25), id: String(b?.page || "").replace(/\D/g, "").slice(0, 25),
    name: limpio(b?.name, 80), tel: telUS(b?.phone), city: limpio(city, 60), size: limpio(size, 80), when: limpio(when, 80),
    calls: si(b?.consent?.calls), texts: si(b?.consent?.texts),
  };
}
const datos = (r) => [r.city && `Ciudad: ${r.city}`, r.size && `Casa: ${r.size}`, r.when && `Cuándo: ${r.when}`, cotizar(r.size) && `Cotización: ${cotizar(r.size).es}`].filter(Boolean).join(". ");

export async function guardar(env, r) {
  await env.CHATS.put("lead:" + r.id, JSON.stringify(r), { expirationTtl: 86400 * 90, metadata: { sms: r.sms, salyum: r.salyum, at: r.at } });
}

async function aSalyum(env, r) {
  if (!env.SALYUM_FORM_KEY) return false;
  try {
    const res = await fetch("https://salyum.com/webhook/formulario/gabbysmaids", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { origin: "https://gabbysmaids.com", "x-salyum-form-key": env.SALYUM_FORM_KEY, "content-type": "application/json" },
      body: JSON.stringify({ name: r.name || "Cliente de Facebook", phone: r.tel, lang: "en", city: r.city, source: "Facebook", page: "Facebook: " + r.formName,
        message: datos(r) + ". Se atiende por mensaje de texto, sin llamada.",
        consent: { calls: false, texts: r.texts, text: TEXTO_LLAMADAS } }),
    });
    return res.ok;
  } catch { return false; }
}

// Avanza lo que ya toque. Se guarda ANTES de mandar, para no mandar dos veces.
export async function avanzar(env, r, ahora = Date.now()) {
  const chatId = "sms" + r.tel.slice(1);
  if (r.sms === "pending" && (r.test || horarioTextos(ahora))) {
    r.sms = "sending"; await guardar(env, r);
    const texto = primerTexto(primerNombre(r.name), r.size, r.city);
    const ok = await sendSMS(env, r.tel, texto);
    r.sms = ok ? "sent" : "error"; r.sms_at = ahora;
    if (ok) await appendMessage(env, chatId, { role: "assistant", content: texto }, { from: r.tel, channel: "sms", lang: "en" });
    await guardar(env, r);
  }
  const listo = r.sms !== "pending" && r.sms !== "sending";
  if (r.salyum === "pending" && listo) {
    const ok = await aSalyum(env, r);
    r.intentos = (r.intentos || 0) + 1;
    r.salyum = ok ? "sent" : r.intentos >= 6 ? "error" : "pending";
    await guardar(env, r);
    if (r.salyum === "error") await novedad(env, { texto: `No pude pasar a la agenda a ${r.name || "un cliente"}, que llenó el formulario de Facebook. ${datos(r)}.`, clave: chatId, tel: r.tel.slice(1) });
  }
  return r;
}

export async function recibir(env, body, ahora = Date.now()) {
  const cfg = (await env.CHATS.get("config:leads", "json")) || {};
  const l = leerLead(body);
  if (!l.form || !l.id || !cfg.forms?.[l.form]) return { status: 403, out: { ok: false, error: "form" } };
  if (/test lead/i.test(String(body.phone || "")) || !l.tel) return { status: 200, out: { ok: true, sin_telefono: true } };
  if (await env.CHATS.get("lead:" + l.id)) return { status: 200, out: { ok: true, repetido: true } };
  const test = (cfg.test || []).includes(l.tel);
  const dia = "leadcount:" + new Date(ahora).toISOString().slice(0, 10);
  const n = Number(await env.CHATS.get(dia)) || 0;
  if (n >= (cfg.max || 80)) return { status: 429, out: { ok: false } };
  await env.CHATS.put(dia, String(n + 1), { expirationTtl: 86400 * 3 });
  const telKey = "leadtel:" + l.tel;
  const yaVino = !test && (await env.CHATS.get(telKey));
  await env.CHATS.put(telKey, "1", { expirationTtl: REPETIDO_S });
  const chatId = "sms" + l.tel.slice(1);
  let chat = null;
  try { chat = await env.CHATS.get("chat:" + chatId, "json"); } catch {}
  const platicando = !test && (humanActive(chat) || (chat && ahora - Date.parse(chat.updated) < 86400000));
  const r = { ...l, formName: cfg.forms[l.form], at: ahora, test, sms: !l.texts ? "no" : yaVino || platicando ? "ya" : "pending", salyum: "pending" };
  await guardar(env, r);
  await appendMessage(env, chatId, { role: "user", content: `(Facebook form) My name is ${l.name || "not given"}.${l.city ? ` City: ${l.city}.` : ""}${l.size ? ` Home: ${l.size}.` : ""}${l.when ? ` When: ${l.when}.` : ""}` }, { from: l.tel, channel: "sms", lang: "en" });
  return { status: 200, out: { ok: true }, r };
}

export async function avisar(env, r, ahora = Date.now()) {
  if (r.test) return;      // las pruebas no molestan a Gabby
  const que = r.sms === "sent" ? "Emma ya le mandó el primer mensaje de texto." : r.sms === "pending" ? "Emma le escribe a las 8 de la mañana."
    : r.sms === "ya" ? "Ya había una plática con esta persona por texto." : r.sms === "error" ? "No le pude mandar el mensaje: contáctale tú, por favor." : "No aceptó mensajes de texto: contáctale tú, por favor.";
  // KV config:leads "callar" (fecha ISO): hasta esa hora no se le avisa de inmediato; queda junto en el aviso de cada 5 min.
  const cfg = (await env.CHATS.get("config:leads", "json")) || {};
  if (ahora < (Date.parse(cfg.callar || "") || 0)) {
    await novedad(env, { texto: `${r.name || "Alguien"} llenó el formulario de Facebook del especial de 99. ${datos(r)}. ${que}`, clave: "sms" + r.tel.slice(1), tel: r.tel.slice(1) });
    return;
  }
  const av = `Cliente nuevo de Facebook: ${r.name || "sin nombre"}\nTel: ${r.tel}\n${datos(r)}\n${que}${["sent", "ya"].includes(r.sms) ? "\nSi quieres que le diga algo, contéstame aquí." : ""}`;
  await notifyWhatsApp(env, av);
  await anotar(env, "emma", av, [r.tel]);
}

// Cron: termina los pendientes.
export async function pendientes(env, ahora = Date.now()) {
  const list = await env.CHATS.list({ prefix: "lead:", limit: 1000 });
  let n = 0;
  for (const k of list.keys) {
    if (k.metadata?.sms !== "pending" && k.metadata?.salyum !== "pending") continue;
    const r = await env.CHATS.get(k.name, "json");
    if (!r) continue;
    // Se quedó a medias al mandar el texto: no se repite, se sigue con lo demás.
    if (r.sms === "sending" && ahora - r.at > 10 * 60000) { r.sms = "error"; r.sms_at = ahora; }
    await avanzar(env, r, ahora);
    if (++n >= 15) break;
  }
  return n;
}
