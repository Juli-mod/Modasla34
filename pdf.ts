import { jsPDF } from 'jspdf';
import { LEYENDA_COMPROBANTE, TIENDA } from './config';
import { formatCOP } from './format';
import type { SaleDetalle } from '../types';

/**
 * Formato del comprobante. Elegimos PDF (en lugar de integrar una impresora térmica por ESC/POS)
 * porque funciona en cualquier navegador/impresora: el mismo PDF se imprime en una térmica
 * de 58/80 mm o en una impresora normal A4, sin drivers ni librerías extra.
 */
export type FormatoComprobante = '80mm' | '58mm' | 'a4';

interface Cfg {
  ancho: number; // mm
  margen: number; // mm (en A4 es grande para dejar una columna centrada de ~120 mm)
  fuente: number; // pt
  paginar: boolean; // true solo en A4 (los tickets crecen a lo alto)
}

const CFG: Record<FormatoComprobante, Cfg> = {
  '80mm': { ancho: 80, margen: 4, fuente: 8, paginar: false },
  '58mm': { ancho: 58, margen: 3, fuente: 7, paginar: false },
  a4: { ancho: 210, margen: 45, fuente: 11, paginar: true },
};

// Intl usa espacio duro en "$ 45.000"; lo normalizamos para la fuente del PDF
const moneda = (n: number) => formatCOP(n).replace(/ /g, ' ');

const fechaCO = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' });

/** Dibuja el comprobante en `doc` y devuelve la posición Y final (sirve para medir el alto del ticket). */
function dibujar(doc: jsPDF, venta: SaleDetalle, c: Cfg, altoPagina: number): number {
  const { ancho, margen: m } = c;
  const centro = ancho / 2;
  const der = ancho - m;
  const util = ancho - 2 * m;
  let y = m;

  const lh = (size: number) => size * 0.45; // alto de línea aproximado en mm

  const asegurar = (h: number) => {
    if (c.paginar && y + h > altoPagina - m) {
      doc.addPage();
      y = m;
    }
  };

  const fuente = (size: number, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
  };

  const centrado = (txt: string, size: number, bold = false) => {
    fuente(size, bold);
    for (const l of doc.splitTextToSize(txt, util) as string[]) {
      asegurar(lh(size));
      y += lh(size);
      doc.text(l, centro, y, { align: 'center' });
    }
  };

  const separador = () => {
    asegurar(3);
    y += 1.5;
    doc.setDrawColor(120);
    doc.setLineWidth(0.15);
    doc.setLineDashPattern([0.6, 0.6], 0);
    doc.line(m, y, der, y);
    doc.setLineDashPattern([], 0);
    y += 1;
  };

  const izqDer = (izq: string, derTxt: string, size: number, bold = false) => {
    fuente(size, bold);
    asegurar(lh(size));
    y += lh(size);
    doc.text(izq, m, y);
    doc.text(derTxt, der, y, { align: 'right' });
  };

  // --- Encabezado con datos de la tienda ---
  centrado(TIENDA.nombre, c.fuente + 5, true);
  centrado(TIENDA.rubro, c.fuente - 1);
  centrado(TIENDA.direccion, c.fuente);
  centrado(`Tel: ${TIENDA.telefono}`, c.fuente);
  separador();

  // --- Datos del comprobante ---
  centrado('COMPROBANTE INTERNO DE VENTA', c.fuente, true);
  centrado(venta.numero_comprobante, c.fuente + 3, true);
  izqDer('Fecha:', fechaCO(venta.fecha), c.fuente);
  if (venta.profiles?.nombre) izqDer('Atendió:', venta.profiles.nombre, c.fuente);
  izqDer('Pago:', venta.metodo_pago, c.fuente);
  separador();

  // --- Ítems ---
  izqDer('Descripción', 'Subtotal', c.fuente, true);
  for (const it of venta.sale_items) {
    fuente(c.fuente);
    for (const l of doc.splitTextToSize(it.descripcion, util) as string[]) {
      asegurar(lh(c.fuente));
      y += lh(c.fuente);
      doc.text(l, m, y);
    }
    izqDer(`  ${it.cantidad} x ${moneda(it.precio_unitario)}`, moneda(it.subtotal), c.fuente);
  }
  separador();

  // --- Totales ---
  const unidades = venta.sale_items.reduce((s, i) => s + i.cantidad, 0);
  izqDer('Unidades:', String(unidades), c.fuente);
  izqDer('Subtotal:', moneda(venta.total), c.fuente);
  izqDer('TOTAL:', moneda(venta.total), c.fuente + 3, true);
  separador();

  // --- Aviso: NO es documento fiscal ---
  centrado(LEYENDA_COMPROBANTE, c.fuente - 1, true);
  y += 2;
  centrado('Gracias por su compra!', c.fuente);

  return y;
}

/** Crea el PDF del comprobante en el formato pedido (ticket 80/58 mm o A4). */
export function crearComprobantePDF(venta: SaleDetalle, formato: FormatoComprobante = '80mm'): jsPDF {
  const c = CFG[formato];

  if (formato === 'a4') {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    dibujar(doc, venta, c, 297);
    return doc;
  }

  // Ticket: primero se dibuja en una página "infinita" para medir el alto real,
  // luego se crea el PDF definitivo con ese alto (sin espacio sobrante al imprimir).
  const prueba = new jsPDF({ unit: 'mm', format: [c.ancho, 3000] });
  const alto = dibujar(prueba, venta, c, 3000) + c.margen + 4;
  const doc = new jsPDF({ unit: 'mm', format: [c.ancho, Math.max(alto, 60)] });
  dibujar(doc, venta, c, alto);
  return doc;
}

export function descargarComprobante(venta: SaleDetalle, formato: FormatoComprobante) {
  crearComprobantePDF(venta, formato).save(`${venta.numero_comprobante}.pdf`);
}

/** Abre el PDF en una pestaña nueva y lanza el diálogo de impresión. */
export function abrirParaImprimir(doc: jsPDF) {
  doc.autoPrint();
  const url = URL.createObjectURL(doc.output('blob'));
  const w = window.open(url, '_blank');
  if (!w) {
    // El navegador bloqueó la ventana emergente: descargamos el archivo como alternativa
    doc.save('documento.pdf');
  }
}

export function imprimirComprobante(venta: SaleDetalle, formato: FormatoComprobante) {
  abrirParaImprimir(crearComprobantePDF(venta, formato));
}
