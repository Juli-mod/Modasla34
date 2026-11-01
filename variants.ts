import { supabase } from '../lib/supabase';
import type { Variant, VariantConProducto } from '../types';
import { ajustarStock } from './inventory';

export type VarianteInput = {
  product_id: string;
  talla: string;
  color: string;
  codigo_barras: string;
  stock_minimo: number;
  precio: number | null;
  activo: boolean;
};

const SELECT_CON_PRODUCTO = '*, products(nombre, precio_base, activo)';

export async function listarVariantesDeProducto(productId: string): Promise<Variant[]> {
  const { data, error } = await supabase
    .from('variants')
    .select('*')
    .eq('product_id', productId)
    .order('talla')
    .order('color');
  if (error) throw error;
  return (data ?? []) as Variant[];
}

/** Todas las variantes con su producto (pantalla de inventario). */
export async function listarInventario(): Promise<VariantConProducto[]> {
  const { data, error } = await supabase
    .from('variants')
    .select(SELECT_CON_PRODUCTO)
    .order('created_at', { ascending: false })
    .limit(2000);
  if (error) throw error;
  return (data ?? []) as VariantConProducto[];
}

/** Crea la variante; si trae stock inicial lo registra como una "entrada" para dejar historial. */
export async function crearVariante(input: VarianteInput, stockInicial: number): Promise<void> {
  const { data, error } = await supabase
    .from('variants')
    .insert({ ...input, stock: 0 })
    .select('id')
    .single();
  if (error) throw error;
  if (stockInicial > 0) {
    await ajustarStock(data.id as string, 'entrada', stockInicial, 'Stock inicial');
  }
}

/** El stock NO se edita aquí: se cambia desde Inventario para que quede registrado. */
export async function actualizarVariante(id: string, input: Omit<VarianteInput, 'product_id'>): Promise<void> {
  const { error } = await supabase.from('variants').update(input).eq('id', id);
  if (error) throw error;
}

export async function eliminarVariante(id: string): Promise<void> {
  const { error } = await supabase.from('variants').delete().eq('id', id);
  if (error) throw error;
}

/** Búsqueda EXACTA por código de barras (lo que envía el lector USB). */
export async function buscarPorCodigo(codigo: string): Promise<VariantConProducto | null> {
  const { data, error } = await supabase
    .from('variants')
    .select(SELECT_CON_PRODUCTO)
    .eq('codigo_barras', codigo.trim())
    .maybeSingle();
  if (error) throw error;
  return (data as VariantConProducto | null) ?? null;
}

/** Búsqueda manual por nombre del producto (respaldo cuando no hay código). */
export async function buscarPorNombre(texto: string): Promise<VariantConProducto[]> {
  const t = texto.trim().replace(/[%,()]/g, ' ');
  if (!t) return [];
  const { data, error } = await supabase
    .from('variants')
    .select('*, products!inner(nombre, precio_base, activo)')
    .ilike('products.nombre', `%${t}%`)
    .eq('activo', true)
    .limit(12);
  if (error) throw error;
  return (data ?? []) as VariantConProducto[];
}

/** Genera un código interno tipo MLA34-48201937 (el índice UNIQUE de la BD garantiza que no se repita). */
export function generarCodigoBarras(): string {
  const n = Math.floor(10_000_000 + Math.random() * 90_000_000);
  return `MLA34${n}`;
}
