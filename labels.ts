import { jsPDF } from 'jspdf';
import JsBarcode from 'jsbarcode';
import { TIENDA } from './config';
import { formatCOP } from './format';
import { abrirParaImprimir } from './pdf';

export interface EtiquetaItem {
  producto: string;
  talla: string;
  color: string;
  codigo: string;
  precio: number;
  copias: number;
}

// Etiqueta de 50 x 30 mm (tamaño común de rollos de etiquetas adhesivas)
const W = 50;
const H = 30;

/** Genera el código de barras CODE128 como imagen PNG (usa un <canvas> en memoria). */
function barcodePNG(codigo: string): string {
  const canvas = document.createElement('canvas');
  JsBarcode(canvas, codigo, { format: 'CODE128', displayValue: false, margin: 0, width: 2, height: 60 });
  return canvas.toDataURL('image/png');
}

/** Crea un PDF con una etiqueta por página (una por cada copia). Devuelve null si no hay etiquetas. */
export function crearEtiquetasPDF(items: EtiquetaItem[]): jsPDF | null {
  const doc = new jsPDF({ unit: 'mm', format: [W, H], orientation: 'landscape' });
  const cache = new Map<string, string>(); // un PNG por código aunque haya varias copias
  let primera = true;

  for (const it of items) {
    if (it.copias <= 0) continue;
    if (!cache.has(it.codigo)) cache.set(it.codigo, barcodePNG(it.codigo));
    const png = cache.get(it.codigo)!;

    for (let i = 0; i < it.copias; i++) {
      if (!primera) doc.addPage([W, H], 'landscape');
      primera = false;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.text(TIENDA.nombre, W / 2, 3.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      const nombre = (doc.splitTextToSize(it.producto, W - 4) as string[])[0];
      doc.text(nombre, W / 2, 7, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text(`Talla ${it.talla} - ${it.color}`, W / 2, 10.5, { align: 'center' });

      doc.addImage(png, 'PNG', 5, 12, W - 10, 9);

      doc.setFontSize(6.5);
      doc.text(it.codigo, W / 2, 24, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(formatCOP(it.precio).replace(/ /g, ' '), W / 2, 28.3, { align: 'center' });
    }
  }
  return primera ? null : doc;
}

/** Atajo: genera las etiquetas y abre el diálogo de impresión. */
export function imprimirEtiquetas(items: EtiquetaItem[]): boolean {
  const doc = crearEtiquetasPDF(items);
  if (!doc) return false;
  abrirParaImprimir(doc);
  return true;
}
