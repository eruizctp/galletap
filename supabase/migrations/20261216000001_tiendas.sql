-- Galletapp: lo que piden App Store y Google Play (decidido con Eduardo, 2026-12-16).
-- 1. Bloquear a otra persona: ya no se ven partidos ni avisos entre ambos.
-- 2. Reportar a otra persona (queda para revisión y la bloquea).
-- 3. Borrar la cuenta desde la app.

-- ---------------------------------------------------------------------------
-- Bloqueos
-- ---------------------------------------------------------------------------

create table public.bloqueos (
  bloqueador_id uuid not null references public.perfiles (id) on delete cascade,
  bloqueado_id uuid not null references public.perfiles (id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (bloqueador_id, bloqueado_id),
  check (bloqueador_id <> bloqueado_id)
);
alter table public.bloqueos enable row level security;
create policy "mis bloqueos" on public.bloqueos
  for select to authenticated using (bloqueador_id = auth.uid());

-- ¿Alguno de los dos bloqueó al otro? Vale en ambos sentidos.
create or replace function public.hay_bloqueo(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from bloqueos
    where (bloqueador_id = a and bloqueado_id = b) or (bloqueador_id = b and bloqueado_id = a)
  );
$$;

create or replace function public.bloquear(p_usuario uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Debes ingresar'; end if;
  if p_usuario = auth.uid() then raise exception 'No puedes bloquearte a ti mismo'; end if;
  if not exists (select 1 from perfiles where id = p_usuario) then raise exception 'Esa persona no existe'; end if;
  insert into bloqueos (bloqueador_id, bloqueado_id) values (auth.uid(), p_usuario)
    on conflict do nothing;
  -- Si estaba esperando respuesta en uno de mis partidos, queda rechazada.
  update postulaciones a set estado = 'rechazado'
    from partidos p
    where p.id = a.partido_id and p.organizador_id = auth.uid()
      and a.jugador_id = p_usuario and a.estado = 'pendiente';
end;
$$;

create or replace function public.desbloquear(p_usuario uuid)
returns void
language sql security definer set search_path = public
as $$
  delete from bloqueos where bloqueador_id = auth.uid() and bloqueado_id = p_usuario;
$$;

-- Personas que bloqueé, con nombre y foto, para poder desbloquearlas.
create or replace function public.mis_bloqueados()
returns table (id uuid, nombre text, foto_url text, creado_en timestamptz)
language sql stable security definer set search_path = public
as $$
  select pr.id, pr.nombre, pr.foto_url, b.creado_en
  from bloqueos b join perfiles pr on pr.id = b.bloqueado_id
  where b.bloqueador_id = auth.uid()
  order by b.creado_en desc;
$$;

-- ---------------------------------------------------------------------------
-- Reportes
-- ---------------------------------------------------------------------------

create table public.reportes (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid references public.perfiles (id) on delete set null,
  reportado_id uuid references public.perfiles (id) on delete set null,
  partido_id uuid references public.partidos (id) on delete set null,
  motivo text not null check (motivo in ('ofensivo', 'foto', 'falso', 'peligro', 'otro')),
  detalle text check (char_length(detalle) <= 500),
  estado text not null default 'abierto' check (estado in ('abierto', 'revisado')),
  creado_en timestamptz not null default now()
);
-- Nadie los lee desde la app: se revisan en el panel de Supabase.
alter table public.reportes enable row level security;

create or replace function public.reportar(
  p_usuario uuid, p_motivo text, p_detalle text default null, p_partido uuid default null
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Debes ingresar'; end if;
  if p_usuario = auth.uid() then raise exception 'No puedes reportarte a ti mismo'; end if;
  if (select count(*) from reportes where autor_id = auth.uid() and creado_en > now() - interval '1 day') >= 10 then
    raise exception 'Ya enviaste muchos reportes hoy. Inténtalo mañana';
  end if;
  insert into reportes (autor_id, reportado_id, partido_id, motivo, detalle)
    values (auth.uid(), p_usuario, p_partido, p_motivo, nullif(trim(p_detalle), ''));
  perform bloquear(p_usuario);
end;
$$;

-- ---------------------------------------------------------------------------
-- Con bloqueo no se ven partidos ni llegan avisos entre ambos
-- ---------------------------------------------------------------------------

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
    and not hay_bloqueo(auth.uid(), p.organizador_id)
    and p.deporte = any (mis_deportes)
    and p.inicio > now() and p.inicio <= now() + interval '24 hours'
    and distancia_km(p_lat, p_lng, p.lat, p.lng) <= least(radio_actual_km(p.creado_en), maxkm)
  order by p.inicio;
end;
$$;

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
      and not hay_bloqueo(j.id, p.organizador_id)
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

-- ---------------------------------------------------------------------------
-- Borrar la cuenta
-- ---------------------------------------------------------------------------

-- Borra al usuario y todo lo suyo (perfil, partidos, postulaciones,
-- calificaciones, avisos, bloqueos). Los reportes quedan sin nombre.
-- Después libera los cupos que ocupaba en partidos ajenos y recalcula la nota
-- de quienes calificó. Las fotos del bucket las borra la
-- app antes de llamar a esta función (Supabase no deja borrarlas desde SQL).
create or replace function public.eliminar_cuenta()
returns void
language plpgsql security definer set search_path = public, auth
as $$
declare
  yo uuid := auth.uid();
  calificados uuid[];
  partidos_con_cupo uuid[];
begin
  if yo is null then raise exception 'Debes ingresar'; end if;
  select coalesce(array_agg(distinct calificado_id), '{}') into calificados
    from calificaciones where autor_id = yo;
  -- Partidos ajenos donde yo estaba confirmado: al irme se libera el cupo.
  select coalesce(array_agg(distinct partido_id), '{}') into partidos_con_cupo
    from postulaciones where jugador_id = yo and estado = 'aceptado';

  -- En cascada se borra el perfil y todo lo que cuelga de él.
  delete from auth.users where id = yo;

  perform actualizar_estado_partido(x) from unnest(partidos_con_cupo) x;
  perform recalcular_calificacion(c) from unnest(calificados) c;
end;
$$;

revoke execute on function public.hay_bloqueo(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.bloquear(uuid) from public, anon;
revoke execute on function public.desbloquear(uuid) from public, anon;
revoke execute on function public.mis_bloqueados() from public, anon;
revoke execute on function public.reportar(uuid, text, text, uuid) from public, anon;
revoke execute on function public.eliminar_cuenta() from public, anon;
grant execute on function public.bloquear(uuid), public.desbloquear(uuid), public.mis_bloqueados(),
  public.reportar(uuid, text, text, uuid), public.eliminar_cuenta() to authenticated;

-- ---------------------------------------------------------------------------
-- Avisos en la app instalada: además de web push, tokens de APNs (iPhone) y
-- de Firebase (Android). En esos, "endpoint" guarda el token del celular.
-- ---------------------------------------------------------------------------

alter table public.suscripciones_push
  add column tipo text not null default 'web' check (tipo in ('web', 'apns', 'fcm')),
  alter column p256dh drop not null,
  alter column auth drop not null,
  add constraint suscripciones_push_web_llaves check (tipo <> 'web' or (p256dh is not null and auth is not null));
