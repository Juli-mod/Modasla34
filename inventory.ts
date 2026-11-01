import { supabase } from '../lib/supabase';
import type { StockMovement, TipoMovimiento } from '../types';

/**
 * Entrada / salida / ajuste de stock. La lógica vive en la función SQL `ajustar_stock`
 * (transaccional y solo admin). Para 'ajuste', `cantidad` es el NUEVO stock contado.
 */
export async function ajustarStock(
  variantId: string,
  tipo: TipoMovimiento,
  cantidad: number,
  motivo: string,
): Promise<number> {
  const { data, error } = await supabase.rpc('ajustar_stock', {
    p_variant_id: variantId,
    p_tipo: tipo,
    p_cantidad: cantidad,
    p_motivo: motivo,
  });
  if (error) throw error;
  return data as number;
}

export async function listarMovimientos(limite = 150): Promise<StockMovement[]> {
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, variants(talla, color, codigo_barras, products(nombre))')
    .order('fecha', { ascending: false })
    .limit(limite);
  if (error) throw error;
  return (data ?? []) as StockMovement[];
}
