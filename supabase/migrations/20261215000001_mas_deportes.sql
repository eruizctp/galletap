-- Galletapp: más deportes, no solo fútbol, y foto de la cancha (decidido con Eduardo, 2026-12-15).
-- Cada partido tiene un deporte y un formato (jugadores por equipo):
--   fútbol 5, 6 o 7 · pádel dobles (2) · tenis singles (1) o dobles (2)
--   básquetbol 3x3 o 5x5 · vóleibol 2x2, 4x4 o 6x6
-- Cada jugador elige qué deportes juega y solo ve (y recibe avisos de) esos.

-- ---------------------------------------------------------------------------
-- Deportes y formatos válidos
-- ---------------------------------------------------------------------------

create or replace function public.modalidad_valida(p_deporte text, p_formato smallint)
returns boolean
language sql immutable
as $$
  select case p_deporte
    when 'futbol' then p_formato in (5, 6, 7)
    when 'padel' then p_formato = 2
    when 'tenis' then p_formato in (1, 2)
    when 'basquetbol' then p_formato in (3, 5)
    when 'voleibol' then p_formato in (2, 4, 6)
    else false
  end;
$$;

-- Nombre para mostrar en avisos: "fútbol 7", "pádel", "tenis dobles", "básquetbol 3x3".
create or replace function public.nombre_modalidad(p_deporte text, p_formato smallint)
returns text
language sql immutable
as $$
  select case p_deporte
    when 'futbol' then 'fútbol ' || p_formato
    when 'padel' then 'pádel'
    when 'tenis' then case when p_formato = 1 then 'tenis singles' else 'tenis dobles' end
    when 'basquetbol' then 'básquetbol ' || p_formato || 'x' || p_formato
    when 'voleibol' then 'vóleibol ' || p_formato || 'x' || p_formato
    else p_deporte
  end;
$$;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

-- Los partidos que ya existen son de fútbol.
alter table public.partidos add column deporte text not null default 'futbol';
alter table public.partidos drop constraint partidos_formato_check;
alter table public.partidos add constraint partidos_modalidad_check check (public.modalidad_valida(deporte, formato));
-- No pueden faltar más jugadores de los que caben (el organizador juega).
alter table public.partidos add constraint partidos_cupos_formato_check check (cupos < formato * 2);

-- Foto de la cancha que sube el organizador (bucket "fotos"). Sin foto, la app
-- muestra la portada de su deporte.
alter table public.partidos add column foto_url text
  check (foto_url is null or (foto_url ~ '^https://' and char_length(foto_url) <= 500));

-- Deportes que juega cada persona. Los perfiles existentes quedan con fútbol.
alter table public.perfiles add column deportes text[] not null default '{futbol}'
  check (cardinality(deportes) >= 1
    and deportes <@ array['futbol', 'padel', 'tenis', 'basquetbol', 'voleibol']);

-- ---------------------------------------------------------------------------
-- Publicar con deporte
-- ---------------------------------------------------------------------------

drop function public.publicar_partido(text, text, float8, float8, timestamptz, smallint, text, smallint, text);

