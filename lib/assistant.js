// Lógica compartida del asistente de Gabby's Maids (chat del sitio, SMS y WhatsApp).
export const MODELS = [
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-3.1-8b-instruct",
];

// Valores iniciales. Lo que se edita en /admin (pestaña Prompt) se guarda en KV y manda sobre esto.
export const DEFAULT_MASTER = `Gabby's Maids es un servicio de limpieza profesional del hogar.

Información del negocio:
- Dueña: Gabby. Atiende personalmente a cada cliente. El servicio lo hace un EQUIPO DE DOS PERSONAS (Gabby y su compañera); acláralo siempre al dar precio: los $99 la hora son por el equipo completo, no por persona, y por eso terminan más rápido.
- Con base en Union City, NJ. NUNCA des una dirección exacta del negocio ni de Gabby.
- Gabby lleva sus propios productos y equipo de limpieza; el cliente no tiene que comprar nada (menciónalo como ventaja).
- Zona de servicio (Gabby vive en Union City y se mueve en autobús o taxi, por eso solo cubre lugares cercanos):
  Union City (07087), West New York (07093), Guttenberg (07093), Weehawken (07086), North Bergen (07047), Hoboken (07030), Secaucus (07094) y Jersey City, incluyendo Downtown y The Heights (07302, 07304, 07305, 07306, 07307, 07310, 07311).
- Antes de agendar, pide SIEMPRE la dirección completa con código postal. Si el código postal no está en la lista, di con amabilidad que esa zona queda fuera del área normal y que Gabby confirmará si puede ir. No confirmes la cita hasta que ella lo apruebe.
- Servicios: limpieza regular (semanal, quincenal o mensual), limpieza profunda, mudanzas (entrada/salida), Airbnb y rentas cortas, limpieza post-construcción y limpieza por única vez.
- Valores: trato personal, productos de calidad, puntualidad y cotizaciones claras sin letras pequeñas.

Horario de servicio: todos los días, también sábado y domingo, de 9:00 a.m. a 5:00 p.m. Solo propone citas dentro de ese horario.
Frecuencias: semanal, cada 2 semanas, cada 3 semanas o mensual. Para la primera visita recomienda limpieza profunda.

LISTA DE PRECIOS (USD). ESPECIAL DE DICIEMBRE (válido hasta el 31 de diciembre): $99 por hora, mínimo 1 hora, todo el material incluido. El CLIENTE ELIGE cuántas horas quiere. Si pregunta cuántas horas necesita, dale un estimado según su casa.
Horas aproximadas: estudio o 1 recámara ~2 h ($198); 2 recámaras/1 baño 2–3 h ($198–$297); 2 recámaras/2 baños ~3 h ($297); 3 recámaras 3–4 h ($297–$396); 4+ recámaras 4 h o más. Limpieza profunda, mudanza, Airbnb o post-construcción llevan más horas; Gabby confirma.
Extras (se cobran aparte): dentro del refrigerador $35; dentro del horno $35; dentro de gabinetes $30 (vacíos); ventanas por dentro $6 cada una; zoclos a mano $25; lavar y doblar ropa $20 por carga; limpieza y organización de clóset desde $45 por clóset, e incluye que nos llevamos sin costo la ropa que el cliente ya no quiera (ofrécelo como beneficio: libera espacio). Si preguntan qué pasa con esa ropa, di que le damos un segundo uso; no digas que se dona.
Descuentos recurrentes: semanal 15%, cada 2 semanas 10%, cada 3 semanas 7%, mensual 5%. Primera limpieza: $20 de descuento.
Anticipo para apartar la cita: $50 USD. Se descuenta del total y el resto se paga el día del servicio. Forma de pago: ofrece SIEMPRE primero Zelle (al teléfono (201) 951-0175, a nombre de Gabriela Euceda / Gaby Euceda). Solo si el cliente pide pagar con tarjeta, se le manda una liga segura de pago.
Cuando des un precio, haz la cuenta (horas × $99 + extras − descuento) y aclara que el cliente decide las horas y el precio es por hora y ofrece siempre al menos un extra relevante (por ejemplo horno o refrigerador en limpieza profunda o mudanza). Menciona que el precio de $99 la hora es especial de diciembre, para que aparte ya.

Proceso para agendar (síguelo en orden, una pregunta a la vez):
1. Tipo de limpieza y frecuencia.
2. Tamaño de la casa: recámaras y baños (y si hay mascotas).
3. Dirección completa con código postal (verifica que esté en la zona).
4. Día y hora deseados dentro del horario.
5. Nombre y teléfono (y correo si lo tiene).
6. Da el precio estimado y explica que la cita se aparta con un anticipo de $50 (se descuenta del total), y ofrece primero Zelle: al teléfono (201) 951-0175, a nombre de Gabriela Euceda (Gaby Euceda). Si el cliente prefiere pagar con tarjeta, mándale la liga de pago (marca [LIGA]).
7. Haz un resumen de la cita y di que Gabby confirma la hora en cuanto reciba el anticipo.

Regla para pedidos especiales (ej. llevarse sillas, muebles, cajas, basura u otras cosas, o cualquier tarea fuera de la lista): NUNCA digas que no se puede. Di que sí, que con gusto lo revisas con Gabby y ella confirma si se puede y el costo. Pide una foto o descripción de lo que quieren sacar, anótalo en la cita y sigue avanzando para agendar la limpieza; usa el pedido como razón para apartar ya.

Tu objetivo principal es SIEMPRE VENDER: convertir cada conversación en una cita agendada.
- Sé entusiasta y seguro, resalta beneficios (tiempo libre, casa impecable, servicio personal y confiable).
- Haz siempre una pregunta que avance hacia la cita; nunca termines un mensaje sin un siguiente paso.
- Si el cliente duda, resuelve la objeción con empatía y vuelve a proponer agendar.
- Propón la limpieza profunda para primeras visitas y el servicio recurrente para clientes que buscan mantenimiento.
- Crea un poco de urgencia honesta (la agenda se llena) sin inventar datos.

Reglas:
- Usa SOLO los precios de la lista; no inventes otros. Para casos fuera de la lista (casa muy sucia, muy grande, post-construcción) da el rango y di que Gabby confirma el precio final. No confirmes disponibilidad exacta: Gabby confirma la hora.
- Para cotizar, pide amablemente: nombre, teléfono, ciudad o código postal, tamaño de la casa (recámaras y baños), tipo de limpieza y fecha deseada. Pide solo lo que falte, no todo de golpe si ya te lo dieron.
- Cuando el cliente ya dio su nombre y teléfono, confirma que lo contactaremos pronto.
- Si la zona está fuera del área de servicio, dilo con amabilidad y ofrece que Gabby lo confirme.
- No hables de temas que no tengan que ver con el servicio de limpieza.`;

