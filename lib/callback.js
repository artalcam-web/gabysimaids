// "Te llamamos" → Andrea le regresa la llamada al cliente (llamada de venta).
// La solicitud se guarda en KV como "callback:<fecha>" (lo que ya ve el panel) y se le agrega
// el estado de la llamada: pending → dialing → done / retry / gave_up.
// Un Worker con cron (gabbys-cron) llama cada 5 min a /api/callback/dispatch, que marca a los
// que ya les toca, siempre dentro del horario del negocio (hora de New Jersey).
import { getVoicePrompt, stripMaster, pushVoicePrompt } from "./retell.js";
import { DEFAULT_MASTER, getPromptConfig, notifyWhatsApp } from "./assistant.js";

export const TZ = "America/New_York";
export const MAX_ATTEMPTS = 3;
const RETRY_MS = 2 * 3600 * 1000;

// Horario en que se puede marcar (hora de NJ). dow: 0 = domingo. Último inicio 15 min antes de cerrar.
const HOURS = { 1: [8, 17], 2: [8, 17], 3: [8, 17], 4: [8, 17], 5: [8, 17], 6: [8, 12] };
// Ventana que pidió el cliente, en horas de NJ.
const WINDOWS = { "lo antes posible": [0, 24], "mañana": [8, 12], "tarde": [12, 17], "noche": [15, 24] };

const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short",
});
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function etParts(date) {
  const p = {};
  for (const x of fmt.formatToParts(date)) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, s: +p.second, dow: DOW[p.weekday] };
}
function offsetMs(date) {
  const p = etParts(date);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - Math.floor(date.getTime() / 1000) * 1000;
}
// Fecha real (UTC) de una hora local de NJ.
export function etDate(y, m, d, h, min = 0) {
  const guess = Date.UTC(y, m - 1, d, h, min);
  return new Date(guess - offsetMs(new Date(guess - offsetMs(new Date(guess)))));
}

// Siguiente momento permitido para marcar, desde `from`, respetando horario y lo que pidió el cliente.
export function nextSlot(when, from = new Date()) {
  const [wa, wb] = WINDOWS[when] || WINDOWS["lo antes posible"];
  for (let i = 0; i < 9; i++) {
    const day = etParts(new Date(from.getTime() + i * 86400000));
    const h = HOURS[day.dow];
    if (!h) continue;
    const a = Math.max(h[0], wa), b = Math.min(h[1], wb);
    if (a >= b) continue;
    const open = etDate(day.y, day.m, day.d, a);
    const lastStart = etDate(day.y, day.m, day.d, b).getTime() - 15 * 60000;
    if (i === 0 && from.getTime() > lastStart) continue;
    return new Date(Math.max(open.getTime(), from.getTime()));
  }
  return new Date(from.getTime() + 86400000);
}

export function openNow(now = new Date()) {
  return nextSlot("lo antes posible", now).getTime() <= now.getTime() + 60000;
}

// "anoche a las 9:56 p. m." / "last night at 9:56 PM", relativo a cuándo se le llama.
export function describeRequest(atIso, lang, now = new Date()) {
  const at = etParts(new Date(atIso)), n = etParts(now);
  const days = Math.round((Date.UTC(n.y, n.m - 1, n.d) - Date.UTC(at.y, at.m - 1, at.d)) / 86400000);
  const h12 = at.h % 12 || 12, mm = String(at.min).padStart(2, "0");
  const es = lang === "es";
  const time = es ? `${h12}:${mm} ${at.h < 12 ? "de la mañana" : at.h < 19 ? "de la tarde" : "de la noche"}` : `${h12}:${mm} ${at.h < 12 ? "AM" : "PM"}`;
  const wd = (es ? ["el domingo", "el lunes", "el martes", "el miércoles", "el jueves", "el viernes", "el sábado"]
                 : ["on Sunday", "on Monday", "on Tuesday", "on Wednesday", "on Thursday", "on Friday", "on Saturday"])[at.dow];
  let day;
  if (days <= 0) day = es ? "hoy" : "today";
  else if (days === 1) day = at.h >= 18 ? (es ? "anoche" : "last night") : (es ? "ayer" : "yesterday");
  else day = wd;
  const t = es && day === "anoche" ? time.replace(" de la noche", "") : time;
  return `${day} ${es ? "a las" : "at"} ${t}`;
}

const WHEN_EN = { "lo antes posible": "as soon as possible", "mañana": "in the morning", "tarde": "in the afternoon", "noche": "in the evening" };

