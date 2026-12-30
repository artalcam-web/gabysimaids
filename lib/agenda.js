// Agenda de Gabby en Salyum (negocio "gabbysmaids"): horas libres y apartar citas.
// Es la misma agenda que usa Emma por teléfono. Cada cita bloquea 2.5 horas (limpieza + traslado).
// Requiere la variable secreta SALYUM_FORM_KEY.
const BASE = "https://salyum.com/webhook/formulario/gabbysmaids";
const FRESH = 3 * 60 * 1000;      // Salyum acepta pocas consultas seguidas: se guarda 3 minutos
const STALE = 60 * 60 * 1000;

const headers = (env) => ({ origin: "https://gabbysmaids.com", "x-salyum-form-key": env.SALYUM_FORM_KEY });

// [{ date: "2026-12-30", slots: ["09:00", ...] }] o null si no se pudo consultar.
export async function freeDays(env, fresh = false) {
  if (!env.SALYUM_FORM_KEY) return null;
  let c = null;
  try { c = env.CHATS ? await env.CHATS.get("agenda:libres", "json") : null; } catch {}
  const age = c ? Date.now() - c.at : Infinity;
  if (!fresh && age < FRESH) return c.days;
  try {
    const r = await fetch(BASE + "/horarios?tipo=presencial", { headers: headers(env), signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error("http " + r.status);
    const days = (await r.json()).days || [];
    await saveFree(env, days);
    return days;
  } catch { return age < STALE ? c.days : null; }
}

async function saveFree(env, days) {
  if (env.CHATS) { try { await env.CHATS.put("agenda:libres", JSON.stringify({ at: Date.now(), days }), { expirationTtl: 7200 }); } catch {} }
}

// { ok: true } | { ok: false, taken: true, slots: [...] } | { ok: false }
// aprobada: Gabby ya le dijo que sí a este cliente aunque sea fuera del horario normal (Salyum solo revisa que no choque con otra cita).
export async function book(env, { name, phone, date, time, detail, lang, aprobada = false }) {
  if (!env.SALYUM_FORM_KEY) return { ok: false };
  try {
    const r = await fetch(BASE, {
      method: "POST", headers: { ...headers(env), "content-type": "application/json", ...(aprobada && env.REPORT_TOKEN ? { "x-report-token": env.REPORT_TOKEN } : {}) }, signal: AbortSignal.timeout(7000),
      body: JSON.stringify({ name, phone, lang, meeting_type: "presencial", date, time, message: detail, source: "Mensaje de texto (Emma)", ...(aprobada ? { aprobada: true } : {}) }),
    });
    const j = await r.json().catch(() => ({}));
    if (env.CHATS) { try { await env.CHATS.delete("agenda:libres"); } catch {} }
    if (r.status === 409) return { ok: false, taken: true, slots: j.slots || [] };
    return { ok: r.ok && j.booked === true };
  } catch { return { ok: false }; }
}
