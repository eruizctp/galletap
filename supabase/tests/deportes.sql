-- Prueba de varios deportes: se ejecuta después de avisos.sql.
\set ON_ERROR_STOP 1
create temp table d (k text, v text);

-- "Cerca 3km" juega fútbol y pádel; "Medio 8km" solo fútbol (el valor por defecto).
update public.perfiles set deportes = '{futbol,padel}', bloqueado_hasta = null where nombre = 'Cerca 3km';
update public.partidos set estado = 'cancelado';
delete from public.avisos_enviados;

select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
-- Pádel dobles, publicado hace 20 min (radio 10 km): Cerca y Medio están dentro del radio.
insert into d select 'padel', public.publicar_partido('Club Pádel Ñuñoa', null, -33.4560, -70.5970,
  now() + interval '2 hours', 2::smallint, 'intermedio', 1::smallint, null, 'padel');
update public.partidos set creado_en = now() - interval '20 minutes' where id = (select v::uuid from d where k = 'padel');

-- Solo lo ve quien juega pádel.
select set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);
insert into d select 've_cerca', string_agg(deporte || ' ' || formato, ',') from public.partidos_cercanos(-33.4560, -70.5648);
select set_config('test.uid', '00000000-0000-0000-0000-000000000002', false);
insert into d select 've_medio', coalesce(string_agg(deporte, ','), 'nada') from public.partidos_cercanos(-33.4560, -70.5110);

-- Aviso solo para quien juega pádel, con el nombre del deporte.
insert into d select 'aviso_padel', string_agg((select nombre from public.perfiles where id = usuario_id) || ': ' || titulo, ',')
  from public.avisos_por_enviar() where clave like 'cerca:%';

-- Reglas al publicar.
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
do $$ begin
  perform public.publicar_partido('Cancha X', null, -33.4, -70.5, now() + interval '1 hour', 7::smallint, 'recreativo', 1::smallint, null, 'padel');
  insert into d values ('formato_invalido', 'aceptado');
exception when others then insert into d values ('formato_invalido', 'rechazado: ' || sqlerrm); end $$;
do $$ begin
  perform public.publicar_partido('Cancha X', null, -33.4, -70.5, now() + interval '1 hour', 1::smallint, 'recreativo', 2::smallint, null, 'tenis');
  insert into d values ('tenis_singles_2', 'aceptado');
exception when others then insert into d values ('tenis_singles_2', 'rechazado: ' || sqlerrm); end $$;
do $$ begin
  perform public.publicar_partido('Cancha X', null, -33.4, -70.5, now() + interval '1 hour', 3::smallint, 'recreativo', 3::smallint, null, 'basquetbol');
  insert into d values ('basquet_3x3', 'aceptado');
exception when others then insert into d values ('basquet_3x3', 'rechazado: ' || sqlerrm); end $$;
-- Sin deporte sigue siendo fútbol (compatibilidad con la versión anterior de la app).
insert into d select 'id_sin_deporte',
  public.publicar_partido('Cancha Y', null, -33.4, -70.5, now() + interval '1 hour', 5::smallint, 'recreativo', 1::smallint);
insert into d select 'sin_deporte', deporte from public.partidos where id = (select v::uuid from d where k = 'id_sin_deporte');

-- Foto de la cancha: se guarda si es https, se rechaza si no.
insert into d select 'id_foto',
  public.publicar_partido('Cancha F', null, -33.4, -70.5, now() + interval '1 hour', 5::smallint, 'recreativo', 1::smallint,
    null, 'futbol', 'https://x.supabase.co/storage/v1/object/public/fotos/a/b.jpg');
insert into d select 'foto', case when foto_url like 'https://%' then 'guardada' else 'no' end
  from public.partidos where id = (select v::uuid from d where k = 'id_foto');
do $$ begin
  perform public.publicar_partido('Cancha G', null, -33.4, -70.5, now() + interval '1 hour', 5::smallint, 'recreativo', 1::smallint,
    null, 'futbol', 'javascript:alert(1)');
  insert into d values ('foto_mala', 'aceptado');
exception when others then insert into d values ('foto_mala', 'rechazado'); end $$;

-- Un perfil no puede quedar sin deportes ni con uno inventado.
do $$ begin
  update public.perfiles set deportes = '{}' where nombre = 'Medio 8km';
  insert into d values ('perfil_sin_deportes', 'aceptado');
exception when others then insert into d values ('perfil_sin_deportes', 'rechazado'); end $$;
do $$ begin
  update public.perfiles set deportes = '{futbol,curling}' where nombre = 'Medio 8km';
  insert into d values ('perfil_deporte_raro', 'aceptado');
exception when others then insert into d values ('perfil_deporte_raro', 'rechazado'); end $$;

select * from d where k not in ('padel', 'id_sin_deporte', 'id_foto');
