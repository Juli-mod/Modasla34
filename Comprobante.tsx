import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { obtenerVenta } from '../services/sales';
import type { SaleDetalle } from '../types';
import { LEYENDA_COMPROBANTE, TIENDA } from '../lib/config';
import { errMsg, formatCOP, formatFechaHora } from '../lib/format';
import { descargarComprobante, imprimirComprobante, type FormatoComprobante } from '../lib/pdf';
import { Alert, Spinner } from '../components/ui';

export default function Comprobante() {
  const { id = '' } = useParams();
  const location = useLocation();
  const esNueva = Boolean((location.state as { nuevo?: boolean } | null)?.nuevo);

  const [venta, setVenta] = useState<SaleDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formato, setFormato] = useState<FormatoComprobante>('80mm');

  useEffect(() => {
    obtenerVenta(id)
      .then(setVenta)
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [id]);

  function accion(fn: (v: SaleDetalle, f: FormatoComprobante) => void) {
    if (!venta) return;
    try {
      fn(venta, formato);
    } catch (e) {
      setError(errMsg(e));
    }
  }

  if (loading) return <Spinner />;
  if (!venta) return <Alert>{error || 'Comprobante no encontrado'}</Alert>;

  return (
    <div className="mx-auto max-w-md">
      {esNueva && <Alert tipo="ok">Venta registrada. El stock ya se descontó.</Alert>}
      {error && <Alert onClose={() => setError('')}>{error}</Alert>}

      {/* Vista previa tipo ticket */}
      <article className="card mb-4 font-mono text-xs leading-5">
        <header className="mb-2 text-center">
          <div className="text-base font-bold">{TIENDA.nombre}</div>
          <div>{TIENDA.rubro}</div>
          <div>{TIENDA.direccion}</div>
          <div>Tel: {TIENDA.telefono}</div>
        </header>
        <hr className="my-2 border-dashed border-gray-400" />
        <div className="text-center font-bold">COMPROBANTE INTERNO DE VENTA</div>
        <div className="text-center text-sm font-bold">{venta.numero_comprobante}</div>
        <div className="mt-1 flex justify-between"><span>Fecha:</span><span>{formatFechaHora(venta.fecha)}</span></div>
        {venta.profiles?.nombre && <div className="flex justify-between"><span>Atendió:</span><span>{venta.profiles.nombre}</span></div>}
        <div className="flex justify-between"><span>Pago:</span><span className="capitalize">{venta.metodo_pago}</span></div>
        <hr className="my-2 border-dashed border-gray-400" />
        {venta.sale_items.map((it) => (
          <div key={it.id} className="mb-1">
            <div>{it.descripcion}</div>
            <div className="flex justify-between pl-3">
              <span>{it.cantidad} x {formatCOP(it.precio_unitario)}</span>
              <span>{formatCOP(it.subtotal)}</span>
            </div>
          </div>
        ))}
        <hr className="my-2 border-dashed border-gray-400" />
        <div className="flex justify-between"><span>Subtotal:</span><span>{formatCOP(venta.total)}</span></div>
        <div className="flex justify-between text-base font-bold"><span>TOTAL:</span><span>{formatCOP(venta.total)}</span></div>
        <hr className="my-2 border-dashed border-gray-400" />
        <p className="text-center font-bold">{LEYENDA_COMPROBANTE}</p>
        <p className="mt-2 text-center">¡Gracias por su compra!</p>
      </article>

      <div className="card space-y-3">
        <div>
          <label className="label" htmlFor="formato">Formato de impresión</label>
          <select id="formato" className="input" value={formato} onChange={(e) => setFormato(e.target.value as FormatoComprobante)}>
            <option value="80mm">Ticket 80 mm</option>
            <option value="58mm">Ticket 58 mm</option>
            <option value="a4">Hoja A4</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" onClick={() => accion(imprimirComprobante)}>Imprimir</button>
          <button className="btn-secondary" onClick={() => accion(descargarComprobante)}>Descargar PDF</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link to="/pos" className="btn-secondary">Nueva venta</Link>
          <Link to="/comprobantes" className="btn-secondary">Ver comprobantes</Link>
        </div>
      </div>
    </div>
  );
}
