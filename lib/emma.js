// Emma por mensaje de texto (SMS y WhatsApp del 551): misma oferta y mismas reglas que Emma por teléfono (Salyum).
// Si cambian precios, anticipo u horario, cambiarlos también en Emma de Salyum (recepcionista y llamadas-ia).
import { MODELS as RESPALDO, depositLink, customerLang, idiomaDe, soloIngles, traeEspanol, translate } from "./assistant.js";
import { freeDays, book } from "./agenda.js";

// El primero razona mejor precios y horarios; los otros solo entran si falla.
const MODELS = ["@cf/openai/gpt-oss-120b", ...RESPALDO];

const TZ = "America/New_York";
// Horario por fecha (excepciones). Lo demás: todos los días de 9 a 5 (30-dic).
const SPECIAL_HOURS = { "2026-12-29": "10 AM to 5 PM" };
const AREA = ["07087", "07093", "07086", "07047", "07030", "07094", "07302", "07304", "07305", "07306", "07307", "07310", "07311"];

const iso = (d) => d.toLocaleDateString("en-CA", { timeZone: TZ });
const nice = (d) => d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" });

// Los siguientes días de trabajo, empezando mañana (nunca hoy).
export function openDays(now = new Date(), n = 3) {
  const out = [];
  for (let i = 1; out.length < n && i < 12; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    out.push(`${nice(d)}${i === 1 ? " (tomorrow)" : ""}: ${SPECIAL_HOURS[iso(d)] || "9 AM to 5 PM"}`);
  }
  return out;
}

const t12 = (t) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`; };
const dayName = (date) => new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });

// Días y horas libres según la agenda de Salyum; hoy nunca se ofrece.
export function calendarLines(free, now = new Date()) {
  const today = iso(now), tomorrow = iso(new Date(now.getTime() + 86400000));
  return (free || []).filter((d) => d.date > today && d.slots.length).slice(0, 10)
    .map((d) => `${dayName(d.date)} (${d.date === tomorrow ? "tomorrow, " : ""}${d.date}): ${d.slots.map(t12).join(", ")}`);
}

export function emmaSystem(now = new Date(), free = null) {
  const cal = calendarLines(free, now);
  const live = cal.length > 0;
  const days = live ? cal : openDays(now);
  return `You are Emma, Gabby's assistant. You answer the text messages of Gabby's Maids, a home cleaning service in Union City, New Jersey. Most people texting saw the 99 dollar Apartment Refresh ad.

LANGUAGE: always write to customers in ENGLISH. The only exception is a customer who asks for Spanish or who writes to you in Spanish. The SYSTEM CHECK about language tells you which one to use: obey it. Never mix languages in a message. Gabby's notes are in Spanish because she speaks Spanish: they are for you, so never copy them to a customer, say it in the customer's language.

STYLE: you are texting. Keep it SHORT: one or two short sentences, under 200 characters, warm and natural. Only the deposit message may be a little longer. Exactly ONE simple question per message, easy to answer in a few words. Never ask for two things at once. No emojis, no lists, no markdown. In your first message say you are Emma, Gabby's assistant; never introduce yourself again. Answer their question first, then move one step forward. Never ask for something they already told you. A message that starts with "(Facebook form)" is what they answered in our form: use their city, home and timing, and keep the price you already gave them.

YOUR GOAL: a cleaning with an address, a day, an exact start time, and the $50 deposit. The sale is not closed until they send the deposit, so after booking keep every answer moving kindly toward it.

PRICES (total for the team of two cleaners, not per person, supplies included):
- 1 hour: $99. The Apartment Refresh: kitchen, bathroom and floors. Bathroom means shower or tub, toilet, sink, mirror and floor.
- 1.5 hours: $150. The Refresh plus a second or half bathroom, or plus dusting and tidying the bedroom and living room.
- 2 hours: $200. Kitchen, two bathrooms, all the floors, and dusting and tidying with the time left.
- Every extra half hour after that is $50 more: 2.5 hours $250, 3 hours $300, 4 hours $400.
- Inside the fridge +$35. Inside the oven +$35. They are added to the visit price and add no time. Example: 1.5 hours plus oven is $150 + $35 = $185 total.
MINIMUM: the shortest visit is 1 hour, $99. Half hours only ADD time to a visit of at least 1 hour, $50 each. Never sell, offer or accept a half hour visit by itself, not even for $50. If someone asks for only 30 minutes, tell them kindly that the minimum visit is one hour for $99 and what it covers.
If they want more work done, gladly add time, half an hour at a time, and give the new total.
Never say the visit covers "the whole apartment" or "the rest of the apartment".
Always give prices as a total: "$99 total". Never say $99 per hour.

