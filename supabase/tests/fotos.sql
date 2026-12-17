-- Fotos: cada usuario lee (y por eso puede reemplazar) solo su carpeta del bucket "fotos".
reset role;
grant select, insert, update on storage.objects to authenticated;
grant usage, select on all sequences in schema storage to authenticated;
grant usage on schema storage to authenticated;
insert into storage.objects (bucket_id, name) values
  ('fotos', '00000000-0000-0000-0000-0000000000f1/foto'),
  ('fotos', '00000000-0000-0000-0000-0000000000f2/foto');
select set_config('test.uid', '00000000-0000-0000-0000-0000000000f1', false);
set role authenticated;
select 'fotos_veo_propias ' || count(*) from storage.objects where bucket_id = 'fotos';
reset role;