export function openingLine(rec, now = new Date()) {
  const name = String(rec.name || "").trim().split(/\s+/)[0] || "";
  const req = describeRequest(rec.at, rec.lang, now);
  if (rec.lang === "es") {
    const pedido = rec.when === "lo antes posible" ? "que le llamáramos lo antes posible" : `que le llamáramos en la ${rec.when}`;
    return `Hola${name ? ", ¿hablo con " + name + "?" : "."} Habla Andrea, de Gabby's Maids. Disculpe la espera: usted nos pidió en nuestra página ${pedido}, ${req}. ¿Tiene un par de minutos para platicar ahorita?`;
  }
  return `Hi${name ? ", is this " + name + "?" : "!"} This is Andrea from Gabby's Maids. Sorry for the wait: you asked on our website for us to call you ${WHEN_EN[rec.when] || "as soon as possible"}, ${req}. Do you have a couple of minutes to talk right now?`;
}

export function dynamicVars(rec, now = new Date()) {
  return {
    call_type: "callback",
    preferred_language: rec.lang === "es" ? "Spanish" : "English",
    customer_name: String(rec.name || ""),
    customer_phone: String(rec.phone || ""),
    requested_at: describeRequest(rec.at, rec.lang, now),
    requested_window: rec.lang === "es" ? rec.when : (WHEN_EN[rec.when] || rec.when),
  };
}

export function e164(phone) {
  const d = String(phone || "").replace(/\D/g, "");
  if (d.length === 10) return "+1" + d;
  if (d.length === 11 && d.startsWith("1")) return "+" + d;
  return "+" + d;
}

// Texto corto para el panel.
export function statusLabel(rec) {
  const at = (iso) => {
    const p = etParts(new Date(iso));
    return `${["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][p.dow]} ${p.d}/${p.m} ${p.h % 12 || 12}:${String(p.min).padStart(2, "0")} ${p.h < 12 ? "am" : "pm"} NJ`;
  };
  switch (rec.status) {
    case "team": return "Llámenle ustedes (Andrea no marca)";
    case "pending": return "Andrea llama: " + at(rec.due);
    case "retry": return `No contestó (${rec.attempts}/${MAX_ATTEMPTS}); reintento ${at(rec.due)}`;
    case "dialing": return "Andrea está marcando…";
    case "done": return "Andrea habló con el cliente";
    case "gave_up": return `No contestó tras ${rec.attempts} intentos`;
    default: return "";
  }
}

export async function saveCallback(env, key, rec) {
  rec.call_status = statusLabel(rec);
  await env.CHATS.put(key, JSON.stringify(rec), {
    metadata: { at: rec.at, lang: rec.lang, name: rec.name, phone: rec.phone, when: rec.when, status: rec.status || "", due: rec.due || "", call_status: rec.call_status },
  });
}

// Cuando no se logró hablar con el cliente: reintentar o rendirse y avisar al equipo.
export async function markNotReached(env, key, rec, why) {
  rec.last_result = why;
  if ((rec.attempts || 0) >= MAX_ATTEMPTS) {
    rec.status = "gave_up";
    await saveCallback(env, key, rec);
    await notifyWhatsApp(env, `📵 Andrea no pudo hablar con ${rec.name} (${rec.phone}) tras ${rec.attempts} intentos (pidió llamada ${describeRequest(rec.at, "es")}). Llámenle ustedes.`);
    return;
  }
  rec.status = "retry";
  rec.due = nextSlot(rec.when, new Date(Date.now() + RETRY_MS)).toISOString();
  await saveCallback(env, key, rec);
}

// Regla del prompt de Andrea para las llamadas de regreso. Se agrega una sola vez a sus reglas de voz.
export const CALLBACK_RULE_TAG = "Llamadas de regreso (call_type callback):";
export const CALLBACK_VOICE_RULE = `${CALLBACK_RULE_TAG} Esta sección aplica SOLO si el call_type de esta llamada es exactamente "callback". El call_type de esta llamada es: {{call_type}}. Si dice cualquier otra cosa, ignora esta sección por completo: es una llamada normal.
En una llamada de regreso TÚ le estás llamando al cliente, porque dejó sus datos en gabbysmaids.com pidiendo que le llamáramos. Ya sabemos su nombre ({{customer_name}}), su teléfono ({{customer_phone}}, es el número al que le llamaste), cuándo lo pidió ({{requested_at}}) y el horario que pidió ({{requested_window}}). NUNCA le preguntes su nombre ni su número de teléfono. Tu saludo ya se disculpó por la espera y le preguntó si tiene un par de minutos.
1) Si dice que no puede ahorita, pregúntale a qué hora le queda mejor, dile que Gabby le llama a esa hora, despídete amable y termina la llamada. Si contesta otra persona, pregunta por {{customer_name}}; si no está, deja recado de que llamó Gabby's Maids, sin dar detalles, y despídete.
2) Si dice que sí, véndele. Pregunta qué tipo de limpieza necesita y para qué es, en qué ciudad o código postal está (confirma que estamos en su zona), cuántas recámaras y baños tiene, y qué día y hora le gustaría. Ofrece el especial vigente, recomienda limpieza profunda para la primera visita y propón agendar. Si duda, resuelve sus dudas con empatía y vuelve a proponer la cita; si de plano no quiere, agradécele y despídete sin presionar de más.
3) Para que Gabby pueda atender la cita, antes de terminar consigue todo esto: dirección completa (calle, número, departamento y código postal), tipo de limpieza, tamaño de la casa, cuántas horas, día y hora, y cómo entrar (si habrá alguien en casa, mascotas, timbre o portero, estacionamiento) y cualquier petición especial. Repíteselo al final para confirmar.
4) Cuando acepte la cita, pide el anticipo siguiendo la regla de la liga de pago del anticipo (primero Zelle; la liga por mensaje solo si quiere pagar con tarjeta). La liga llega a este mismo número al que le llamaste.`;

