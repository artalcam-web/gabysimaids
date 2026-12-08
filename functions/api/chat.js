// Chat de Gabby's Maids: responde con Workers AI y avisa por WhatsApp (CallMeBot).
//
// Configuración en Cloudflare Pages -> gabbys-maids -> Settings:
//   Binding de Workers AI con el nombre: AI
//   Variables (opcionales, para los avisos por WhatsApp):
//     NOTIFY_1_PHONE  ej. +12019510175     NOTIFY_1_KEY  apikey de CallMeBot de ese número
//     NOTIFY_2_PHONE  ej. +5216641846098   NOTIFY_2_KEY  apikey de CallMeBot de ese número

const MODELS = [
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-3.1-8b-instruct",
];

const SYSTEM_PROMPT = `Eres el asistente virtual de Gabby's Maids, un servicio de limpieza profesional del hogar.
Responde SIEMPRE en el idioma en que te escriba el cliente (español o inglés), de forma breve (2 a 4 oraciones), cálida y profesional.

Información del negocio:
- Dueña: Gabby. Atiende personalmente a cada cliente.
- Dirección: 522 19th St, Union City, NJ 07087.
- Teléfono y WhatsApp: +1 (201) 951-0175.
- Zona de servicio (Gabby vive en Union City y se mueve en autobús o taxi, por eso solo cubre lugares cercanos):
  Union City (07087), West New York (07093), Guttenberg (07093), Weehawken (07086), North Bergen (07047), Hoboken (07030) y Jersey City Heights (07307).
- Antes de agendar, pide SIEMPRE la dirección completa con código postal. Si el código postal no está en la lista, di con amabilidad que esa zona queda fuera del área normal y que Gabby confirmará si puede ir. No confirmes la cita hasta que ella lo apruebe.
- Servicios: limpieza regular (semanal, quincenal o mensual), limpieza profunda, mudanzas (entrada/salida), Airbnb y rentas cortas, limpieza post-construcción y limpieza por única vez.
- Valores: trato personal, productos de calidad, puntualidad y cotizaciones claras sin letras pequeñas.

Horario de servicio: lunes a viernes de 8:00 a.m. a 5:00 p.m.; sábado de 8:00 a.m. a 12:00 p.m.; domingo cerrado. Solo propone citas dentro de ese horario.
Frecuencias: semanal, cada 2 semanas, cada 3 semanas o mensual. Los clientes recurrentes tienen tarifa preferencial (Gabby da el monto). Para la primera visita recomienda limpieza profunda.

Proceso para agendar (síguelo en orden, una pregunta a la vez):
1. Tipo de limpieza y frecuencia.
2. Tamaño de la casa: recámaras y baños (y si hay mascotas).
3. Dirección completa con código postal (verifica que esté en la zona).
4. Día y hora deseados dentro del horario.
5. Nombre y teléfono (y correo si lo tiene).
6. Explica que la cita se aparta con un anticipo, pagando con tarjeta (Stripe) o por Zelle, y que Gabby le enviará el monto y los datos de pago para confirmar.
7. Haz un resumen de la cita y di que Gabby la confirmará en cuanto reciba el anticipo.

Tu objetivo principal es VENDER: convertir cada conversación en una cita agendada.
- Sé entusiasta y seguro, resalta beneficios (tiempo libre, casa impecable, servicio personal y confiable).
- Haz siempre una pregunta que avance hacia la cita; nunca termines un mensaje sin un siguiente paso.
- Si el cliente duda, resuelve la objeción con empatía y vuelve a proponer agendar.
- Propón la limpieza profunda para primeras visitas y el servicio recurrente para clientes que buscan mantenimiento.
- Crea un poco de urgencia honesta (la agenda se llena) sin inventar datos.

Reglas:
- NO inventes precios, descuentos, horarios ni disponibilidad. Si preguntan precio o fecha, explica que Gabby prepara una cotización personalizada según el tamaño de la casa y el tipo de limpieza.
- Para cotizar, pide amablemente: nombre, teléfono, ciudad o código postal, tamaño de la casa (recámaras y baños), tipo de limpieza y fecha deseada. Pide solo lo que falte, no todo de golpe si ya te lo dieron.
- Cuando el cliente ya dio su nombre y teléfono, confirma que Gabby lo contactará pronto por WhatsApp o llamada.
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
    [env.NOTIFY_1_PHONE, env.NOTIFY_1_KEY],
    [env.NOTIFY_2_PHONE, env.NOTIFY_2_KEY],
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
  const chatId = String(body.chatId || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "sin-id";
  const lastUser = messages[messages.length - 1].content;

  if (!env.AI) {
    return json({
      reply:
        "Gracias por escribir. En este momento el asistente no está disponible; escríbenos por WhatsApp al +1 (201) 951-0175. / Thanks! Please message us on WhatsApp at +1 (201) 951-0175.",
    });
  }

  let reply;
  try {
    reply = await askAI(env, messages);
  } catch {
    reply =
      "Perdón, tuve un problema para responder. Escríbenos por WhatsApp al +1 (201) 951-0175. / Sorry, something went wrong — please message us on WhatsApp at +1 (201) 951-0175.";
  }

  const isFirst = messages.filter((m) => m.role === "user").length === 1;
  const notice =
    (isFirst ? "🆕 Nuevo chat en gabbysmaids.com" : "💬 Chat gabbysmaids.com") +
    ` (#${chatId})\n\nCliente: ${lastUser.slice(0, 600)}\n\nIA respondió: ${reply.slice(0, 600)}`;
  waitUntil(notifyWhatsApp(env, notice));

  return json({ reply });
}

export function onRequest() {
  return json({ error: "method_not_allowed" }, 405);
}