create or replace function public.publicar_partido(
  p_cancha text, p_direccion text, p_lat float8, p_lng float8,
  p_inicio timestamptz, p_formato smallint, p_nivel text, p_cupos smallint, p_notas text default null,
  p_deporte text default 'futbol', p_foto_url text default null
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Debes ingresar'; end if;
  if not exists (select 1 from perfiles where id = auth.uid()) then
    raise exception 'Completa tu perfil antes de publicar';
  end if;
  if esta_bloqueado(auth.uid()) then raise exception 'Tu cuenta está bloqueada temporalmente'; end if;
  if p_inicio <= now() or p_inicio > now() + interval '24 hours' then
    raise exception 'El partido debe ser dentro de las próximas 24 horas';
  end if;
  if not modalidad_valida(p_deporte, p_formato) then
    raise exception 'Ese formato no existe para ese deporte';
  end if;
  if p_cupos >= p_formato * 2 then
    raise exception 'No pueden faltar tantos jugadores en %', nombre_modalidad(p_deporte, p_formato);
  end if;
  insert into partidos (organizador_id, cancha, direccion, lat, lng, inicio, deporte, formato, nivel, cupos, notas, foto_url)
    values (auth.uid(), p_cancha, p_direccion, p_lat, p_lng, p_inicio, p_deporte, p_formato, p_nivel, p_cupos, p_notas, p_foto_url)
    returning id into nuevo;
  return nuevo;
end;
$$;

-- ---------------------------------------------------------------------------
-- Partidos cercanos: solo de los deportes que juega la persona
-- ---------------------------------------------------------------------------

drop function public.partidos_cercanos(float8, float8);

create or replace function public.partidos_cercanos(p_lat float8, p_lng float8)
returns table (
  id uuid, cancha text, direccion text, inicio timestamptz, deporte text, formato smallint, nivel text, foto_url text,
  cupos smallint, cupos_libres int, notas text, distancia_km float8, radio_km int,
  organizador_nombre text, organizador_calificacion numeric, mi_estado text
)
language plpgsql stable security definer set search_path = public
as $$
declare
  maxkm int;
  mis_deportes text[];
begin
  if auth.uid() is null then raise exception 'Debes ingresar'; end if;
  select distancia_max_km, perfiles.deportes into maxkm, mis_deportes from perfiles where perfiles.id = auth.uid();
  if maxkm is null then raise exception 'Completa tu perfil'; end if;
  if esta_bloqueado(auth.uid()) then return; end if;

  return query
  select p.id, p.cancha, p.direccion, p.inicio, p.deporte, p.formato, p.nivel, p.foto_url, p.cupos,
    (p.cupos - (select count(*) from postulaciones a where a.partido_id = p.id and a.estado = 'aceptado'))::int,
    p.notas,
    round(distancia_km(p_lat, p_lng, p.lat, p.lng)::numeric, 1)::float8,
    radio_actual_km(p.creado_en),
    o.nombre, o.calificacion_promedio,
    (select a.estado from postulaciones a where a.partido_id = p.id and a.jugador_id = auth.uid())
  from partidos p
  join perfiles o on o.id = p.organizador_id
  where p.estado = 'abierto'
    and p.organizador_id <> auth.uid()
    and p.deporte = any (mis_deportes)
    and p.inicio > now() and p.inicio <= now() + interval '24 hours'
    and distancia_km(p_lat, p_lng, p.lat, p.lng) <= least(radio_actual_km(p.creado_en), maxkm)
  order by p.inicio;
end;
$$;

-- ---------------------------------------------------------------------------
-- Avisos: nombre del deporte en el título y solo a quien juega ese deporte
-- ---------------------------------------------------------------------------

create or replace function public.avisos_por_enviar()
returns table (clave text, usuario_id uuid, titulo text, cuerpo text, url text)
language sql stable security definer set search_path = public
as $$
  with pendientes as (
    -- Partido cerca: según la zona guardada del jugador, el radio actual y sus deportes.
    select 'cerca:' || p.id as clave, j.id as usuario_id,
      'Falta' || case when cupos_libres(p) > 1 then 'n ' else ' ' end || cupos_libres(p) || ' para '
        || nombre_modalidad(p.deporte, p.formato) as titulo,
      p.cancha || ' · ' || to_char(p.inicio at time zone 'America/Santiago', 'HH24:MI') ||
        ' · a ' || round(distancia_km(j.lat, j.lng, p.lat, p.lng)::numeric, 1) || ' km' as cuerpo,
      '/partido/' || p.id as url
    from partidos p
    join perfiles j on j.id <> p.organizador_id and j.lat is not null and p.deporte = any (j.deportes)
    where p.estado = 'abierto'
      and p.inicio > now() and p.inicio <= now() + interval '24 hours'
      and (j.bloqueado_hasta is null or j.bloqueado_hasta < now())
      and distancia_km(j.lat, j.lng, p.lat, p.lng) <= least(radio_actual_km(p.creado_en), j.distancia_max_km)
      and not exists (select 1 from postulaciones a where a.partido_id = p.id and a.jugador_id = j.id)

    union all
    -- Alguien se apuntó: avisar al organizador.
    select 'postulacion:' || a.id, p.organizador_id,
      j.nombre || ' quiere jugar', p.cancha || ' · ' || to_char(p.inicio at time zone 'America/Santiago', 'HH24:MI'),
      '/partido/' || p.id
    from postulaciones a join partidos p on p.id = a.partido_id join perfiles j on j.id = a.jugador_id
    where a.estado = 'pendiente' and p.inicio > now()

    union all
    -- Te aceptaron.
    select 'aceptado:' || a.id, a.jugador_id,
      '¡Quedaste! Juegas ' || nombre_modalidad(p.deporte, p.formato),
      p.cancha || ' · ' || to_char(p.inicio at time zone 'America/Santiago', 'HH24:MI'),
      '/partido/' || p.id
    from postulaciones a join partidos p on p.id = a.partido_id
    where a.estado = 'aceptado' and p.inicio > now()

    union all
    -- Un confirmado se bajó: avisar al organizador.
    select 'retiro:' || a.id, p.organizador_id,
      j.nombre || ' no puede ir', 'Volvimos a buscar jugadores para ' || p.cancha,
      '/partido/' || p.id
    from postulaciones a join partidos p on p.id = a.partido_id join perfiles j on j.id = a.jugador_id
    where a.estado = 'retirado' and p.inicio > now()

    union all
    -- Partido cancelado: avisar a quienes se apuntaron.
    select 'cancelado:' || p.id, a.jugador_id,
      'Partido cancelado', p.cancha || ' · ' || to_char(p.inicio at time zone 'America/Santiago', 'HH24:MI'),
      '/partidos'
    from partidos p join postulaciones a on a.partido_id = p.id
    where p.estado = 'cancelado' and a.estado in ('pendiente', 'aceptado') and p.inicio > now()
  )
  select x.* from pendientes x
  where exists (select 1 from suscripciones_push s where s.usuario_id = x.usuario_id)
    and not exists (select 1 from avisos_enviados e where e.clave = x.clave and e.usuario_id = x.usuario_id);
$$;

revoke execute on function public.avisos_por_enviar() from public, anon, authenticated;
