import { supabase } from '../lib/supabase';
import type { MasVendido, StockBajo, VentaDia } from '../types';

export async function ventasPorDia(desde: string, hasta: string): Promise<VentaDia[]> {
  const { data, error } = await supabase.rpc('reporte_ventas_por_dia', { p_desde: desde, p_hasta: hasta });
  if (error) throw error;
  return ((data ?? []) as VentaDia[]).map((r) => ({
    ...r,
    num_ventas: Number(r.num_ventas),
    total: Number(r.total),
  }));
}

export async function masVendidos(desde: string, hasta: string, limite = 10): Promise<MasVendido[]> {
  const { data, error } = await supabase.rpc('reporte_mas_vendidos', {
    p_desde: desde,
    p_hasta: hasta,
    p_limite: limite,
  });
  if (error) throw error;
  return ((data ?? []) as MasVendido[]).map((r) => ({
    ...r,
    unidades: Number(r.unidades),
    total: Number(r.total),
  }));
}

export async function stockBajo(): Promise<StockBajo[]> {
  const { data, error } = await supabase.from('v_stock_bajo').select('*');
  if (error) throw error;
  return (data ?? []) as StockBajo[];
}
