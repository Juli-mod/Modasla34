import { supabase } from '../lib/supabase';
import type { Category } from '../types';

export async function listarCategorias(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').order('nombre');
  if (error) throw error;
  return (data ?? []) as Category[];
}

export async function crearCategoria(nombre: string): Promise<void> {
  const { error } = await supabase.from('categories').insert({ nombre: nombre.trim() });
  if (error) throw error;
}

export async function actualizarCategoria(id: string, nombre: string): Promise<void> {
  const { error } = await supabase.from('categories').update({ nombre: nombre.trim() }).eq('id', id);
  if (error) throw error;
}

export async function eliminarCategoria(id: string): Promise<void> {
  // Falla con 23503 si hay productos en la categoría (ver errMsg)
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
}
