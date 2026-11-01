const cop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/** 45000 → "$ 45.000" */
export const formatCOP = (n: number | null | undefined) => cop.format(Number(n ?? 0));

/** Fecha y hora en hora de Colombia */
export const formatFechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    dateStyle: 'short',
    timeStyle: 'short',
  });

/** Fecha de hoy en formato YYYY-MM-DD (hora local del navegador) */
export function hoyISO(offsetDias = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDias);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** "2026-10-31" → "31/10/2026" (sin desfase de zona horaria) */
export function formatDia(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Convierte cualquier error (Supabase/Postgres/JS) en un mensaje claro en español.
 * Los mensajes de las funciones SQL (raise exception) ya vienen en español.
 */
export function errMsg(e: unknown): string {
  const err = e as { code?: string; message?: string } | null;
  if (!err) return 'Ocurrió un error inesperado';
  switch (err.code) {
    case '23505':
      return 'Ya existe un registro con ese valor (por ejemplo, el código de barras o el nombre).';
    case '23503':
      return 'No se puede eliminar: tiene registros asociados (productos, ventas o movimientos). Puedes marcarlo como inactivo.';
    case '23514':
      return 'Algún valor no es válido (revisa que no haya números negativos).';
    case '42501':
      return 'No tienes permiso para realizar esta acción.';
  }
  if (err.message?.includes('Failed to fetch')) return 'Sin conexión con el servidor. Revisa tu internet.';
  return err.message ?? 'Ocurrió un error inesperado';
}
