-- Métricas del piloto (criterio de éxito del MVP, decidido con Eduardo 2026-11-02):
--   principal: tasa de partidos completados (≥ 60% sobre ≥ 100 búsquedas en 8 semanas)
--   apoyo: organizadores que vuelven en 30 días (≥ 40%), minutos para llenar un cupo
--   (mediana ≤ 60), confirmados que no llegan (≤ 10%), nota de los sumados (≥ 4).
-- Solo las ven los administradores (tabla administradores). También muestran los
-- reportes abiertos, que alguien debe revisar dentro de 24 h.

create table public.administradores (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);
-- Sin políticas: nadie la lee ni la escribe desde la app. Se agrega a alguien
-- con una línea en el editor SQL de Supabase (ver README → Métricas).
alter table public.administradores enable row level security;

create or replace function public.soy_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from administradores where usuario_id = auth.uid()) $$;

-- Para medir cuánto tarda en llenarse un cupo y si se llenó antes de la hora.
alter table public.postulaciones add column aceptado_en timestamptz;
alter table public.partidos add column completo_en timestamptz;

create or replace function public.marcar_tiempos_postulacion()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.estado = 'aceptado' and old.estado is distinct from 'aceptado' then new.aceptado_en := now(); end if;
  return new;
end;
$$;
create trigger postulaciones_tiempos before update of estado on public.postulaciones
  for each row execute function public.marcar_tiempos_postulacion();

create or replace function public.marcar_tiempos_partido()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.estado = 'completo' and old.estado is distinct from 'completo' then new.completo_en := now();
  elsif new.estado = 'abierto' then new.completo_en := null;
  end if;
  return new;
end;
$$;
create trigger partidos_tiempos before update of estado on public.partidos
  for each row execute function public.marcar_tiempos_partido();

revoke execute on function public.marcar_tiempos_postulacion(), public.marcar_tiempos_partido()
  from public, anon, authenticated;

-- Un partido cuenta como "completado" si llenó sus cupos antes de su hora de inicio.
-- Solo se miden partidos cuya hora ya pasó (los de hoy aún pueden llenarse).
create or replace function public.metricas_piloto(p_desde timestamptz default null)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  desde timestamptz := coalesce(p_desde, '-infinity'::timestamptz);
  r jsonb;
begin
  if not soy_admin() then raise exception 'Solo para administradores'; end if;

  with jugados as (
    select p.*, (p.estado = 'completo' and coalesce(p.completo_en, p.inicio) <= p.inicio) as completado
    from partidos p
    where p.creado_en >= desde and p.inicio < now()
  ),
  primeros as (
    select organizador_id, min(creado_en) as primero from partidos where creado_en >= desde group by 1
  ),
  vuelven as (
    select f.organizador_id,
      exists (select 1 from partidos p where p.organizador_id = f.organizador_id
        and p.creado_en > f.primero and p.creado_en <= f.primero + interval '30 days') as volvio
    from primeros f
    where f.primero <= now() - interval '30 days'
  ),
  llenados as (
    select extract(epoch from (a.aceptado_en - p.creado_en)) / 60 as minutos
    from postulaciones a join partidos p on p.id = a.partido_id
    where a.aceptado_en is not null and p.creado_en >= desde
  ),
  asistencia as (
    select a.asistio from postulaciones a join partidos p on p.id = a.partido_id
    where a.estado = 'aceptado' and a.asistio is not null and p.creado_en >= desde
  ),
  notas as (
    select c.puntaje from calificaciones c join partidos p on p.id = c.partido_id
    where c.calificado_id <> p.organizador_id and p.creado_en >= desde
  ),
  semanas as (
    select date_trunc('week', inicio at time zone 'America/Santiago')::date as semana,
      count(*) as publicadas, count(*) filter (where completado) as completadas
    from jugados group by 1
  )
  select jsonb_build_object(
    'publicadas', (select count(*) from partidos where creado_en >= desde),
    'medidas', (select count(*) from jugados),
    'completadas', (select count(*) from jugados where completado),
    'canceladas', (select count(*) from jugados where estado = 'cancelado'),
    'organizadores', (select count(*) from primeros),
    'organizadores_medibles', (select count(*) from vuelven),
    'organizadores_vuelven', (select count(*) from vuelven where volvio),
    'minutos_mediana', (select round(percentile_cont(0.5) within group (order by minutos))::int from llenados),
    'cupos_llenados', (select count(*) from llenados),
    'asistencias_marcadas', (select count(*) from asistencia),
    'faltas', (select count(*) from asistencia where not asistio),
    'nota_promedio', (select round(avg(puntaje), 2) from notas),
    'notas', (select count(*) from notas),
    'jugadores', (select count(*) from perfiles),
    'por_deporte', coalesce((select jsonb_object_agg(deporte, n) from
      (select deporte, count(*) as n from partidos where creado_en >= desde group by 1) d), '{}'::jsonb),
    'semanas', coalesce((select jsonb_agg(jsonb_build_object('semana', semana, 'publicadas', publicadas,
      'completadas', completadas) order by semana) from semanas), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;

create or replace function public.reportes_abiertos()
returns table (
  id uuid, motivo text, detalle text, creado_en timestamptz,
  autor text, reportado_id uuid, reportado text, reportes_al_mismo bigint, partido_id uuid
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not soy_admin() then raise exception 'Solo para administradores'; end if;
  return query
    select r.id, r.motivo, r.detalle, r.creado_en, a.nombre, r.reportado_id, d.nombre,
      (select count(*) from reportes x where x.reportado_id = r.reportado_id), r.partido_id
    from reportes r
    left join perfiles a on a.id = r.autor_id
    left join perfiles d on d.id = r.reportado_id
    where r.estado = 'abierto'
    order by r.creado_en;
end;
$$;

create or replace function public.marcar_reporte_revisado(p_reporte uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not soy_admin() then raise exception 'Solo para administradores'; end if;
  update reportes set estado = 'revisado' where id = p_reporte;
end;
$$;

revoke execute on function public.soy_admin(), public.metricas_piloto(timestamptz), public.reportes_abiertos(),
  public.marcar_reporte_revisado(uuid) from public, anon;
grant execute on function public.soy_admin(), public.metricas_piloto(timestamptz), public.reportes_abiertos(),
  public.marcar_reporte_revisado(uuid) to authenticated;
