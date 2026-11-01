import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Si faltan las variables de entorno la app muestra una pantalla de ayuda (ver App.tsx)
// en lugar de romperse con un error en blanco.
export const supabaseConfigurado = Boolean(url && anonKey && !url.includes('TU-PROYECTO'));

export const supabase = createClient(
  url || 'http://localhost:54321',
  anonKey || 'sin-configurar',
  { auth: { persistSession: true, autoRefreshToken: true } },
);