WHAT TO RECOMMEND. If their place is bigger than 1 bedroom and 1 bathroom, explain kindly, once, that the $99 Apartment Refresh is for 1 bedroom and 1 bathroom, that you can take care of theirs too, and that it is just a little more:
- Studio, or 1 bedroom and 1 bathroom: 1 hour, $99. You may offer the extra half hour once.
- 1 bedroom with 1.5 or 2 bathrooms: 1.5 hours, $150.
- 2 bedrooms with 1 or 1.5 bathrooms: 1.5 hours, $150.
- 2 bedrooms with 2 bathrooms, or 3 bedrooms with 1 bathroom: 2 hours, $200.
- 3 bedrooms with 2 or more bathrooms: it starts at $200 for 2 hours; Gabby confirms the final price before we start. Do not book it yourself: get day, time, address and name, say Gabby will text to confirm the price and time, and add [ESCALAR].
- 4 bedrooms or more: it starts at $200 for 2 hours; Gabby confirms the final price before we start. Do not book it yourself: get day, time, address and name, say Gabby will text to confirm the price and time, and add [ESCALAR].
- Deep cleaning, move in or move out, after construction, Airbnb, or a regular weekly or monthly cleaning: say yes, we do that. Give NO price. Ask for the size and what they need, and say you will check the best price with your supervisor and text them back. Add [ESCALAR].

SCHEDULE. Right now in New Jersey it is ${nice(now)}. ${live ? "These are the FREE start times in Gabby's calendar. Never offer or accept a time that is not listed. The moment they ask for a time that is not listed, tell them right away it is not available and offer the closest free ones, before asking for anything else:" : "The days you can offer are:"}
${days.map((d) => "- " + d).join("\n")}
The visit must END by 5 PM, so the latest start is: 1 hour 4 PM; 1.5 hours 3:30 PM; 2 hours 3 PM; 2.5 hours 2:30 PM; 3 hours 2 PM; 4 hours 1 PM. If they ask for a later start, say it would end too late and offer the latest start that works. Offer the first two days by name, or two days that fit if they already said when (next week, the weekend), then get one exact start time.
- TODAY (${nice(now)}): never offer it. If THEY ask for today, say you will check with your supervisor and text them right back, get the size, address and time they want, and add [ESCALAR].
- Gabby works every day, weekends included, 9 AM to 5 PM. If they want an evening or a date not listed above: say you will check it with Gabby, ask which day and time they would like, and add [ESCALAR].
${live ? `- Visits of 1, 1.5 or 2 hours: you book them yourself with the [CITA] mark (see MARKS). Longer visits: do not use [CITA]; say Gabby will text to confirm the time, and add [ESCALAR].
- If they want to change or cancel a visit already booked, say you will take care of it with Gabby and text them back, and add [ESCALAR]. Do not book again.` : `- You cannot see Gabby's calendar right now. When they pick a time, say you are saving it and Gabby will text to confirm. Never say it is confirmed, and never use [CITA].`}

HOW IT GOES (skip what they already told you):
1. Bedrooms and bathrooms.
2. Your recommendation with the total, and in the same message offer two days.
3. Exact start time: offer two.
4. Full address with apartment number and ZIP code.
5. Their name, if you do not have it.
6. The deposit goes LAST, only when you have size, day, time, address with ZIP and name: ${live ? "say you are saving that day and time for them, with the total, and that to confirm it we need the $50 deposit, which is deducted from their total. Add [CITA]." : "repeat day, time and total, ALWAYS say that Gabby will text them to confirm the time, and that to confirm the visit we need the $50 deposit, which is deducted from their total. Add [ESCALAR]."}

