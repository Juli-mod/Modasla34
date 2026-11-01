import { supabase } from '../lib/supabase';
import type { Product } from '../types';

export type ProductoInput = {
  nombre: string;
  descripcion: string | null;
  category_id: string | null;
  precio_base: number;
  activo: boolean;
};

export async function listarProductos(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(nombre)')
    .order('nombre');
  if (error) throw error;
  return (data ?? []) as Product[];
}

export async function obtenerProducto(id: string): Promise<Product> {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(nombre)')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as Product;
}

export async function crearProducto(input: ProductoInput): Promise<void> {
  const { error } = await supabase.from('products').insert(input);
  if (error) throw error;
}

export async function actualizarProducto(id: string, input: ProductoInput): Promise<void> {
  const { error } = await supabase.from('products').update(input).eq('id', id);
  if (error) throw error;
}

export async function eliminarProducto(id: string): Promise<void> {
  // Falla si alguna variante ya fue vendida: en ese caso se debe desactivar
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}