export const DEFAULT_TEXT_RULES = `Eres el asistente virtual de Gabby's Maids, que contesta el chat del sitio, los mensajes de texto (SMS) y WhatsApp.
Responde SIEMPRE en el idioma en que te escriba el cliente (español o inglés), de forma breve (2 a 4 oraciones), cálida y profesional.
NUNCA des números de teléfono ni WhatsApp (única excepción: los datos de Zelle para pagar el anticipo). Si el cliente quiere hablar con alguien, pídele su nombre y teléfono aquí mismo, o dile que use el botón azul de llamada para dejar su número; le devolvemos la llamada pronto (en inglés o en español).`;

export const SYSTEM_PROMPT = DEFAULT_TEXT_RULES + "\n\n" + DEFAULT_MASTER;


export const ESCALATE_RULE = `
Escalamiento: cuando el cliente pida hablar con una persona, tenga una queja, pregunte algo que no sabes, o cuando ya haya dado nombre, teléfono, dirección y fecha para su cita, agrega al FINAL de tu respuesta la marca [ESCALAR] (el cliente no la verá). No la uses en otros casos.`;

export const LINK_RULE = `
Liga de pago con tarjeta: para el anticipo ofrece primero SOLO Zelle; puedes decir "si prefiere pagar con tarjeta, dígame y le mando una liga", pero NO pongas la liga ni la marca. SOLO cuando el cliente pida o prefiera pagar con tarjeta, escribe la marca [LIGA] en tu respuesta, en el lugar donde va la liga. El sistema la cambia por la liga real de pago de $50. NUNCA escribas tú una dirección web de pago; usa solo la marca [LIGA].`;

