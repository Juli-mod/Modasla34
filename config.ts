// Datos fijos de la tienda. Se usan en el comprobante y en las etiquetas.
export const TIENDA = {
  nombre: 'ModasLa34',
  direccion: 'Calle 34 16 40',
  telefono: '3208049635',
  rubro: 'Ropa de Dama y Caballero',
} as const;

// Aviso obligatorio en cada comprobante: NO es documento fiscal.
export const LEYENDA_COMPROBANTE =
  'COMPROBANTE INTERNO DE VENTA. No es factura de venta ni documento fiscal.';

export const METODOS_PAGO = ['efectivo', 'transferencia', 'tarjeta'] as const;