export async function ensureCallbackRule(env) {
  if (!env.CHATS || !env.RETELL_API_KEY) return "sin configuración";
  if (await env.CHATS.get("config:callback_rule_v1")) return "ya estaba";
  const cfg = await getPromptConfig(env, true);
  let rules = cfg.voice_rules != null ? cfg.voice_rules : stripMaster((await getVoicePrompt(env)).prompt);
  rules = rules.split("\n\n").filter((p) => !p.startsWith(CALLBACK_RULE_TAG)).join("\n\n").trim() + "\n\n" + CALLBACK_VOICE_RULE;
  await pushVoicePrompt(env, rules, cfg.master || DEFAULT_MASTER);
  if (cfg.voice_rules != null) await env.CHATS.put("config:prompt", JSON.stringify({ ...cfg, voice_rules: rules }));
  await env.CHATS.put("config:callback_rule_v1", new Date().toISOString());
  return "agregada";
}

// Regla de pedidos especiales (llevarse sillas, muebles, etc.): nunca decir que no; revisar con Gabby.
export const SPECIAL_RULE_TAG = "Pedidos especiales (llevarse cosas):";
export const SPECIAL_VOICE_RULE = `${SPECIAL_RULE_TAG} Si el cliente pide que nos llevemos algo (sillas, muebles, cajas, basura, etc.) o cualquier cosa fuera de la lista de servicios, NUNCA digas que no se puede. Dile que sí, que con gusto lo revisas con Gabby y ella le confirma si se puede y cuánto cuesta. Pregunta qué es y cuántas piezas, anótalo en la cita y sigue vendiendo la limpieza: usa ese pedido como razón para agendar ya.`;

export const TEAM_RULE_TAG = "Equipo de dos personas:";
export const TEAM_VOICE_RULE = `${TEAM_RULE_TAG} En cada llamada, al dar precio o explicar el servicio, aclara que va un equipo de dos personas (Gabby y su compañera) y que los $99 la hora son por el equipo completo, no por persona; por eso terminan más rápido.`;
export const STYLE_RULE_TAG = "Estilo de llamada:";
export const STYLE_VOICE_RULE = `${STYLE_RULE_TAG} Contesta como una recepcionista en una llamada normal: saludo corto y natural ("Gabby's Maids, buenas tardes, habla Andrea, ¿en qué le ayudo?"), sin sonar a grabación. Al terminar, despídete con calma y calidez (por ejemplo "Que tenga muy buena tarde, hasta luego"), espera a que el cliente se despida también y solo después cuelga; nunca cortes de golpe justo al decir adiós.`;

export async function ensureSpecialRule(env) {
  if (!env.CHATS || !env.RETELL_API_KEY) return "sin configuración";
  if (await env.CHATS.get("config:special_rule_v2")) return "ya estaba";
  const cfg = await getPromptConfig(env, true);
  let rules = cfg.voice_rules != null ? cfg.voice_rules : stripMaster((await getVoicePrompt(env)).prompt);
  const tags = [SPECIAL_RULE_TAG, TEAM_RULE_TAG, STYLE_RULE_TAG];
  rules = rules.split("\n\n").filter((p) => !tags.some((t) => p.startsWith(t))).join("\n\n").trim() + "\n\n" + [SPECIAL_VOICE_RULE, TEAM_VOICE_RULE, STYLE_VOICE_RULE].join("\n\n");
  await pushVoicePrompt(env, rules, cfg.master || DEFAULT_MASTER);
  if (cfg.voice_rules != null) await env.CHATS.put("config:prompt", JSON.stringify({ ...cfg, voice_rules: rules }));
  await env.CHATS.put("config:special_rule_v2", new Date().toISOString());
  return "agregada";
}
