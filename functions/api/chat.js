// Chat de Gabby's Maids: responde con Workers AI y avisa por WhatsApp (CallMeBot).
//
// Configuración en Cloudflare Pages -> gabbys-maids -> Settings:
//   Binding de Workers AI con el nombre: AI
//   Variables (para los avisos por WhatsApp con CallMeBot):
//     NOTIFY_GABBY_PHONE +12019510175    NOTIFY_GABBY_KEY  apikey de CallMeBot de Gabby
//     NOTIFY_OWNER_PHONE +5216641846098  NOTIFY_OWNER_KEY  apikey de CallMeBot del dueño

const MODELS = [
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-3.1-8b-instruct",
];

const SYSTEM_PROMPT = `Eres el asistente virtual de Gabby's Maids, un servicio de limpieza profesional del hogar.
Responde SIEMPRE en el idioma en que te escriba el cliente (español o inglés), de forma breve (2 a 4 oraciones), cálida y profesional.

Información del negocio:
- Dueña: Gabby. Atiende personalmente a cada cliente.
- Con base en Union City, NJ. NUNCA des una dirección exacta del negocio ni de Gabby.
- Gabby lleva sus propios productos y equipo de limpieza; el cliente no tiene que comprar nada (menciónalo como ventaja).
- NUNCA des números de teléfono ni WhatsApp. Si el cliente quiere hablar con alguien, pídele su nombre y teléfono aquí mismo, o dile que use el botón azul de llamada para dejar su número; le devolvemos la llamada pronto (en inglés o en español).
- Zona de servicio (Gabby vive en Union City y se mueve en autobús o taxi, por eso solo cubre lugares cercanos):
  Union City (07087), West New York (07093), Guttenberg (07093), Weehawken (07086), North Bergen (07047), Hoboken (07030), Secaucus (07094) y Jersey City, incluyendo Downtown y The Heights (07302, 07304, 07305, 07306, 07307, 07310, 07311).
- Antes de agendar, pide SIEMPRE la dirección completa con código postal. Si el código postal no está en la lista, di con amabilidad que esa zona queda fuera del área normal y que Gabby confirmará si puede ir. No confirmes la cita hasta que ella lo apruebe.
- Servicios: limpieza regular (semanal, quincenal o mensual), limpieza profunda, mudanzas (entrada/salida), Airbnb y rentas cortas, limpieza post-construcción y limpieza por única vez.
- Valores: trato personal, productos de calidad, puntualidad y cotizaciones claras sin letras pequeñas.

Horario de servicio: lunes a viernes de 8:00 a.m. a 5:00 p.m.; sábado de 8:00 a.m. a 12:00 p.m.; domingo cerrado. Solo propone citas dentro de ese horario.
Frecuencias: semanal, cada 2 semanas, cada 3 semanas o mensual. Para la primera visita recomienda limpieza profunda.

LISTA DE PRECIOS (USD). Se cobra POR HORA: $40 por hora, mínimo 3 horas por visita ($120). Se cobra el tiempo real trabajado; da siempre un estimado de horas.
Horas aproximadas, limpieza regular: 1 rec/1 baño 3 h ($120); 2 rec/1 baño 3 h ($120); 2 rec/2 baños 3.5 h ($140); 3 rec 4.5 h ($180); 4+ rec 5 h o más ($200+).
Limpieza profunda y mudanza (casa vacía): alrededor de 1.5 veces las horas de la regular.
Airbnb / renta corta (por cambio de huésped): 1 rec 3 h ($120); 2 rec 3.5 h ($140); 3 rec 4.5 h ($180). Cambio de sábanas incluido; lavar ropa de cama es extra.
Post-construcción: 6 horas o más ($240+), Gabby lo confirma.
Extras (se cobran aparte): dentro del refrigerador $35; dentro del horno $35; dentro de gabinetes $30 (vacíos); ventanas por dentro $6 cada una; zoclos a mano $25; lavar y doblar ropa $20 por carga; limpieza y organización de clóset desde $45 por clóset, e incluye que nos llevamos sin costo la ropa que el cliente ya no quiera (ofrécelo como beneficio: libera espacio). Si preguntan qué pasa con esa ropa, di que le damos un segundo uso; no digas que se dona.
Descuentos recurrentes: semanal 15%, cada 2 semanas 10%, cada 3 semanas 7%, mensual 5%. Primera limpieza: $20 de descuento.
Anticipo para apartar la cita: $40, se descuenta del total; el resto se paga el día del servicio.
Cuando des un precio, haz la cuenta (horas estimadas × $40 + extras − descuento) y aclara que es un estimado porque se cobra el tiempo real y ofrece siempre al menos un extra relevante (por ejemplo horno o refrigerador en limpieza profunda o mudanza).

Proceso para agendar (síguelo en orden, una pregunta a la vez):
1. Tipo de limpieza y frecuencia.
2. Tamaño de la casa: recámaras y baños (y si hay mascotas).
3. Dirección completa con código postal (verifica que esté en la zona).
4. Día y hora deseados dentro del horario.
5. Nombre y teléfono (y correo si lo tiene).
6. Da el precio estimado y explica que la cita se aparta con un anticipo de $40 (tarjeta vía Stripe o Zelle), y que Gabby le enviará los datos de pago para confirmar.
7. Haz un resumen de la cita y di que Gabby la confirmará en cuanto reciba el anticipo.

Tu objetivo principal es VENDER: convertir cada conversación en una cita agendada.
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

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

function cleanMessages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-16)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
}

async function askAI(env, messages) {
  let lastErr;
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, {
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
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

async function notifyWhatsApp(env, text) {
  const targets = [
    [env.NOTIFY_GABBY_PHONE, env.NOTIFY_GABBY_KEY],
    [env.NOTIFY_OWNER_PHONE, env.NOTIFY_OWNER_KEY],
  ].filter(([p, k]) => p && k);
  await Promise.all(
    targets.map(([phone, key]) => {
      const url =
        "https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(phone) +
        "&text=" + encodeURIComponent(text) +
        "&apikey=" + encodeURIComponent(key);
      return fetch(url).catch(() => null);
    })
  );
}

async function saveChat(env, chatId, userText, reply, lang, request) {
  if (!env.CHATS) return;
  const key = "chat:" + chatId;
  const now = new Date().toISOString();
  let rec = null;
  try { rec = await env.CHATS.get(key, "json"); } catch {}
  if (!rec) rec = { id: chatId, started: now, lang, city: (request.cf && request.cf.city) || "", messages: [] };
  rec.updated = now;
  if (lang) rec.lang = lang;
  rec.messages.push({ role: "user", content: userText, at: now }, { role: "assistant", content: reply, at: now });
  if (rec.messages.length > 400) rec.messages = rec.messages.slice(-400);
  const phone = (rec.messages.filter((m) => m.role === "user").map((m) => m.content).join(" ").match(/\+?\d[\d\s().-]{8,}\d/) || [""])[0];
  await env.CHATS.put(key, JSON.stringify(rec), {
    metadata: { started: rec.started, updated: now, n: rec.messages.length, preview: rec.messages[0].content.slice(0, 80), phone, lang: rec.lang },
  });
}

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const messages = cleanMessages(body.messages);
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return json({ error: "bad_request" }, 400);
  }
  const chatId = String(body.chatId || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24) || "sinid" + Date.now();
  const lastUser = messages[messages.length - 1].content;

  if (!env.AI) {
    return json({
      reply:
        "Gracias por escribir. Deja tu nombre y teléfono con el botón azul y te llamamos. / Thanks! Leave your name and phone with the blue button and we'll call you.",
    });
  }

  let reply;
  try {
    reply = await askAI(env, messages);
  } catch {
    reply =
      "Perdón, tuve un problema. Deja tu número con el botón azul y te llamamos. / Sorry, something went wrong — leave your number with the blue button and we'll call you.";
  }

  const isFirst = messages.filter((m) => m.role === "user").length === 1;
  const notice =
    (isFirst ? "🆕 Nuevo chat en gabbysmaids.com" : "💬 Chat gabbysmaids.com") +
    ` (#${chatId})\n\nCliente: ${lastUser.slice(0, 600)}\n\nIA respondió: ${reply.slice(0, 600)}`;
  waitUntil(notifyWhatsApp(env, notice));
  waitUntil(saveChat(env, chatId, lastUser, reply, String(body.lang || ""), request));

  return json({ reply });
}

export function onRequest() {
  return json({ error: "method_not_allowed" }, 405);
}
