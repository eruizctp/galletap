-- Bloquear, reportar y borrar la cuenta (lo que piden App Store y Google Play).
-- Se ejecuta después de deportes.sql.
\set ON_ERROR_STOP 1
create temp table t (k text, v text);
update public.partidos set estado = 'cancelado';
update public.perfiles set bloqueado_hasta = null;
-- ¿Cerca 3km ve el partido? ¿Tiene aviso pendiente de él?
create function pg_temp.cerca_ve(p uuid) returns text language plpgsql as $$
begin
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);
  return case when exists (select 1 from public.partidos_cercanos(-33.4560, -70.5648) c where c.id = p)
    then 've' else 'no ve' end
    || case when exists (select 1 from public.avisos_por_enviar() x
      where x.clave = 'cerca:' || p and x.usuario_id = '00000000-0000-0000-0000-000000000001')
    then ' con aviso' else ' sin aviso' end;
end $$;

-- El organizador publica pádel a 3 km de "Cerca 3km", que juega pádel.
select pg_temp.yo('00000000-0000-0000-0000-00000000000a');
insert into t select 'p', public.publicar_partido('Pádel Bloqueo', null, -33.4560, -70.5970,
  now() + interval '2 hours', 2::smallint, 'intermedio', 1::smallint, null, 'padel');
insert into t select 'antes', pg_temp.cerca_ve((select v::uuid from t where k = 'p'));

-- Cerca bloquea al organizador: deja de verlo y no le llega aviso.
select pg_temp.yo('00000000-0000-0000-0000-000000000001');
select public.bloquear('00000000-0000-0000-0000-00000000000a');
insert into t select 'bloqueo_jugador', pg_temp.cerca_ve((select v::uuid from t where k = 'p'));
select pg_temp.yo('00000000-0000-0000-0000-000000000001');
insert into t select 'mis_bloqueados', string_agg(nombre, ',') from public.mis_bloqueados();
do $$ begin
  perform public.postular((select v::uuid from t where k = 'p'), -33.4560, -70.5648);
  insert into t values ('postular_bloqueado', 'aceptado');
exception when others then insert into t values ('postular_bloqueado', 'rechazado'); end $$;
select public.desbloquear('00000000-0000-0000-0000-00000000000a');
insert into t select 'desbloqueo', pg_temp.cerca_ve((select v::uuid from t where k = 'p'));

-- Al revés: Cerca postula, el organizador la bloquea; la postulación queda rechazada y ya no ve el partido.
select pg_temp.yo('00000000-0000-0000-0000-000000000001');
select public.postular((select v::uuid from t where k = 'p'), -33.4560, -70.5648);
select pg_temp.yo('00000000-0000-0000-0000-00000000000a');
select public.bloquear('00000000-0000-0000-0000-000000000001');
insert into t select 'postulacion_tras_bloqueo', estado from public.postulaciones
  where partido_id = (select v::uuid from t where k = 'p') and jugador_id = '00000000-0000-0000-0000-000000000001';
insert into t select 'bloqueo_organizador', pg_temp.cerca_ve((select v::uuid from t where k = 'p'));
select pg_temp.yo('00000000-0000-0000-0000-00000000000a');
select public.desbloquear('00000000-0000-0000-0000-000000000001');

-- Reportar: queda guardado y bloquea. No se puede reportar a uno mismo ni con un motivo inventado.
select pg_temp.yo('00000000-0000-0000-0000-000000000002');
select public.reportar('00000000-0000-0000-0000-000000000001', 'ofensivo', '  Insultos en el chat  ');
insert into t select 'reporte', motivo || ' ' || detalle || ' bloq=' ||
  public.hay_bloqueo('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001')
  from public.reportes where autor_id = '00000000-0000-0000-0000-000000000002';
do $$ begin
  perform public.reportar('00000000-0000-0000-0000-000000000002', 'otro');
  insert into t values ('reporte_propio', 'aceptado');