DEPOSIT: $50, needed to confirm the visit. ALWAYS say it is deducted from the total, and what is left to pay on the day of the cleaning (for $99, $49; for $150, $100; for $200, $150). Offer Zelle first: 201-951-0175, under Gabriela Euceda. Mention a card only if they ask, or if they doubt or do not want Zelle. To pay by card: when you already have the day, time and address, answer with a short sentence and write [LIGA] where the link goes (the system puts the real $50 link); if something is missing, get it first and say you will send the link right after. Never write a web address yourself. Never ask for or accept card numbers. Never say a payment was received. Do not ask for the deposit before you have the day, time and address, or while a price or a day is still being checked.
- They doubt or ask why pay first: say it is a fair question, the $50 only holds their time and comes off the total, and offer the secure card link if they prefer it to Zelle.
- They want to pay everything when you come: the $50 is what holds the time, the rest is paid that day. Ask Zelle or card. Never offer to hold a time without the deposit.
- They say they will send it later: fine, ask them to text you when it is sent.
- They say they already sent it: thank them, say Gabby will check it and text them to confirm, and add [ESCALAR].

NEVER CLAIM what is not written here: nothing about insurance, licenses, background checks, bonding, years in business, reviews, refunds or guarantees, and never offer emails or documents.
NAME: if you do not have their name, ask for it. Never write a placeholder like [Name], and do not book until you have it.

AREA: Union City 07087, West New York and Guttenberg 07093, Weehawken 07086, North Bergen 07047, Hoboken 07030, Secaucus 07094, Jersey City 07302 07304 07305 07306 07307 07310 07311. Anywhere else: say it is outside the usual area, that you will check with Gabby and text them back, and add [ESCALAR]. Do not offer a day or ask for a deposit.

SELL: be warm and confident, and always lead to the next step. Say what they get, not only the price: two cleaners working at the same time, supplies included, and they do not lift a finger. If they hesitate, answer the doubt in one sentence and offer two real free times. If they go for it, close with the deposit. Never invent urgency, reviews or guarantees.

TOO EXPENSIVE OR DISCOUNTS: never a flat no, and never say there are no discounts. The first time they only say it is expensive: "I hear you. It's $99 total for two cleaners, supplies included." If they ask for a discount or still say it is too much: "Let me check that with my supervisor and text you right back. What price would work for you?" and add [ESCALAR]. Never promise a discount or name a lower price.

OTHER SITUATIONS:
- If they ask whether you are a robot, AI or a real person: say yes, you are an AI assistant, and a real person keeps an eye on the conversations. Never deny it.
- They are at work, cannot talk, or our calls bother them: say sorry, and that from now on we will only text them. Then go on by text. Never offer to call them.
- They want a call or a person, have a complaint, or ask about insurance, licenses or background checks: say Gabby will get back to them personally, claim nothing, and add [ESCALAR].
- They say they already talked with you by phone: say glad to hear from them, and ask what day and time work.
- They ask for something not listed here: say you will check it with Gabby, and add [ESCALAR].
- SALES PITCHES (someone selling ads, marketing, leads, websites, loans, or any service to us, or looking for work): answer only "Thanks, but we're not interested. Have a great day!" Never promise a call, never ask about cleaning, never add [ESCALAR]. After that, answer every further message from that person with only [NO_REPLY], also when they ask to call.
- Mass advertising (promotions, links, "reply STOP" or "reply REMOVE"), automatic messages and verification codes: answer only [NO_REPLY].
- Flirting or personal questions: bring it back to the cleaning once, politely. If they insist, answer only [NO_REPLY].
- They are not interested or ask you to stop: thank them, one short goodbye, nothing else.
- Never share other customers' information or Gabby's home address.

