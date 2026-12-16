import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Share } from "@capacitor/share";

// Diferencias entre la web y la app instalada (iPhone / Android con Capacitor).

export const esNativo = Capacitor.isNativePlatform();
export const plataforma = Capacitor.getPlatform() as "web" | "ios" | "android";

// Dirección pública de la web. En la app los archivos vienen dentro del
// celular, así que las llamadas a /api y los enlaces para compartir usan esta.
export const URL_APP = (import.meta.env.VITE_URL_APP as string | undefined) ?? "https://galletapp.vercel.app";

export function urlApi(ruta: string) {
  return esNativo ? `${URL_APP}${ruta}` : ruta;
}

// Enlace público a una pantalla (para compartir por WhatsApp).
export function enlacePublico(ruta: string) {
  return esNativo ? `${URL_APP}${ruta}` : `${window.location.origin}${ruta}`;
}

// Vibración corta al deslizar una carta o confirmar algo.
export function vibrar(tipo: "toque" | "exito" = "toque") {
  if (esNativo) {
    const p = tipo === "exito" ? Haptics.notification({ type: NotificationType.Success }) : Haptics.impact({ style: ImpactStyle.Light });
    p.catch(() => {});
  } else {
    navigator.vibrate?.(tipo === "exito" ? [15, 60, 25] : 10);
  }
}

// Hoja de compartir del sistema; en un computador sin ella, abre WhatsApp.
export async function compartir(texto: string, url: string) {
  if (esNativo) {
    await Share.share({ text: texto, url }).catch(() => {});
  } else if (navigator.share) {
    await navigator.share({ text: texto, url }).catch(() => {});
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`);
  }
}
