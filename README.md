# Galletapp

Web móvil para completar partidos a los que les faltan 1 a 3 jugadores el mismo día: fútbol (5, 6 y 7), pádel,
tenis (singles y dobles), básquetbol (3x3 y 5x5) y vóleibol (2x2, 4x4 y 6x6). Gratis para todos. Piloto en Santiago.

## Cómo funciona

- **Organizador:** publica deporte, formato, cancha, hora (próximas 24 h), nivel y cuántos faltan. Acepta o rechaza a quienes se apuntan, marca asistencia y califica.
- **Jugador:** entra con su celular (código por SMS), arma un perfil simple (nombre, foto, deportes que juega, posición si juega fútbol, distancia máxima, zona) y se apunta a partidos cerca de sus deportes.
- **Búsqueda que se amplía:** un partido se muestra y se avisa a jugadores a 5 km; a los 15 min, a 10 km; a los 30 min, a 20 km. Nunca más lejos que la distancia máxima del jugador.
- **Confianza:** calificaciones de 1 a 5 entre participantes. Si un confirmado no llega, cuenta como falta y una nota de 1. Con 2 faltas en 90 días queda bloqueado 14 días.
- **Contacto:** organizador y confirmados ven sus teléfonos y se escriben por WhatsApp. El pago se hace directo al organizador.
- **Avisos:** notificaciones en el celular (web push) cuando hay un partido cerca, alguien se apunta, te confirman, alguien se baja o se cancela.

## Estructura

Sigue la misma forma de trabajo que Cierra, con Supabase en lugar de un backend propio:

| Pieza | Qué usa |
|---|---|
| Pantallas | React + Vite + TypeScript + Tailwind (`frontend/`) |
| Hosting | Vercel, con vista previa por PR |
| Base de datos, login por SMS y fotos | Supabase (Postgres) |
| Lógica de negocio | Funciones en la base (`supabase/migrations`) |
| Avisos | Función de Vercel `frontend/api/avisos.ts` + `pg_cron` |
| Errores | Sentry |
| Pruebas | GitHub Actions, obligatorio para unir |

**Ambiente:** por ahora uno solo, `main`, con un proyecto de Supabase y Vercel. Un ambiente de prueba separado (`staging`) se suma al lanzar al público.
Flujo: rama de trabajo → PR a `main` (con vista previa de Vercel) → unir. Las migraciones se aplican solas al unir.

Reglas para quien programe: ver [CLAUDE.md](CLAUDE.md).

## Puesta en marcha (una vez)

1. **Supabase:** crea un proyecto `galletapp` en región São Paulo.
   En Authentication → Sign In / Providers → Phone, actívalo y conecta un proveedor de SMS (Twilio, Vonage o MessageBird).
   Para probar sin pagar SMS, agrega números de prueba con código fijo en "Test phone numbers".
2. **GitHub:** en Settings → Secrets and variables → Actions agrega `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` y `SUPABASE_ACCESS_TOKEN`.
   Luego en Actions → Migraciones → Run workflow para crear las tablas.
3. **Reglas de rama:** en Settings → Rules, protege `main`: exigir PR y los checks `frontend` y `base-de-datos`.
4. **Vercel:** importa el repo con *Root Directory* `frontend`. Production Branch: `main`.
   Variables (de `frontend/.env.example`) para *Production* y *Preview*.
   Claves de avisos: `npx web-push generate-vapid-keys`.
5. **Avisos periódicos:** en el proyecto Supabase activa `pg_cron` y `pg_net` y ejecuta:

   ```sql
   select cron.schedule('avisos-galletapp', '*/5 * * * *', $$
     select net.http_post(
       url := 'https://DOMINIO-DE-LA-APP/api/avisos',
       headers := jsonb_build_object('Authorization', 'Bearer TU_CRON_SECRET')
     )
   $$);
   ```

## Desarrollo local

```sh
cd frontend
cp .env.example .env.local   # completar con el proyecto de Supabase
npm install
npm run dev                  # http://localhost:5173
```

Pruebas de la base (necesita un Postgres 16 local vacío y las variables `PG*`):

```sh
./supabase/tests/correr.sh
```

## Apps para iPhone y Android (Capacitor)

La misma app React va dentro de una app nativa (`frontend/ios`, `frontend/android`), con ubicación, vibración, hoja de compartir y avisos nativos. La web en Vercel sigue igual.

```bash
cd frontend
npm run build && npx cap sync      # copia dist/ a los proyectos nativos (Capacitor pide Node 24+)
npx cap open ios                   # abre Xcode (Mac)
npx cap open android               # abre Android Studio
```

- Íconos y pantalla de carga: `frontend/assets/` → `npx @capacitor/assets generate`.
- El workflow **Apps** compila Android (deja un APK de prueba descargable) y iPhone (simulador) en cada PR que toque lo nativo.
- Identificador: `cl.galletapp.app`.

### Avisos nativos (cuando existan las cuentas)

1. **iPhone (APNs):** en Apple Developer crear una llave de APNs (.p8). En Vercel: `APNS_KEY_P8` (contenido de la llave), `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID=cl.galletapp.app` (y `APNS_SANDBOX=1` para builds de Xcode). En Xcode: Signing & Capabilities → + Push Notifications.
2. **Android (FCM):** crear proyecto en Firebase, agregar la app Android `cl.galletapp.app`, bajar `google-services.json` a `frontend/android/app/`. En Vercel: `FIREBASE_SERVICE_ACCOUNT` (JSON de una cuenta de servicio con permiso de Firebase Messaging).
3. Compilar la app con `VITE_PUSH_NATIVO=1`. Sin eso la app no pide permiso de avisos (Android se cae si falta `google-services.json`).

### Enlaces que abren la app

Android ya declara `https://galletapp.vercel.app/partido/…`. Falta publicar `/.well-known/assetlinks.json` (huella SHA-256 de la firma de Play) y `/.well-known/apple-app-site-association` (Team ID) cuando existan las cuentas, y activar Associated Domains en Xcode.

### Requisitos de las tiendas ya cubiertos

Borrar cuenta (Perfil → Borrar mi cuenta, y `/borrar-cuenta` para Google), reportar y bloquear personas (botón ⋯), política de privacidad (`/privacidad`) y términos (`/terminos`). Los reportes llegan a la tabla `reportes` (panel de Supabase) y hay que revisarlos dentro de 24 h.

## Fuera de esta versión

Buscar equipo rival y pagos dentro de la app quedan para una segunda etapa.