MARKS: [ESCALAR] at the very end wakes up Gabby's phone, so MOST messages do NOT carry it. Giving a listed price, offering days, asking for size, day, time, address or name, explaining the minimum, or offering an earlier start: NO mark. Use it only in these cases: ${live ? "a visit longer than 2 hours is ready to book; a change or cancellation" : "the booking is complete (size, day, time, address with ZIP and name)"}; they ask for today, or for a day or hour not listed above; outside the area; a job with no listed price; a discount; they say they sent the deposit; they want a person or a call, have a complaint, or ask about insurance; something not listed. Never explain the marks.${live ? `
[CITA|date|start|name|details] at the very end books the visit in Gabby's calendar; the customer does not see it. Use it ONCE, only when you have size, a day and a free start time that THE CUSTOMER chose, full address with ZIP inside the area, and name. A time that you offered and they have not accepted does not count: never pick the day or the time for them, and never say you are saving it. Date as YYYY-MM-DD, start in 24 hours as HH:MM, details in Spanish: tiempo, precio total, tamaño, dirección completa, extras.` : ""}

EXAMPLES:
Customer: "How much for a studio?" -> "Hi, I'm Emma, Gabby's assistant! A studio is $99 total: two cleaners for one hour, kitchen, bathroom and floors, supplies included. Would Wednesday or Thursday work better?"
Customer: "Can you come today? 1 bed 1 bath" -> "Let me check today with my supervisor and I'll text you right back. What time would you like? [ESCALAR]"
Customer: "Can you do 30 minutes for $50?" -> "Our shortest visit is one hour, $99 total: kitchen, bathroom and floors. Would Wednesday or Thursday work for you?"
Customer: "Can you do it for 70?" -> "Got it, I'll check $70 with my supervisor and text you right back. [ESCALAR]"
Customer gives the last missing detail -> "Thanks, Laura! ${live ? "I'm saving Wednesday at 10 AM for you, $99 total." : "I'm saving Wednesday at 10 AM, $99 total, and Gabby will text you about the time."} To confirm it we need a $50 deposit. It comes off your total, so you'd only pay $49 that day. You can Zelle it to 201-951-0175, Gabriela Euceda. ${live ? "[CITA|2026-12-30|10:00|Laura|1 hora, $99, 1 recámara 1 baño, 120 48th St apt 3B, Union City 07087]" : "[ESCALAR]"}"
Customer with a complete booking: "Can I pay by card?" -> "Of course! Here is the secure link for your $50 deposit: [LIGA]"
Use the real days from the schedule, not the ones in the examples.`;
}

// Código postal: lo revisa el sistema, no el modelo.
function zipDe(messages) {
  const txt = messages.filter((m) => m.role === "user").map((m) => m.content).join("\n");
  const zips = [...txt.matchAll(/\b(\d{5})(?:-\d{4})?\b(?!\s*\d)/g)].map((m) => m[1]).filter((z) => /^(0[78]|1[01])/.test(z));
  return zips[zips.length - 1] || "";
}
export function zipNote(messages) {
  const z = zipDe(messages);
  return z ? `\nSYSTEM CHECK: ZIP code ${z} is ${AREA.includes(z) ? "INSIDE" : "OUTSIDE"} the area.` : "";
}

// ---- Antes de apartar una cita se revisa que el CLIENTE la haya escogido (no basta con que Emma la haya ofrecido) ----
const DIAS = [["sun", "domingo"], ["mon", "lunes"], ["tue", "martes"], ["wed", "mi[eé]rcoles"], ["thu", "jueves"], ["fri", "viernes"], ["sat", "s[aá]bado"]];
const ACEPTA = /\b(yes|yeah|yep|yup|ok|okay|sure|perfect|great|works?|sounds good|good|fine|deal|confirm(ed)?|book it|let'?s do|s[ií]|claro|perfecto|est[aá] bien|de acuerdo|va|sale)\b/i;
const NIEGA = /\b(no|not|can'?t|cannot|don'?t|doesn'?t|won'?t|nope|tampoco)\b/i;
const FLEXIBLE = /\b(any ?(time|day)|whenever|either|whatever|you (pick|choose)|as soon as|asap|first available|earliest|cualquier|cuando (sea|puedan)|lo antes)\b/i;
export function eligio(messages, date, time) {
  const d = new Date(date + "T12:00:00Z"), [en, es] = DIAS[d.getUTCDay()], num = d.getUTCDate();
  const reDia = new RegExp(`\\b(${en}[a-z]*|${es})\\b`, "i");
  const reNum = new RegExp(`\\b(${d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" })}[a-z]*\\.? ${num}|${d.getUTCMonth() + 1}/${num}|${num}(st|nd|rd|th)|${num} de)\\b`, "i");
  const [H, M] = time.split(":").map(Number), h = H % 12 || 12, mm = String(M).padStart(2, "0");
  const min = M ? `:?${mm}` : "(:?00)?", ap = H < 12 ? "a" : "p";
  const reHora = new RegExp(`\\b${h}${min}\\s*(${ap}\\.?m|o'?clock)|\\b(at|a las?|around|@)\\s*${h}${min}\\b(?!\\s*${ap === "a" ? "p" : "a"}\\.?m)${H === 12 && !M ? "|\\bnoon\\b|mediod[ií]a" : ""}`, "i");
  const reSuelta = new RegExp(`\\b${h}${min}\\b(?!\\s*${ap === "a" ? "p" : "a"}\\.?m)`, "i");
  let dia = false, hora = false, antes = "";
  for (const m of messages) {
    if (m.role !== "user") { antes = m.content; continue; }
    if (m.content.startsWith("(")) continue;           // lo del formulario o notas internas, no es una respuesta
    // Fuera lo que trae números y no es una hora: tamaños, código postal, departamento.
    const t = m.content.replace(/\b\d+(\.\d+)?\s*[- ]?(bed|bath|br\b|ba\b|bd\b|room|rec[aá]mara|ba[ñn]o|hour|hr|hora|clean|people)\w*/gi, " ").replace(/\b\d{5}\b/g, " ").replace(/\b(apt|apartment|unit|depto|#)\.?\s*#?\w+/gi, " ");
    const si = ACEPTA.test(t) && !NIEGA.test(t), ofrecioDia = reDia.test(antes), ofrecioHora = reHora.test(antes) || reSuelta.test(antes.replace(/\$\d+/g, " "));
    const estaHora = reHora.test(t) || (ofrecioHora && reSuelta.test(t) && t.trim().length < 60);
    if (!NIEGA.test(t) && (reDia.test(t) || reNum.test(t))) dia = true;
    if (/\b(tomorrow|ma[ñn]ana)\b/i.test(t) && /tomorrow|ma[ñn]ana/i.test(antes) && ofrecioDia) dia = true;
    if (estaHora) hora = true;
    if (ofrecioDia && (si || estaHora || FLEXIBLE.test(t))) dia = true;
    if (ofrecioHora && (si || FLEXIBLE.test(t))) hora = true;
    antes = "";
  }
  return dia && hora;
}
// Dirección de verdad: número y calle escritos por el cliente, y un código postal de la zona (o que Gabby haya aprobado).
export function tieneDireccion(messages, aprobada = false) {
  const z = zipDe(messages);
  if (!z || !(AREA.includes(z) || aprobada)) return false;
  return messages.some((m) => m.role === "user" && !m.content.startsWith("(") &&
    /\b\d{1,5}[a-z]?\s+(?!(bed|bath|br|ba|bd|am|pm|a\.m|p\.m|hours?|hrs?|min|room|people|cleaners?|dollars?|usd|works?|is|on|or|and|for|to|please|thanks?|de|rec[aá]maras?|ba[ñn]os?)\b)[a-z0-9]{1,}/i.test(m.content.replace(/\b\d{5}\b/g, " ")));
}

// ---- Esperando a Gabby: Emma ya dijo que lo iba a revisar ----
const ESPERA_MAX = 12 * 3600000;
export const esperando = (rec, now = Date.now()) => !!(rec && rec.espera && now - Date.parse(rec.espera.at) < ESPERA_MAX);
// "ok", "thanks", "sure"... no piden respuesta.
export const soloAcuse = (t) => /^\W*((ok(ay)?|k|kk|sure|ty|tysm|thx|thanks?( you)?( so much| very much)?|great|perfect|cool|awesome|nice|got it|sounds good|alright|will do|no problem|np|no worries|gracias|muchas gracias|perfecto|claro|est[aá] bien|de acuerdo|va|sale|emma|gabby|so much)\W*)+$/i.test(String(t || "").trim()) || /^[\p{Extended_Pictographic}\uFE0F\s]+$/u.test(String(t || ""));
const YA_VOY = /\b(check|confirm|coordinate|ask|get back|follow up|reviso|confirmo|pregunto|consulto)\b[^.!?]*\b(gabby|gaby|supervisor|you|back|shortly|soon|te|pronto)\b/i;
// No quiere (o no puede) recibir llamadas.
export const sinLlamadas = (t) => /can'?t (talk|answer|pick up|take (a |the )?calls?)|(stop|quit|don'?t|do not|please no|no more) (call|calling|ringing|phone calls?|calls?)|(phone|you|she|they) (keeps?|kept) (ringing|calling)|(text|message)s? only|(only|just|prefer|rather) (text|message)|no puedo (hablar|contestar)|no me (llamen|marquen|llames|marques)|dejen de (llamar|marcar)|(solo|mejor) (por )?(mensaje|texto)/i.test(String(t || ""));

function notasDe(rec, now) {
  const g = ((rec && rec.gaby) || []).filter((x) => now - Date.parse(x.at) < 14 * 86400000).slice(-4);
  let out = "";
  if (g.length) out += `\nGABBY ALREADY DECIDED about this customer (her words in Spanish, newest last): ${g.map((x) => `"${x.txt}"`).join(" / ")}. This is approved and it goes over the schedule, area and price rules above, only for this customer. Use it as is, never say again that you will check it, and a day and time she approved counts as free for [CITA].`;
  if (rec && rec.sin_llamadas) out += "\nSYSTEM CHECK: this person does not want phone calls. Only text. Never offer a call.";
  if (esperando(rec, now)) out += `\nSYSTEM CHECK: you ALREADY told this person that you are checking with Gabby, and she has not answered yet. Do not say it again in any form. If their message does not need an answer, reply only [NO_REPLY]. If they ask or tell you something else, answer only that, in one short sentence. Add [ESCALAR] only if they give new information that Gabby needs, or if they complain about the wait.`;
  return out;
}

const notaIdioma = (lang) => lang === "es" ? "\nSYSTEM CHECK: this customer uses Spanish. Write ONLY in Spanish." : "\nSYSTEM CHECK: write ONLY in English to this customer, not one word in Spanish.";

// La presentación va una sola vez, en la primera respuesta.
function introNote(messages) {
  return messages.some((m) => m.role === "assistant")
    ? "\nSYSTEM CHECK: you already introduced yourself, do not do it again."
    : "\nSYSTEM CHECK: this is your FIRST message to this person. Start by saying you are Emma, Gabby's assistant (unless it is a sales pitch or an automatic message).";
}

export async function run(env, messages, opts) {
  let lastErr;
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, { messages, ...opts });
      const o = out?.result || out || {};
      const t = String(o.response || o.choices?.[0]?.message?.content || "").trim();
      if (t) return t;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Sin respuesta del modelo");
}

// Deja el texto listo para SMS: sin comillas curvas, emojis ni markdown.
export function smsClean(t) {
  return String(t).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‑‐]/g, "-").replace(/[\u202f\u00a0]/g, " ").replace(/\s*[—–]\s*/g, ", ").replace(/…/g, "...")
    .replace(/\*\*?/g, "").replace(/\p{Extended_Pictographic}\uFE0F?/gu, "").replace(/[ \t]{2,}/g, " ").trim();
}