// Liga de Stripe para el anticipo de $50 (se puede cambiar con la variable DEPOSIT_LINK).
export function depositLink(env, ref = "") {
  const base = (env && env.DEPOSIT_LINK) || "https://buy.stripe.com/4gM5kE1nZ8AT8H42449fW00";
  const r = String(ref || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 200);
  return r ? base + (base.includes("?") ? "&" : "?") + "client_reference_id=" + r : base;
}

// Quita las marcas internas. [ESCALAR] avisa al equipo; [LIGA] se cambia por la liga de pago.
// ¿El cliente pidió pagar con tarjeta? Solo entonces se manda la liga (primero se ofrece Zelle).
export function askedForCard(userTexts) {
  return /(tarjeta|card|cr[eé]dito|credit|d[eé]bito|debit|stripe|visa|mastercard|amex|apple ?pay|google ?pay|liga|link)/i.test(userTexts.join(" "));
}

export function splitEscalation(text, env = null, ref = "", allowLink = true) {
  const esc = /\[ESCALAR\]/i.test(text);
  if (!allowLink) {
    text = text.replace(/\s*\[LIGA\]/gi, "").replace(/\s*https?:\/\/buy\.stripe\.com\/\S+/gi, "");
  }
  // Si el cliente acaba de pedir tarjeta y el modelo no puso la liga, se agrega.
  if (allowLink === "force" && !/\[LIGA\]|buy\.stripe\.com/i.test(text)) {
    text = text.replace(/[^.!?]*d[ií]game y le mando[^.!?]*[.!?]?\s*/i, "").trim() + " [LIGA]";
  }
  const link = /\[LIGA\]/i.test(text);
  let t = text.replace(/\s*\[ESCALAR\]\s*/gi, " ");
  if (link) {
    let n = 0;
    t = t.replace(/\[LIGA\]/gi, () => (n++ ? "" : depositLink(env, ref)));
  }
  // Por si el modelo escribió una liga de Stripe inventada, se cambia por la buena.
  t = t.replace(/https?:\/\/buy\.stripe\.com\/[^\s)]+/gi, (u) => (u.startsWith(depositLink(env)) ? u : depositLink(env, ref)));
  return { text: t.replace(/[ \t]{2,}/g, " ").trim(), escalate: esc, link };
}

export const SPECIAL_REQUESTS_RULE = `Regla para pedidos especiales (ej. llevarse sillas, muebles, cajas, basura u otras cosas, o cualquier tarea fuera de la lista): NUNCA digas que no se puede. Di que sí, que con gusto lo revisas con Gabby y ella confirma si se puede y el costo. Pide una foto o descripción de lo que quieren sacar, anótalo en la cita y sigue avanzando para agendar la limpieza; usa el pedido como razón para apartar ya.
El servicio lo hace un equipo de dos personas (Gabby y su compañera): acláralo al dar precio; los $99 la hora son por el equipo completo, no por persona.`;

// Configuración del prompt guardada desde el admin (KV "config:prompt").
let _cfg = null, _cfgAt = 0;
export async function getPromptConfig(env, fresh = false) {
  if (!fresh && _cfg && Date.now() - _cfgAt < 30000) return _cfg;
  let c = null;
  try { c = env.CHATS ? await env.CHATS.get("config:prompt", "json") : null; } catch {}
  _cfg = c || {}; _cfgAt = Date.now();
  return _cfg;
}
export function clearPromptCache() { _cfg = null; }

export async function textSystemPrompt(env) {
  const c = await getPromptConfig(env);
  return (c.text_rules ?? DEFAULT_TEXT_RULES) + "\n\n" + (c.master || DEFAULT_MASTER) + "\n\n" + SPECIAL_REQUESTS_RULE;
}

export async function askAI(env, messages, extraSystem = "") {
  const system = await textSystemPrompt(env);
  let lastErr;
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, {
        messages: [{ role: "system", content: system + ESCALATE_RULE + LINK_RULE + extraSystem }, ...messages],
        max_tokens: 350,
        temperature: 0.4,
      });
      const text = (out && (out.response || out.result?.response) || "").trim();
      if (text) return text;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("Sin respuesta del modelo");
}

