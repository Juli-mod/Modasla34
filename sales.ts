import { supabase } from '../lib/supabase';
import type { Sale, SaleDetalle } from '../types';

export interface ItemVenta {
  variant_id: string;
  cantidad: number;
}

/**
 * Registra la venta en UNA sola transacción en la base de datos:
 * valida stock, descuenta, asigna número INT-xxxx y guarda los movimientos.
 * Devuelve el id de la venta para abrir el comprobante.
 */
export async function registrarVenta(items: ItemVenta[], metodoPago: string): Promise<string> {
  const { data, error } = await supabase.rpc('registrar_venta', {
    p_items: items,
    p_metodo_pago: metodoPago,
  });
  if (error) throw error;
  return data as string;
}

export async function obtenerVenta(id: string): Promise<SaleDetalle> {
  const { data, error } = await supabase
    .from('sales')
    .select('*, profiles(nombre), sale_items(*)')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as SaleDetalle;
}

/** Comprobantes entre dos fechas (YYYY-MM-DD, inclusive), hora de Colombia (UTC-5, sin horario de verano). */
export async function listarVentas(desde: string, hasta: string): Promise<Sale[]> {
  const { data, error } = await supabase
    .from('sales')
    .select('*, profiles(nombre)')
    .gte('fecha', `${desde}T00:00:00-05:00`)
    .lte('fecha', `${hasta}T23:59:59.999-05:00`)
    .order('fecha', { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []) as Sale[];
}
