-- Métricas del piloto y revisión de reportes (solo administradores).
-- Se ejecuta al final: borra los partidos de las pruebas anteriores.
\set ON_ERROR_STOP 1
create temp table m (k text, v text);
delete from public.calificaciones;
delete from public.postulaciones;
delete from public.partidos;

-- Las marcas de tiempo se ponen solas al aceptar y al completarse.
insert into public.partidos (id, organizador_id, cancha, lat, lng, inicio, formato, nivel, cupos)
  values ('10000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000a', 'Cancha T',
    -33.45, -70.59, now() + interval '2 hours', 5, 'recreativo', 1);
insert into public.postulaciones (partido_id, jugador_id)
  values ('10000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000001');
update public.postulaciones set estado = 'aceptado';
update public.partidos set estado = 'completo';
insert into m select 'tiempos', (select (aceptado_en is not null)::text from public.postulaciones) || ' ' ||
  (select (completo_en is not null)::text from public.partidos);
update public.partidos set estado = 'abierto';
insert into m select 'reabierto', coalesce(completo_en::text, 'sin_marca') from public.partidos;
delete from public.postulaciones;
delete from public.partidos;

-- Escenario: organizador A (vuelve a publicar), organizador B (no vuelve), jugador 1 (recién empieza).
create function pg_temp.partido(id text, org text, creado interval, estado text, completo interval)
returns void language sql as $$
  insert into public.partidos (id, organizador_id, cancha, lat, lng, inicio, formato, nivel, cupos, estado,
    creado_en, completo_en)
  values (id::uuid, org::uuid, 'Cancha', -33.45, -70.59, now() - creado + interval '2 hours', 5, 'recreativo', 1,
    estado, now() - creado, now() - creado + completo);
$$;
select pg_temp.partido('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '40 days', 'completo', '30 minutes');
select pg_temp.partido('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '35 days', 'abierto', null);
select pg_temp.partido('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', '40 days', 'cancelado', null);
select pg_temp.partido('20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', '1 hour', 'completo', '10 minutes');
-- Se llenó después de la hora de inicio: no cuenta como completado.
select pg_temp.partido('20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', '2 days', 'completo', '3 hours');
insert into public.postulaciones (partido_id, jugador_id, estado, aceptado_en, asistio) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'aceptado', now() - interval '40 days' + interval '30 minutes', true),
  ('20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000002', 'aceptado', now() - interval '2 days' + interval '90 minutes', false);
insert into public.calificaciones (partido_id, autor_id, calificado_id, puntaje) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 5),
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 2);

-- Sin ser administrador no se ven.
select set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);
insert into m select 'soy_admin', public.soy_admin()::text;
do $$ begin
  perform public.metricas_piloto();
  insert into m values ('metricas_sin_admin', 'aceptado');
exception when others then insert into m values ('metricas_sin_admin', 'rechazado'); end $$;
do $$ begin
  perform public.reportes_abiertos();
  insert into m values ('reportes_sin_admin', 'aceptado');
exception when others then insert into m values ('reportes_sin_admin', 'rechazado'); end $$;
insert into public.administradores (usuario_id) values ('00000000-0000-0000-0000-00000000000a');
grant select on public.administradores to authenticated;
grant all on m to authenticated;
set role authenticated;
insert into m select 'leer_admins', count(*)::text from public.administradores;
reset role;

insert into public.administradores (usuario_id) values ('00000000-0000-0000-0000-000000000001');
insert into m select 'admin', public.soy_admin()::text;
insert into m select 'metricas', (select format('pub=%s med=%s comp=%s canc=%s orgs=%s medibles=%s vuelven=%s min=%s asis=%s faltas=%s nota=%s/%s',
  j->>'publicadas', j->>'medidas', j->>'completadas', j->>'canceladas', j->>'organizadores',
  j->>'organizadores_medibles', j->>'organizadores_vuelven', j->>'minutos_mediana',
  j->>'asistencias_marcadas', j->>'faltas', j->>'nota_promedio', j->>'notas')
  from (select public.metricas_piloto() as j) x);
insert into m select 'metricas_desde', public.metricas_piloto(now() - interval '3 days')->>'publicadas';
insert into m select 'semanas', jsonb_array_length(public.metricas_piloto()->'semanas')::text;

insert into public.reportes (autor_id, reportado_id, motivo) values
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'ofensivo');
insert into m select 'reportes_abiertos', count(*)::text from public.reportes_abiertos();
select public.marcar_reporte_revisado(id) from public.reportes_abiertos();
insert into m select 'tras_revisar', count(*)::text from public.reportes_abiertos();

select * from m;