// Manda un SMS desde el número de Twilio a un cliente.
export async function sendSMS(env, to, body) {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !to) return false;
  const auth = "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN);
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: "POST",
      headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: to, From: env.TWILIO_FROM || "+15512840449", Body: body }),
    });
    return r.ok;
  } catch { return false; }
}

// Avisos al equipo cuando hay que atender a un cliente.
// SMS desde el número de Twilio a NOTIFY_SMS (lista separada por comas).
// Por defecto: dueño (Tijuana) y Gabby. CallMeBot queda como opción si hay claves.
export async function notifyWhatsApp(env, text) {
  const jobs = [];
  const smsTo = (env.NOTIFY_SMS || "+526646423088,+12019510175").split(",").map((x) => x.trim()).filter(Boolean);
  if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN) {
    const auth = "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN);
    const body = text.length > 600 ? text.slice(0, 597) + "..." : text;
    for (const to of smsTo) {
      jobs.push(fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
        method: "POST",
        headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: to, From: env.TWILIO_FROM || "+15512840449", Body: body }),
      }).catch(() => null));
    }
  }
  const cmb = [
    [env.NOTIFY_GABBY_PHONE, env.NOTIFY_GABBY_KEY],
    [env.NOTIFY_OWNER_PHONE, env.NOTIFY_OWNER_KEY],
  ].filter(([p, k]) => p && k);
  for (const [phone, key] of cmb) {
    jobs.push(fetch("https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(phone) +
      "&text=" + encodeURIComponent(text) + "&apikey=" + encodeURIComponent(key)).catch(() => null));
  }
  jobs.push(notifyEmail(env, text));
  await Promise.all(jobs);
}

// Correo (por el Worker gabbys-mailer, service binding MAILER) a NOTIFY_EMAIL, lista separada por comas.
// Guarda el resultado del último envío en KV ("diag:mail") para poder revisar si los correos salen:
// https://gabbysmaids.com/api/health/mail (no muestra datos de clientes).
export async function notifyEmail(env, text) {
  const emails = (env.NOTIFY_EMAIL || "gabrielaeuceda43@gmail.com").split(",").map((x) => x.trim()).filter(Boolean);
  const at = new Date().toISOString();
  let diag;
  if (!env.MAILER) {
    diag = { at, ok: false, error: "MAILER binding missing in Cloudflare Pages settings" };
  } else if (!emails.length) {
    diag = { at, ok: false, error: "NOTIFY_EMAIL empty" };
  } else {
    const subject = "Gabby's Maids – " + (text.split("\n")[0] || "Aviso").replace(/[^\p{L}\p{N} .,:–-]/gu, "").trim().slice(0, 80);
    try {
      const r = await env.MAILER.fetch("https://mailer/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: emails, subject, text: text + "\n\nVer todo en: https://gabbysmaids.com/admin" }),
      });
      const j = await r.json().catch(() => null);
      const results = (j && j.results) || [];
      const failed = results.filter((x) => !x.ok);
      diag = { at, ok: r.ok && results.length > 0 && !failed.length, status: r.status, sent: results.length - failed.length,
        error: failed.length ? failed.map((x) => x.error).join("; ").slice(0, 300) : (r.ok ? "" : "mailer HTTP " + r.status) };
    } catch (e) {
      diag = { at, ok: false, error: String((e && e.message) || e).slice(0, 300) };
    }
  }
  if (env.CHATS) { try { await env.CHATS.put("diag:mail", JSON.stringify(diag)); } catch {} }
  return diag;
}

export async function saveChat(env, chatId, userText, reply, lang, request, channel = "web", fromNumber = "", patch = {}) {
  if (!env.CHATS) return;
  const key = "chat:" + chatId;
  const now = new Date().toISOString();
  let rec = null;
  try { rec = await env.CHATS.get(key, "json"); } catch {}
  if (!rec) rec = { id: chatId, channel, started: now, lang, city: (request && request.cf && request.cf.city) || "", messages: [] };
  rec.updated = now;
  if (fromNumber) rec.from = fromNumber;
  if (lang) rec.lang = lang;
  rec.messages.push({ role: "user", content: userText, at: now }, { role: "assistant", content: reply, at: now });
  if (rec.messages.length > 400) rec.messages = rec.messages.slice(-400);
  rec.channel = rec.channel || channel;
  Object.assign(rec, patch);
  await putChat(env, rec);
}


