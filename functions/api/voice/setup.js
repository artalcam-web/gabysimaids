// Configura a Andrea en Retell para la liga de anticipo: agrega la función send_booking_link,
// la regla en su prompt (con el prompt maestro actual) y el webhook de fin de llamada.
// Protegido con SETUP_TOKEN. GET = ver estado; POST = aplicar.
import { getVoicePrompt, stripMaster, pushVoicePrompt } from "../../../lib/retell.js";
import { DEFAULT_MASTER, getPromptConfig } from "../../../lib/assistant.js";

const API = "https://api.retellai.com";
const json = (o, s = 200) => new Response(JSON.stringify(o, null, 2), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const hdr = (env) => ({ authorization: "Bearer " + env.RETELL_API_KEY, "content-type": "application/json" });

export const LINK_VOICE_RULE = `Liga de pago del anticipo: cuando el cliente quiera apartar su cita y ya tengas su nombre, dirección y el día que quiere, dile que la cita se aparta con un anticipo de 50 dólares que se descuenta del total, y ofrece PRIMERO pagarlo por Zelle al (201) 951-0175, a nombre de Gabriela Euceda. Solo si el cliente pide pagar con tarjeta, usa la función send_booking_link para mandarle la liga de pago por mensaje de texto a este mismo número y dile que revise sus mensajes. Gabby le confirma la hora en cuanto reciba el anticipo. No leas la liga en voz alta.`;

const TOOL = (origin) => ({
  type: "custom",
  name: "send_booking_link",
  description: "Texts the caller the secure link to pay the $50 deposit by card. Offer Zelle first; use this only if the caller asks to pay by card.",
  url: origin + "/api/voice/send-link",
  speak_during_execution: true,
  execution_message_description: "Say you are sending the link by text message right now.",
  speak_after_execution: true,
  timeout_ms: 10000,
  parameters: {
    type: "object",
    properties: {
      name: { type: "string", description: "Caller's first name" },
      language: { type: "string", description: "Language of the call: en or es" },
    },
    required: ["language"],
  },
});

function authed(request, env) {
  const t = request.headers.get("x-setup-token") || new URL(request.url).searchParams.get("token") || "";
  return env.SETUP_TOKEN && t.length === env.SETUP_TOKEN.length && t === env.SETUP_TOKEN;
}

async function status(env) {
  const a = await (await fetch(API + "/get-agent/" + env.RETELL_AGENT_ID, { headers: hdr(env) })).json();
  const llmId = a.response_engine && a.response_engine.llm_id;
  const l = await (await fetch(API + "/get-retell-llm/" + llmId, { headers: hdr(env) })).json();
  return {
    agent_webhook_url: a.webhook_url || null, webhook_events: a.webhook_events || null,
    llm_id: llmId,
    tools: (l.general_tools || []).map((t) => ({ name: t.name, type: t.type, url: t.url })),
    prompt_has_link_rule: (l.general_prompt || "").includes("send_booking_link"),
    prompt_has_50: (l.general_prompt || "").includes("$50"),
  };
}

export async function onRequestGet({ request, env }) {
  if (!authed(request, env)) return json({ error: "forbidden" }, 403);
  return json(await status(env));
}

export async function onRequestPost({ request, env }) {
  if (!authed(request, env)) return json({ error: "forbidden" }, 403);
  const origin = "https://gabbysmaids.com";
  const before = await status(env);
  // 1) Función send_booking_link (conserva las demás funciones).
  const l = await (await fetch(API + "/get-retell-llm/" + before.llm_id, { headers: hdr(env) })).json();
  const tools = (l.general_tools || []).filter((t) => t.name !== "send_booking_link");
  tools.push(TOOL(origin));
  const r1 = await fetch(API + "/update-retell-llm/" + before.llm_id, { method: "PATCH", headers: hdr(env), body: JSON.stringify({ general_tools: tools }) });
  if (!r1.ok) return json({ step: "tools", error: (await r1.text()).slice(0, 400) }, 500);
  // 2) Prompt: reglas de voz + regla de la liga + prompt maestro actual.
  const cfg = await getPromptConfig(env, true);
  let rules = cfg.voice_rules != null ? cfg.voice_rules : stripMaster((await getVoicePrompt(env)).prompt);
  rules = rules.split("\n\n").filter((p) => !p.startsWith("Liga de pago del anticipo:")).join("\n\n").trim() + "\n\n" + LINK_VOICE_RULE;
  if (env.CHATS && !(await env.CHATS.get("config:retell_backup_link"))) {
    await env.CHATS.put("config:retell_backup_link", JSON.stringify({ at: new Date().toISOString(), prompt: l.general_prompt, tools: l.general_tools }));
  }
  await pushVoicePrompt(env, rules, cfg.master || DEFAULT_MASTER);
  if (cfg.voice_rules != null && env.CHATS) await env.CHATS.put("config:prompt", JSON.stringify({ ...cfg, voice_rules: rules }));
  // 3) Webhook de fin de llamada.
  const r3 = await fetch(API + "/update-agent/" + env.RETELL_AGENT_ID, { method: "PATCH", headers: hdr(env), body: JSON.stringify({ webhook_url: origin + "/api/voice/events", webhook_events: ["call_started", "call_ended", "call_analyzed"] }) });
  if (!r3.ok) return json({ step: "webhook", error: (await r3.text()).slice(0, 400) }, 500);
  try { await fetch(API + "/publish-agent/" + env.RETELL_AGENT_ID, { method: "POST", headers: hdr(env) }); } catch {}
  return json({ before, after: await status(env) });
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
