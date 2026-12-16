import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { apnsConfigurado, enviarApns, enviarFcm, fcmConfigurado, type Resultado } from "./_nativo";

// Envía los avisos pendientes (partidos cerca, postulaciones, confirmaciones).
// Lo llama un cron cada 5 minutos con "Authorization: Bearer CRON_SECRET",
// y también la app justo después de publicar o postular, para no esperar.
// Función de Vercel (carpeta api/ del proyecto frontend).

// La app instalada llama desde capacitor://localhost (iPhone) o https://localhost (Android).
const ORIGENES_APP = ["capacitor://localhost", "https://localhost"];

function cors(req: Request, r: Response) {
  const origen = req.headers.get("origin");
  if (origen && ORIGENES_APP.includes(origen)) {
    r.headers.set("access-control-allow-origin", origen);
    r.headers.set("access-control-allow-headers", "authorization, content-type");
    r.headers.set("access-control-allow-methods", "POST, OPTIONS");
    r.headers.set("vary", "origin");
  }
  return r;
}

export async function OPTIONS(req: Request) {
  return cors(req, new Response(null, { status: 204 }));
}
export async function POST(req: Request) {
  return cors(req, await enviar(req));
}
export async function GET(req: Request) {
  return enviar(req);
}

async function enviar(req: Request) {
  const { VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PRIVATE_KEY, VITE_VAPID_PUBLIC_KEY, CRON_SECRET } =
    process.env;
  if (!VITE_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VAPID_PRIVATE_KEY || !VITE_VAPID_PUBLIC_KEY) {
    return Response.json({ error: "Faltan variables de entorno" }, { status: 500 });
  }

  const admin = createClient(VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  // Acepta el secreto del cron o un usuario con sesión válida.
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const esCron = !!CRON_SECRET && token === CRON_SECRET;
  if (!esCron) {
    const { data } = token ? await admin.auth.getUser(token) : { data: { user: null } };
    if (!data.user) return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  webpush.setVapidDetails("mailto:hola@galletapp.cl", VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  const { data: avisos, error } = await admin.rpc("avisos_por_enviar");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!avisos?.length) return Response.json({ enviados: 0 });

  const usuarios = [...new Set(avisos.map((a: { usuario_id: string }) => a.usuario_id))];
  const { data: subs } = await admin.from("suscripciones_push").select("*").in("usuario_id", usuarios);

  type Sub = { endpoint: string; usuario_id: string; tipo: string; p256dh: string | null; auth: string | null };
  const todas = (subs ?? []) as Sub[];
  const muertas: string[] = [];
  const anotar = (r: Map<string, Resultado>) => {
    let ok = 0;
    for (const [token, res] of r) {
      if (res === "ok") ok++;
      else if (res === "token-muerto") muertas.push(token);
    }
    return ok;
  };

  let enviados = 0;
  for (const aviso of avisos as { clave: string; usuario_id: string; titulo: string; cuerpo: string; url: string }[]) {
    // Se marca antes de enviar para que dos llamadas simultáneas no lo repitan.
    const { error: dup } = await admin.from("avisos_enviados").insert({ clave: aviso.clave, usuario_id: aviso.usuario_id });
    if (dup) continue;
    const delUsuario = todas.filter((x) => x.usuario_id === aviso.usuario_id);

    for (const s of delUsuario.filter((x) => x.tipo === "web")) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh!, auth: s.auth! } },
          JSON.stringify(aviso),
          { TTL: 3600 },
        );
        enviados++;
      } catch (e) {
        const codigo = (e as { statusCode?: number }).statusCode;
        if (codigo === 404 || codigo === 410) muertas.push(s.endpoint);
      }
    }
    const tokens = (tipo: string) => delUsuario.filter((x) => x.tipo === tipo).map((x) => x.endpoint);
    if (apnsConfigurado()) enviados += anotar(await enviarApns(tokens("apns"), aviso));
    if (fcmConfigurado()) enviados += anotar(await enviarFcm(tokens("fcm"), aviso).catch(() => new Map()));
  }
  if (muertas.length) await admin.from("suscripciones_push").delete().in("endpoint", muertas);
  return Response.json({ enviados });
}
