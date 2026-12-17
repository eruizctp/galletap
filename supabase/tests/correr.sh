#!/usr/bin/env bash
# Aplica todas las migraciones sobre un Postgres vacío que imita Supabase y
# corre las pruebas de reglas. Usa las variables PG* estándar (PGHOST, PGUSER…).
set -euo pipefail
cd "$(dirname "$0")/../.."

archivos=(-f supabase/tests/stub_supabase.sql)
for m in supabase/migrations/*.sql; do archivos+=(-f "$m"); done
archivos+=(-f supabase/tests/flujo.sql -f supabase/tests/avisos.sql -f supabase/tests/google.sql -f supabase/tests/deportes.sql -f supabase/tests/tiendas.sql -f supabase/tests/metricas.sql -f supabase/tests/fotos.sql)

salida=$(psql -v ON_ERROR_STOP=1 -q "${archivos[@]}" 2>&1)
echo "$salida"

revisar() {
  if ! grep -qE "$1" <<<"$salida"; then
    echo "FALLÓ: se esperaba /$1/"
    exit 1
  fi
}
revisar "t0 +\| Cerca 3km; $"
revisar "t20 +\| Cerca 3km; Medio 8km; $"
revisar "t40 +\| Cerca 3km; Medio 8km; $"
revisar "estado_tras_aceptar +\| completo"
revisar "estado_tras_retiro +\| abierto"
revisar "faltas_1 +\| 1 bloq=false"
revisar "faltas_2 +\| 2 bloq=true prom=1.00"
revisar "bloqueado_ve +\| 0"
revisar "quedan_tras_enviar"
revisar "google_sin_celular Agrega tu celular"
revisar "google_ve_su_celular 1"
revisar "otro_ve_celulares 0"
revisar "celular_invalido rechazado"
revisar "google_con_celular true"
revisar "contacto_google \\+56955555555"
revisar "ve_cerca +\| padel 2"
revisar "ve_medio +\| nada"
revisar "aviso_padel +\| Cerca 3km: Falta 1 para pádel$"
revisar "formato_invalido +\| rechazado"
revisar "tenis_singles_2 +\| rechazado"
revisar "basquet_3x3 +\| aceptado"
revisar "sin_deporte +\| futbol"
revisar "perfil_sin_deportes +\| rechazado"
revisar "perfil_deporte_raro +\| rechazado"
revisar "foto +\| guardada"
revisar "foto_mala +\| rechazado"
revisar "antes +\| ve con aviso$"
revisar "bloqueo_jugador +\| no ve sin aviso$"
revisar "mis_bloqueados +\| Organizador$"
revisar "postular_bloqueado +\| rechazado"
revisar "desbloqueo +\| ve con aviso$"
revisar "postulacion_tras_bloqueo +\| rechazado"
revisar "bloqueo_organizador +\| no ve sin aviso$"
revisar "reporte +\| ofensivo Insultos en el chat bloq=true$"
revisar "reporte_propio +\| rechazado"
revisar "reporte_motivo +\| rechazado"
revisar "leer_reportes +\| 0$"
revisar "leer_bloqueos_ajenos +\| 0$"
revisar "antes_de_borrar +\| completo"
revisar "borrada +\| 0 usuario 0 perfil 0 post 0 bloq 1 reporte_anonimo$"
revisar "cupo_liberado +\| abierto"
revisar "borrar_sin_sesion +\| rechazado"
revisar "tiempos +\| true true$"
revisar "reabierto +\| sin_marca$"
revisar "soy_admin +\| false$"
revisar "metricas_sin_admin +\| rechazado"
revisar "reportes_sin_admin +\| rechazado"
revisar "leer_admins +\| 0$"
revisar "admin +\| true$"
revisar "metricas +\| pub=5 med=4 comp=1 canc=1 orgs=3 medibles=2 vuelven=1 min=60 asis=2 faltas=1 nota=5.00/1$"
revisar "metricas_desde +\| 2$"
revisar "reportes_abiertos +\| [1-9]"
revisar "tras_revisar +\| 0$"
revisar "fotos_veo_propias 1$"
echo "Todas las pruebas de la base pasaron ✓"
