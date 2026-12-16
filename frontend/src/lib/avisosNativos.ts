import { PushNotifications } from "@capacitor/push-notifications";
import { supabase } from "./supabase/navegador";
import { esNativo, plataforma } from "./plataforma";

// Avisos en la app instalada: APNs en iPhone, Firebase (FCM) en Android.
// Se activan con VITE_PUSH_NATIVO=1 cuando el proyecto ya tiene sus llaves
// (sin google-services.json, Android se cae al registrar).
export const pushNativoDisponible = esNativo && import.meta.env.VITE_PUSH_NATIVO === "1";

export type EstadoPermiso = "concedido" | "denegado" | "preguntar";

export async function permisoAvisos(): Promise<EstadoPermiso> {
  const { receive } = await PushNotifications.checkPermissions();
  return receive === "granted" ? "concedido" : receive === "denied" ? "denegado" : "preguntar";
}

// Pide permiso (si falta), registra el celular y guarda su token.
export async function registrarAvisosNativos(): Promise<EstadoPermiso> {
  let permiso = await permisoAvisos();
  if (permiso === "preguntar") {
    const r = await PushNotifications.requestPermissions();
    permiso = r.receive === "granted" ? "concedido" : "denegado";
  }
  if (permiso !== "concedido") return permiso;

  await PushNotifications.removeAllListeners();
  await PushNotifications.addListener("registration", async ({ value }) => {
    const {
      data: { user },
    } = await supabase().auth.getUser();
    if (!user) return;
    await supabase()
      .from("suscripciones_push")
      .upsert({ endpoint: value, usuario_id: user.id, tipo: plataforma === "ios" ? "apns" : "fcm" });
  });
  escucharToques();
  await PushNotifications.register();
  return permiso;
}

// Al tocar un aviso se abre la pantalla que trae (por ejemplo /partido/…).
function escucharToques() {
  PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
    const url = (notification.data as { url?: string } | undefined)?.url;
    if (url?.startsWith("/")) window.dispatchEvent(new CustomEvent("galletapp:ir", { detail: url }));
  });
}