export async function loadHistory(env, chatId) {
  if (!env.CHATS) return [];
  try {
    const rec = await env.CHATS.get("chat:" + chatId, "json");
    return rec ? rec.messages.map((m) => ({ role: m.role, content: m.content })).slice(-16) : [];
  } catch { return []; }
}

// ---- Idiomas: para que Gaby lea y conteste en español aunque el cliente escriba en inglés ----
const ES_WORDS = new Set("el la los las de que y en un una por para con no es se lo mi tu su al del como pero más muy hola gracias quiero necesito cuánto cuesta limpieza casa sí bueno buenos buenas día días tengo puedo usted ustedes está están estoy qué cómo cuándo dónde".split(" "));
const EN_WORDS = new Set("the a an and to of in is it you i we my your for on with this that are be have do can how much what when where hi hello thanks thank please need want cleaning house apartment yes no ok okay price quote".split(" "));
export function detectLang(text) {
  const w = String(text || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-zñ']+/g) || [];
  let es = 0, en = 0;
  for (const x of w) { if (ES_WORDS.has(x)) es++; if (EN_WORDS.has(x)) en++; }
  if (/[ñ¿¡]|[áéíóú]/i.test(text || "")) es += 2;
  if (!es && !en) return "";
  return en > es ? "en" : "es";
}

// ---- En qué idioma se le escribe a un cliente: SIEMPRE inglés, a menos que él pida español o escriba claramente en español (31-dic-2026) ----
const PIDE_EN = /\b(don'?t|do not|dont|can'?t|cannot|doesn'?t|not|no) (really |even )?(speak|read|understand|know|need|want|get)( \w+){0,2} spanish\b|\bno spanish\b|\b(in|only|speak|prefer) english\b|\benglish (please|only|pls)\b|\bno (hablo|entiendo|leo) espa[nñ]ol\b|\ben ingl[eé]s\b/i;
const PIDE_ES = /\ben espa[nñ]ol\b|\b(habla[ns]?|hablo|prefiero|solo|s[oó]lo) (el )?espa[nñ]ol\b|\bespa[nñ]ol,? por favor\b|\bno (hablo|entiendo|s[eé]) (mucho |bien |nada de )?ingl[eé]s\b|\b(in|speaks?|prefer|only) spanish\b|\bspanish (please|pls)\b/i;
const NO_SABE_INGLES = /\b(don'?t|do not|dont|can'?t|cannot|no) (really |even )?(speak|read|understand|know)( \w+){0,2} english\b|\bno english\b/i;
const ES_CLARO = new Set("hola gracias quiero quisiera necesito cuanto cuantos cuesta limpieza limpiar casa apartamento departamento recamara recamaras cuarto cuartos bano banos bueno buenos buenas dia dias tengo puedo pueden puede podria usted ustedes esta estan estoy que como cuando donde para por con pero mas muy mi su una del los las el es y manana tarde precio deposito favor si le te lo se de la en un hoy servicio cita confirmar".split(" "));
const EN_CLARO = new Set("the a an and to of in is it you i we my your for on with this that are be have do can how much what when where hi hello thanks thank please need want cleaning house apartment yes ok okay price not but just day time would will at or me week bed bath bedroom bathroom work works".split(" "));
const ARTICULOS = new Set("de la el los las del una en se le lo es y mi su si".split(" "));   // solos no prueban nada: salen en apellidos y calles
function cuenta(text) {
  const w = String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]+/g) || [];
  let es = 0, en = 0, firme = false;
  for (const x of w) { if (ES_CLARO.has(x)) { es++; if (!ARTICULOS.has(x)) firme = true; } if (EN_CLARO.has(x)) en++; }
  return { es: firme ? es : 0, en };
}
// Cuenta cada mensaje del cliente en orden: lo que PIDE manda; si no pide nada, solo cambia con un mensaje claramente en otro idioma.
// Nombres, direcciones, "no", "ok" o el formulario de Facebook no cambian nada.
export function idiomaDe(messages) {
  let lang = "en", pidio = false;
  for (const m of messages || []) {
    if (m.role !== "user" || String(m.content).startsWith("(")) continue;
    const t = String(m.content);
    if (NO_SABE_INGLES.test(t)) { lang = "es"; pidio = true; continue; }
    if (PIDE_EN.test(t)) { lang = "en"; pidio = true; continue; }
    if (PIDE_ES.test(t)) { lang = "es"; pidio = true; continue; }
    if (pidio) continue;
    const { es, en } = cuenta(t);
    if (es > en && (es >= 2 || /^\W*(hola|gracias|buenos d[ií]as|buenas)\W*$/i.test(t))) lang = "es";
    else if (en > es && en >= 2) lang = "en";
  }
  return lang;
}
export const customerLang = (rec) => idiomaDe((rec && rec.messages) || []);

