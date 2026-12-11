// Conexión con Retell: lee y actualiza el prompt del agente de llamadas, y suma minutos.
const API = "https://api.retellai.com";
const hdr = (env) => ({ authorization: "Bearer " + env.RETELL_API_KEY, "content-type": "application/json" });

export const MASTER_START = "### PROMPT MAESTRO (se edita en el admin del sitio; no editar aquí) ###";
export const MASTER_END = "### FIN DEL PROMPT MAESTRO ###";

async function llmId(env) {
  const r = await fetch(API + "/get-agent/" + encodeURIComponent(env.RETELL_AGENT_ID), { headers: hdr(env) });
  if (!r.ok) throw new Error("get-agent " + r.status);
  const a = await r.json();
  const id = a.response_engine && a.response_engine.llm_id;
  if (!id) throw new Error("el agente no usa un Retell LLM");
  return id;
}

export async function getVoicePrompt(env) {
  const id = await llmId(env);
  const r = await fetch(API + "/get-retell-llm/" + encodeURIComponent(id), { headers: hdr(env) });
  if (!r.ok) throw new Error("get-retell-llm " + r.status);
  const l = await r.json();
  return { llmId: id, prompt: l.general_prompt || "" };
}

// Quita el bloque del prompt maestro para quedarse solo con las reglas de llamada.
export function stripMaster(prompt) {
  const a = prompt.indexOf(MASTER_START), b = prompt.indexOf(MASTER_END);
  if (a === -1 || b === -1) return prompt.trim();
  return (prompt.slice(0, a) + prompt.slice(b + MASTER_END.length)).trim();
}

export function buildVoicePrompt(voiceRules, master) {
  return (voiceRules || "").trim() + "\n\n" + MASTER_START + "\n" +
    "La información del negocio de esta sección es la oficial y manda sobre cualquier otro dato.\n\n" +
    (master || "").trim() + "\n" + MASTER_END;
}

export async function pushVoicePrompt(env, voiceRules, master) {
  const { llmId: id } = await getVoicePrompt(env);
  const r = await fetch(API + "/update-retell-llm/" + encodeURIComponent(id), {
    method: "PATCH", headers: hdr(env), body: JSON.stringify({ general_prompt: buildVoicePrompt(voiceRules, master) }),
  });
  if (!r.ok) throw new Error("update-retell-llm " + r.status + " " + (await r.text()).slice(0, 200));
  // Publicar para que también lo use la versión publicada del agente (si la hay).
  try { await fetch(API + "/publish-agent/" + encodeURIComponent(env.RETELL_AGENT_ID), { method: "POST", headers: hdr(env) }); } catch {}
}

// Llamadas del agente desde una fecha (ms), con duración y costo de Retell.
export async function callsSince(env, fromMs) {
  const out = [];
  let pagination_key;
  for (let page = 0; page < 20; page++) {
    const body = { sort_order: "descending", limit: 1000, filter_criteria: { agent: [{ agent_id: env.RETELL_AGENT_ID }] } };
    if (pagination_key) body.pagination_key = pagination_key;
    const r = await fetch(API + "/v3/list-calls", { method: "POST", headers: hdr(env), body: JSON.stringify(body) });
    if (!r.ok) throw new Error("list-calls " + r.status);
    const j = await r.json();
    const arr = Array.isArray(j) ? j : (j.items || j.calls || []);
    let older = false;
    for (const c of arr) {
      if (!c.start_timestamp) continue;
      if (c.start_timestamp < fromMs) { older = true; continue; }
      const cost = c.call_cost || {};
      out.push({
        start: c.start_timestamp,
        seconds: cost.total_duration_seconds || Math.round((c.duration_ms || ((c.end_timestamp || c.start_timestamp) - c.start_timestamp)) / 1000),
        cents: typeof cost.combined_cost === "number" ? cost.combined_cost : null,
      });
    }
    pagination_key = (!Array.isArray(j) && j.pagination_key) || (arr.length ? arr[arr.length - 1].call_id : null);
    if (older || arr.length < 1000 || !pagination_key) break;
  }
  return out;
}