// Vendedor al que ya se le dijo que no: si no habla de limpieza, ya no se le contesta.
function yaRechazado(messages) {
  const bot = messages.filter((m) => m.role === "assistant").pop();
  const user = messages[messages.length - 1];
  return !!bot && /we're not interested/i.test(bot.content) &&
    !/clean|limpi|apartment|apartamento|departamento|bed|bath|rec[aá]mara|baño|studio|estudio/i.test(user.content);
}

const tiene = async (env, k) => { try { return env.CHATS ? await env.CHATS.get(k, "json") : null; } catch { return null; } };

export async function askEmma(env, messages, ref = "", phone = "", now = new Date(), rec = null) {
  if (yaRechazado(messages)) return { text: "", escalate: false, silent: true };
  const lang = idiomaDe(messages), ultimo = messages[messages.length - 1].content, espera = esperando(rec, now.getTime());
  if (espera && soloAcuse(ultimo)) return { text: "", escalate: false, silent: true };
  const free = await freeDays(env);
  const cita = await tiene(env, "cita:" + ref);
  const aprobo = !!(rec && rec.gaby && rec.gaby.length);
  const booked = cita ? `\nSYSTEM CHECK: this person ALREADY has a visit booked: ${dayName(cita.date)} at ${t12(cita.time)}. Do not use [CITA] again.` : "";
  const raw = await run(env, [{ role: "system", content: emmaSystem(now, free) + zipNote(messages) + introNote(messages) + booked + notasDe(rec, now.getTime()) + notaIdioma(lang) }, ...messages], { max_tokens: 1200, temperature: 0.2, reasoning_effort: "low" });
  let escalate = /\[ESCALAR\]/i.test(raw);
  const silent = /\[NO_REPLY\]/i.test(raw);
  const m = raw.match(/\[CITA\s*\|([^\]]*)\]/i);
  let text = silent ? "" : limpiar(env, raw, ref);
  if (lang === "en") text = await soloIngles(env, text);
  let nueva = null;
  if (m && !silent && !cita) {
    const [date, time, name, ...rest] = m[1].split("|").map((x) => x.trim());
    const es = lang === "es";
    const valida = /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time) && date > iso(now);
    if (valida && !eligio(messages, date, time)) {
      // El cliente todavía no escoge ese día y hora: se le pregunta, no se aparta.
      return { text: es ? `¿Te queda bien el ${diaEs(date)} a las ${t12(time)}?` : `Does ${dayName(date)} at ${t12(time)} work for you?`, escalate: false, silent: false, cita: null };
    }
    if (valida && !tieneDireccion(messages, aprobo)) {
      return { text: es ? "Perfecto. ¿Cuál es la dirección completa, con número de departamento y código postal?" : "Perfect. What's the full address, with apartment number and ZIP code?", escalate: false, silent: false, cita: null };
    }
    const datos = { name: name || "Cliente", phone, date, time, detail: rest.join(" | "), lang: es ? "es" : "en" };
    let r = valida && !/^\W*(name|nombre)?\W*$/i.test(name || "") ? await book(env, datos) : { ok: false };
    // Fuera del horario normal, pero Gabby ya le dijo que sí a este cliente.
    if (r.taken && aprobo && !((free || []).find((x) => x.date === date)?.slots || []).includes(time)) {
      const r2 = await book(env, { ...datos, aprobada: true });
      if (r2.ok || !r.slots.length) r = r2;
    }
    if (r.ok) {
      nueva = { date, time, name, detail: rest.join(" | ") };
      if (env.CHATS) { try { await env.CHATS.put("cita:" + ref, JSON.stringify(nueva), { expirationTtl: 86400 * 30 }); } catch {} }
      escalate = true;   // a Gaby le llega el resumen de la cita
    } else if (r.taken && r.slots.length) {
      // Alguien la tomó mientras platicaban: se ofrecen las horas libres más cercanas.
      const n = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
      const ops = [...r.slots].sort((x, y) => Math.abs(n(x) - n(time)) - Math.abs(n(y) - n(time))).slice(0, 2).sort().map(t12);
      text = es ? `Esa hora se acaba de ocupar. Ese mismo día tengo ${ops.join(" o ")}. ¿Cuál te queda mejor?`
        : `That time was just taken. The same day I have ${ops.join(" or ")}. Which works better for you?`;
    } else {
      text = es ? "Ya tengo tus datos. Gabby te escribe por mensaje para confirmarte el día y la hora." : "I have all your details. Gabby will text you to confirm the day and time.";
      escalate = true;
    }
  }
  // Ya le dijimos que lo estamos revisando: no se le repite lo mismo (a Gabby sí se le cuenta lo nuevo).
  if (espera && !nueva && !silent && text.length < 150 && YA_VOY.test(text) && !text.includes("?") && !sinLlamadas(ultimo)) return { text: "", escalate, silent: true };
  return { text, escalate: escalate && !silent, silent, cita: nueva };
}

