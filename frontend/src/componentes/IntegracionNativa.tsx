import { useEffect } from "react";
import { useNavigate } from "react-router";
import { App } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { esNativo, plataforma } from "@/lib/plataforma";

// Solo en la app instalada: enlaces que abren la app, botón atrás de Android,
// barra de estado y pantalla de carga. En la web no hace nada.
export default function IntegracionNativa() {
  const navegar = useNavigate();

  useEffect(() => {
    if (!esNativo) return;
    SplashScreen.hide().catch(() => {});
    if (plataforma === "android") {
      StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
    }
    StatusBar.setStyle({ style: Style.Default }).catch(() => {});

    const ir = (ruta: string) => navegar(ruta);
    const alTocarAviso = (e: Event) => ir((e as CustomEvent<string>).detail);
    window.addEventListener("galletapp:ir", alTocarAviso);

    // https://galletapp.vercel.app/partido/… abre esa pantalla dentro de la app.
    const enlace = App.addListener("appUrlOpen", ({ url }) => {
      const destino = new URL(url);
      ir(destino.pathname + destino.search);
    });
    const atras = App.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack) window.history.back();
      else App.exitApp();
    });
    return () => {
      window.removeEventListener("galletapp:ir", alTocarAviso);
      enlace.then((l) => l.remove());
      atras.then((l) => l.remove());
    };
  }, [navegar]);

  return null;
}
