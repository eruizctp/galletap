-- Galletapp: subir o cambiar la foto de perfil (o de cancha) fallaba con
-- "new row violates row-level security policy".
-- El frontend sube con upsert (reemplaza la foto anterior) y Supabase Storage,
-- para hacer upsert, exige poder LEER el objeto además de insertarlo y
-- actualizarlo. Faltaba la política de lectura: cada usuario lee su carpeta.
-- (Las fotos igual se muestran a todos por la URL pública del bucket.)

create policy "ver foto propia" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
