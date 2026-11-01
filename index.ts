// Tipos que reflejan las tablas de supabase/schema.sql

export type Rol = 'admin' | 'vendedor';

export interface Profile {
  id: string;
  nombre: string | null;
  rol: Rol;
}

export interface Category {
  id: string;
  nombre: string;
  created_at: string;
}

export interface Product {
  id: string;
  nombre: string;
  descripcion: string | null;
  category_id: string | null;
  precio_base: number;
  activo: boolean;
  created_at: string;
  categories?: { nombre: string } | null;
}

export interface Variant {
  id: string;
  product_id: string;
  talla: string;
  color: string;
  codigo_barras: string;
  stock: number;
  stock_minimo: number;
  precio: number | null; // null → usa el precio base del producto
  activo: boolean;
  created_at: string;
}

export interface VariantConProducto extends Variant {
  products: { nombre: string; precio_base: number; activo: boolean };
}

export type TipoMovimiento = 'entrada' | 'salida' | 'ajuste';

export interface StockMovement {
  id: string;
  variant_id: string;
  tipo: TipoMovimiento;
  cantidad: number;
  stock_anterior: number;
  stock_resultante: number;
  motivo: string | null;
  fecha: string;
  variants?: { talla: string; color: string; codigo_barras: string; products: { nombre: string } } | null;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  variant_id: string;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

export interface Sale {
  id: string;
  numero_comprobante: string;
  fecha: string;
  total: number;
  metodo_pago: string;
  usuario_id: string | null;
  profiles?: { nombre: string | null } | null;
}

export interface SaleDetalle extends Sale {
  sale_items: SaleItem[];
}

// Reportes
export interface VentaDia {
  dia: string; // YYYY-MM-DD
  num_ventas: number;
  total: number;
}

export interface MasVendido {
  variant_id: string;
  descripcion: string;
  codigo_barras: string;
  unidades: number;
  total: number;
}

export interface StockBajo {
  variant_id: string;
  producto: string;
  categoria: string | null;
  talla: string;
  color: string;
  codigo_barras: string;
  stock: number;
  stock_minimo: number;
}

/** Precio efectivo de una variante: el suyo, o el del producto si no tiene. */
export const precioDe = (v: VariantConProducto): number => Number(v.precio ?? v.products.precio_base);
