// Worker "gabbys-cron": cada 5 minutos le pide al sitio que marque las llamadas de regreso
// que ya tocan (ver functions/api/callback/dispatch.js). Secreto: CRON_TOKEN (el mismo del sitio).
export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(fetch("https://gabbysmaids.com/api/callback/dispatch", {
      method: "POST",
      headers: { "x-cron-token": env.CRON_TOKEN },
    }).then((r) => r.text()).then((t) => console.log(t)).catch((e) => console.log("error", String(e))));
  },
};
