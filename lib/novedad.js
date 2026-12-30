// Le pasa a Emma (Salyum) lo que hizo un cliente, para que se lo cuente a Gabby por teléfono y reciba instrucciones.
// canal "texto": el cliente está platicando por mensaje, así que Salyum le contesta por ahí y no le llama.
// Usa REPORT_TOKEN, la misma clave con la que Salyum manda los reportes al sitio.
export async function novedad(env, { texto, pregunta = "", clave, tel, urgente = false, canal = "", sinLlamadas = false }) {
  if (!env.REPORT_TOKEN || !texto) return false;
  try {
    const r = await fetch("https://salyum.com/webhook/llamadas-ia/novedad/gabbysmaids", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { "content-type": "application/json", "x-report-token": env.REPORT_TOKEN },
      body: JSON.stringify({ texto, pregunta, clave, tel, urgente, canal, sinLlamadas }),
    });
    return r.ok;
  } catch { return false; }
}
