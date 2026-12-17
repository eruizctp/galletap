# Galletapp — manual para agentes

Web móvil para completar partidos de fútbol, pádel, tenis, básquetbol y vóleibol a los que les faltan 1 a 3 jugadores el mismo día. Gratis para todos; piloto en Santiago. Usuario principal: el organizador. Se escribe en español (Chile), en código, commits, PRs y textos de la app.

## Estructura (igual a Cierra, con Supabase en vez de backend propio)

```
.github/workflows/   ci.yml (obligatorio) · migraciones.yml (aplica migraciones por ambiente)
frontend/            React + Vite + TypeScript + Tailwind, publicado en Vercel
  src/paginas/       una pantalla por archivo
  src/componentes/   piezas reutilizables
  src/lib/           cliente Supabase, tipos, textos, ubicación
  api/avisos.ts      función de Vercel que envía los avisos web push
  vercel.json        rutas y cabeceras de seguridad (CSP)
supabase/
  migrations/        cambios de base versionados (Supabase CLI), en orden de fecha
  tests/             pruebas de reglas sobre Postgres (correr.sh)
  config.toml        configuración local de Supabase CLI
```

## Forma de trabajo con Eduardo (decidida 2026-12-15)

- Cuando Eduardo pide algo, Claude lo hace completo sin preguntar en cada paso: rama, código, migración, pruebas, PR y vista previa.
- Eduardo revisa **maquetas**: con cada cambio de pantallas, Claude le muestra capturas de las pantallas nuevas o cambiadas (celular, 390 px) y él aprueba o pide ajustes.
- Cuando Eduardo aprueba las maquetas, ese es el visto bueno para unir el PR a `main` (producción). Sin aprobación no se une.

## Ambientes y ramas

- Por ahora hay **un solo ambiente**: `main` → proyecto Supabase "galletapp" y Vercel. La app aún no está abierta al público.
- Dominio: **https://www.galletapp.cl** (`galletapp.cl` redirige a www; `galletapp.vercel.app` sigue funcionando). Vercel y Supabase están en el equipo/organización "Impulse AI" (Vercel `lrencoret-1882s-projects`).
- Flujo: rama de trabajo → PR a `main` (Vercel deja una vista previa por PR) → unir.
- Nunca se trabaja directo en `main`.
- Un ambiente `staging` separado (otro proyecto Supabase) se suma en el lanzamiento al público (go to market), decidido con Eduardo el 2026-10-30.

## Reglas

- **La lógica de negocio vive en la base**, como funciones RPC `security definer` en `supabase/migrations`. El frontend solo las llama. Nada de reglas solo en el frontend.
- **Cambios de base solo con una migración nueva** (`supabase migration new <nombre>`), nunca editando una migración ya unida ni a mano en el panel. `migraciones.yml` las aplica sola al unir a `main`.
- Toda regla nueva va con su prueba en `supabase/tests/flujo.sql` (o un archivo nuevo) y su verificación en `correr.sh`.
- Las tablas tienen RLS activo. Los teléfonos solo se entregan entre organizador y confirmados (`contactos_partido`).
- Variables `VITE_*` son públicas (van al navegador). Las claves secretas (`SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`) solo en Vercel, sin prefijo.
- Antes de abrir un PR: `cd frontend && npm run typecheck && npm run lint && npm run build`, y `supabase/tests/correr.sh` con un Postgres local.

## Diseño

- Design system: https://claude.ai/artifact/1wHFQs2wWPA7VUcVKjzJyU (colores, tipografía, espacios, radios, componentes y tono). Leer su README antes de crear o cambiar pantallas.
- Los colores son variables en `frontend/src/index.css` con los mismos nombres que el design system, en tema claro y oscuro. Nunca colores fijos de Tailwind (`text-white`, `red-700`…).
- Texto sobre `verde` en `sobre-verde`; bordes de controles en `borde-control`; horas en 24 h.
- Cada deporte tiene color (`--deporte-*`), ícono y dibujo de cancha (`componentes/Deporte.tsx`). La clase `tema-<deporte>` (función `tema()` en `lib/textos.ts`) cambia `--verde` y `--brillo` al color del deporte, así botones, chips y cupos se tiñen solos.
- Cada partido puede llevar foto de la cancha (`partidos.foto_url`, bucket `fotos`, ruta `<uid>/partidos/…`). Sin foto se usa la portada del deporte en `frontend/public/canchas/` (generadas con `scripts/portadas_canchas.py`).
- Jugar es un mazo de cartas: derecha = me apunto, izquierda = paso (los pasados se guardan en el celular).

## Reglas del producto (decididas con Eduardo, 2026-10-29)

- Partidos solo dentro de las próximas 24 h; 1 a 3 cupos; nivel recreativo / intermedio / competitivo.
- Radio de búsqueda: 5 km los primeros 15 min, 10 km hasta los 30 min, luego 20 km; nunca más que la distancia máxima del jugador (1–20 km).
- Organizador acepta o rechaza; al llenarse los cupos el partido queda completo.
- No llegar = falta + nota 1. Dos faltas en 90 días = bloqueo de 14 días.
- Sin pagos en la app. Fuera de esta etapa: buscar equipo rival y pagos.

## Más deportes y modelo gratis (decidido con Eduardo, 2026-12-15)

- La app es gratis para organizadores y jugadores: no se cobra nada, ni suscripción ni comisión.
- Deportes y formatos (jugadores por equipo), definidos en `modalidad_valida()` y en `DEPORTES` de `frontend/src/lib/textos.ts` (deben calzar): fútbol 5/6/7, pádel dobles, tenis singles/dobles, básquetbol 3x3/5x5, vóleibol 2x2/4x4/6x6.
- No pueden faltar más jugadores de los que caben: cupos < 2 × formato (tenis singles: 1).
- Cada perfil elige sus deportes (`perfiles.deportes`) y solo ve y recibe avisos de partidos de esos deportes. La posición solo se pide para fútbol.

## Confianza y métricas (decidido con Eduardo, 2026-12-17: primero web, tiendas después)

- Reportar y bloquear (`reportar`, `bloquear`; con bloqueo no se ven partidos ni avisos en ningún sentido), borrar cuenta (`eliminar_cuenta`), `/privacidad`, `/terminos` y `/borrar-cuenta`.
- `/metricas` (solo `administradores`): `metricas_piloto()` mide el criterio del MVP; un partido está "completado" si llenó sus cupos antes de su hora (`partidos.completo_en`). `reportes_abiertos()` y `marcar_reporte_revisado()` para revisar reportes en menos de 24 h.

## Trampas conocidas

- El login es con correo + contraseña o con Google (Supabase Auth, mínimo 8 caracteres). El correo gratis de Supabase solo llega a miembros del equipo: para confirmar cuentas o recuperar claves de usuarios reales hace falta un SMTP propio (Resend u otro). Google no entrega celular: cada jugador lo escribe en su perfil y se guarda en `celulares` (solo la ve su dueño). Sin celular no se puede publicar ni postular.
- Una vista previa de Vercel solo puede volver de Google si su dirección está en las Redirect URLs de Supabase (comodín `galletapp-*-lrencoret-1882s-projects.vercel.app/**`).
- En iPhone los avisos web push solo funcionan si la app se agregó a la pantalla de inicio.
- El cron de avisos (`pg_cron` + `pg_net` llamando a `/api/avisos`) se configura una vez por proyecto Supabase; ver README.