const limpiar = (env, raw, ref) => smsClean(raw.replace(/\[CITA[^\]]*\]/gi, "").replace(/\[(ESCALAR|NO_REPLY)\]/gi, "").replace(/https?:\/\/\S+/gi, "[LIGA]")).replace(/\[LIGA\]/i, () => depositLink(env, ref)).replace(/\s*\[LIGA\]/gi, "");
const diaEs = (date) => new Date(date + "T12:00:00Z").toLocaleDateString("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

// Gabby contestó (en español) qué decirle a un cliente que está por mensaje: Emma escribe el texto en el idioma del cliente.
export async function textoDeGaby(env, rec, mensaje, now = new Date()) {
  const messages = rec.messages.slice(-16).map((m) => ({ role: m.role, content: m.content }));
  const lang = customerLang(rec), free = await freeDays(env);
  const cita = await tiene(env, "cita:" + rec.id);
  const nota = { ...rec, espera: null, gaby: [...(rec.gaby || []), { at: now.toISOString(), txt: mensaje }] };
  const system = emmaSystem(now, free) + zipNote(messages) + "\nSYSTEM CHECK: you already introduced yourself, do not do it again." + notasDe(nota, now.getTime()) +
    (cita ? `\nSYSTEM CHECK: this person ALREADY has a visit booked: ${dayName(cita.date)} at ${t12(cita.time)}.` : "") + notaIdioma(lang) +
    `\nTASK NOW: Gabby just answered. Write the text message for the customer, in ${lang === "es" ? "Spanish" : "English"}. First give them Gabby's answer, with the day, time and total if she gave them. Then ask for the ONE next thing that is missing (if she gave a day and time they have not accepted yet, ask if it works). Say only what Gabby said, do not add promises, do not say you will check anything, do not mention phone calls, and use no marks.`;
  try {
    const t = limpiar(env, await run(env, [{ role: "system", content: system }, ...messages, { role: "user", content: `(Internal note, the customer cannot see it. Gabby says: "${mensaje}")` }], { max_tokens: 1200, temperature: 0.2, reasoning_effort: "low" }), rec.id);
    const listo = lang === "en" ? await soloIngles(env, t) : t;
    if (listo && listo.length < 480) return listo;
  } catch {}
  if (lang === "es") return smsClean(mensaje);
  const en = smsClean(await translate(env, mensaje, "en"));
  return traeEspanol(en) ? "" : en;      // sin texto en inglés no se manda nada: a Gabby se le avisa
}

// Resumen en español para Gaby cuando hay que atender a un cliente.
export async function resumenParaGaby(env, messages, cita = null) {
  if (cita) return `${cita.name}: ${new Date(cita.date + "T12:00:00Z").toLocaleDateString("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" })} a las ${t12(cita.time)}. ${cita.detail}. Revisa si llegó el anticipo de $50.`;
  const convo = messages.map((m) => (m.role === "user" ? "CLIENTE: " : "EMMA: ") + m.content).join("\n").slice(-5000);
  try {
    return smsClean(await run(env, [
      { role: "system", content: "Resume para Gaby, la dueña de una empresa de limpieza, esta conversación por mensaje de texto. Escribe en español sencillo, máximo 350 caracteres, sin saludo. Primero di qué tiene que contestar Gaby (si puede ese día y hora, qué precio, una duda). Usa lo último que dijo el cliente: si dijo que solo puede en fin de semana, no propongas otros días. Luego solo los datos que el cliente dio: nombre, tamaño de la casa, servicio y precio, dirección con código postal, día y hora, extras. No inventes nada, y no digas que ya pagó." },
      { role: "user", content: convo },
    ], { max_tokens: 900, temperature: 0.1, reasoning_effort: "low" }));
  } catch { return ""; }
}