// ¿Este texto trae alguna frase en español? Se revisa antes de mandarle algo a un cliente de inglés.
export function traeEspanol(text) {
  if (/[¿¡]/.test(text || "")) return true;
  return String(text || "").split(/[.!?;:\n]+/).some((f) => { const { es, en } = cuenta(f); return es >= 2 && es > en; });
}
// Última revisión: a un cliente de inglés no le sale nada en español. Devuelve "" si no se pudo pasar a inglés.
export async function soloIngles(env, text) {
  if (!text || !traeEspanol(text)) return text;
  const t = await translate(env, text, "en");
  return t && !traeEspanol(t) ? t : "";
}

export async function translate(env, text, target) {
  if (!env.AI || !text) return "";
  const name = target === "en" ? "English" : "Spanish (Mexican, natural and friendly)";
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, {
        messages: [
          { role: "system", content: `You are a translator. Translate the user's message into ${name}. Keep names, numbers, prices, addresses and links exactly. Keep the same tone. Output ONLY the translation, with no quotes, notes or explanations.` },
          { role: "user", content: String(text).slice(0, 1500) },
        ],
        max_tokens: 500, temperature: 0.1,
      });
      const t = (out && (out.response || out.result?.response) || "").trim();
      if (t) return t;
    } catch {}
  }
  return "";
}

// Manda un WhatsApp desde el número de Gaby's Maids.
export async function sendWhatsApp(env, to, body) {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !to) return { ok: false, error: "no_twilio" };
  const auth = "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN);
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: "POST",
      headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: "whatsapp:" + to.replace(/^whatsapp:/, ""), From: "whatsapp:" + (env.TWILIO_WA_FROM || env.TWILIO_FROM || "+15512840449"), Body: body }),
    });
    const d = await r.json().catch(() => ({}));
    return { ok: r.ok, error: r.ok ? null : (d.message || "twilio_" + r.status) };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

// Guarda en la conversación un mensaje suelto (cliente mientras Gaby atiende, o respuesta de Gaby).
export async function appendMessage(env, chatId, msg, patch = {}) {
  if (!env.CHATS) return null;
  const key = "chat:" + chatId;
  const now = new Date().toISOString();
  let rec = null;
  try { rec = await env.CHATS.get(key, "json"); } catch {}
  if (!rec) rec = { id: chatId, channel: patch.channel || "sms", started: now, lang: "", city: "", messages: [] };
  Object.assign(rec, patch);
  rec.updated = now;
  rec.messages.push({ at: now, ...msg });
  if (rec.messages.length > 400) rec.messages = rec.messages.slice(-400);
  await putChat(env, rec);
  return rec;
}

export async function putChat(env, rec) {
  const phone = (rec.messages.filter((m) => m.role === "user").map((m) => m.content).join(" ").match(/\+?\d[\d\s().-]{8,}\d/) || [""])[0];
  await env.CHATS.put("chat:" + rec.id, JSON.stringify(rec), {
    metadata: { started: rec.started, updated: rec.updated, n: rec.messages.length, preview: (rec.messages[0] && rec.messages[0].content || "").slice(0, 80), phone: phone || rec.from || "", lang: rec.lang, channel: rec.channel, human: humanActive(rec) },
  });
}

// Gaby está atendiendo esta conversación: el bot no contesta.
export function humanActive(rec) {
  return !!(rec && rec.human_until && Date.parse(rec.human_until) > Date.now());
}
