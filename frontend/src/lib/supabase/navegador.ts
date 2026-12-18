import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cliente: SupabaseClient | null = null;

// Cliente de Supabase (se crea una sola vez). La sesión queda en el navegador.
export function supabase(): SupabaseClient {
  if (!cliente) {
    // Clave publishable (sb_publishable_…). La anon antigua queda solo como respaldo mientras se retira.
    const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || "";
    cliente = createClient(import.meta.env.VITE_SUPABASE_URL, clave);
  }
  return cliente;
}