exception when others then insert into t values ('reporte_propio', 'rechazado'); end $$;
do $$ begin
  perform public.reportar('00000000-0000-0000-0000-000000000003', 'me cae mal');
  insert into t values ('reporte_motivo', 'aceptado');
exception when others then insert into t values ('reporte_motivo', 'rechazado'); end $$;
-- Un usuario no puede leer reportes ni bloqueos ajenos (Supabase da select a authenticated; RLS filtra).
grant select on public.reportes, public.bloqueos to authenticated;
grant all on t to authenticated;
set role authenticated;
insert into t select 'leer_reportes', count(*)::text from public.reportes;
select pg_temp.yo('00000000-0000-0000-0000-000000000001');
insert into t select 'leer_bloqueos_ajenos', count(*)::text from public.bloqueos;
reset role;

-- Borrar la cuenta: se va todo lo suyo y se libera el cupo que ocupaba.
insert into auth.users values ('00000000-0000-0000-0000-000000000009', '+56999999999');
insert into public.perfiles (id, nombre, distancia_max_km, lat, lng) values
  ('00000000-0000-0000-0000-000000000009', 'Se va', 20, -33.4560, -70.5648);
select pg_temp.yo('00000000-0000-0000-0000-00000000000a');
insert into t select 'f', public.publicar_partido('Fútbol Adiós', null, -33.4560, -70.5970,
  now() + interval '2 hours', 5::smallint, 'recreativo', 1::smallint);
select pg_temp.yo('00000000-0000-0000-0000-000000000009');
select public.postular((select v::uuid from t where k = 'f'), -33.4560, -70.5648);
select pg_temp.yo('00000000-0000-0000-0000-00000000000a');
select public.responder_postulacion(
  (select id from public.postulaciones where jugador_id = '00000000-0000-0000-0000-000000000009'), true);
insert into t select 'antes_de_borrar', estado from public.partidos where id = (select v::uuid from t where k = 'f');
select pg_temp.yo('00000000-0000-0000-0000-000000000009');
select public.bloquear('00000000-0000-0000-0000-000000000003');
select public.reportar('00000000-0000-0000-0000-000000000003', 'otro');
select public.eliminar_cuenta();
insert into t select 'borrada',
  (select count(*) from auth.users where id = '00000000-0000-0000-0000-000000000009') || ' usuario ' ||
  (select count(*) from public.perfiles where id = '00000000-0000-0000-0000-000000000009') || ' perfil ' ||
  (select count(*) from public.postulaciones where jugador_id = '00000000-0000-0000-0000-000000000009') || ' post ' ||
  (select count(*) from public.bloqueos where bloqueador_id = '00000000-0000-0000-0000-000000000009') || ' bloq ' ||
  (select count(*) from public.reportes where reportado_id = '00000000-0000-0000-0000-000000000003' and autor_id is null) || ' reporte_anonimo';
insert into t select 'cupo_liberado', estado from public.partidos where id = (select v::uuid from t where k = 'f');
select pg_temp.yo('');
do $$ begin
  perform public.eliminar_cuenta();
  insert into t values ('borrar_sin_sesion', 'aceptado');
exception when others then insert into t values ('borrar_sin_sesion', 'rechazado'); end $$;

-- Avisos nativos: token de iPhone o Android sin llaves web; uno web sin llaves no.
insert into public.suscripciones_push (endpoint, usuario_id, tipo)
  values ('token-apns-123', '00000000-0000-0000-0000-000000000001', 'apns');
insert into t select 'token_apns', tipo from public.suscripciones_push where endpoint = 'token-apns-123';
do $$ begin
  insert into public.suscripciones_push (endpoint, usuario_id) values ('https://push/x', '00000000-0000-0000-0000-000000000001');
  insert into t values ('web_sin_llaves', 'aceptado');
exception when others then insert into t values ('web_sin_llaves', 'rechazado'); end $$;

select * from t where k not in ('p', 'f');
