import type { CapacitorConfig } from "@capacitor/cli";

// App para App Store y Google Play: la misma web (carpeta dist) dentro de una
// app nativa. Compilar: npm run build && npx cap sync. Ver README → "Apps".
const config: CapacitorConfig = {
  appId: "cl.galletapp.app",
  appName: "Galletapp",
  webDir: "dist",
  backgroundColor: "#08110b",
  ios: {
    contentInset: "never",
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: "#08110b",
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
