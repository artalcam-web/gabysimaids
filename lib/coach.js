// Revisión de ventas de cada llamada: lee la transcripción y da una opinión corta y concreta
// sobre cómo vendió Andrea y qué mejorar. Se manda al dueño junto con el aviso de la llamada.
import { MODELS } from "./assistant.js";

const COACH_PROMPT = `Eres un coach de ventas para Gabby's Maids (limpieza de casas en Union City, NJ; $99/hora especial de diciembre, anticipo $50, Zelle primero). Andrea es la recepcionista de IA que contesta las llamadas.
Lee la transcripción y responde en español, máximo 3 líneas cortas, sin saludos:
1) Resultado: ¿agendó, dejó datos, o se perdió? (una frase)
2) Error principal de Andrea, si hubo (por ejemplo: dijo que no a algo, no pidió la cita, no pidió datos, no ofreció extra, no resolvió una objeción).
3) Qué hacer ahora para cerrar esa venta (seguimiento concreto con ese cliente).
Si la llamada fue prueba, número equivocado o colgaron sin hablar, dilo en una línea.`;

export async function coachCall(env, transcript) {
  const t = (transcript || "").trim();
  if (!env.AI || t.length < 40) return "";
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, {
        messages: [{ role: "system", content: COACH_PROMPT }, { role: "user", content: t.slice(-6000) }],
        max_tokens: 220, temperature: 0.3,
      });
      const text = (out && (out.response || out.result?.response) || "").trim();
      if (text) return text;
    } catch {}
  }
  return "";
}
