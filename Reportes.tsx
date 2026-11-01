import { useEffect, useState } from 'react';
import { masVendidos, stockBajo, ventasPorDia } from '../services/reports';
import type { MasVendido, StockBajo, VentaDia } from '../types';
import { errMsg, formatCOP, formatDia, hoyISO } from '../lib/format';
import { Alert, PageHeader, Spinner } from '../components/ui';

export default function Reportes() {
  const [desde, setDesde] = useState(hoyISO(-6));
  const [hasta, setHasta] = useState(hoyISO());
  const [dias, setDias] = useState<VentaDia[]>([]);
  const [top, setTop] = useState<MasVendido[]>([]);
  const [bajo, setBajo] = useState<StockBajo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (desde > hasta) {
      setError('La fecha "desde" no puede ser posterior a "hasta"');
      return;
    }
    let vigente = true;
    setLoading(true);
    Promise.all([ventasPorDia(desde, hasta), masVendidos(desde, hasta, 10), stockBajo()])
      .then(([d, t, b]) => {
        if (!vigente) return;
        setDias(d);
        setTop(t);
        setBajo(b);
        setError('');
      })
      .catch((e) => vigente && setError(errMsg(e)))
      .finally(() => vigente && setLoading(false));
    return () => { vigente = false; };
  }, [desde, hasta]);

  const totalPeriodo = dias.reduce((s, d) => s + d.total, 0);
  const ventasPeriodo = dias.reduce((s, d) => s + d.num_ventas, 0);

  return (
    <div>
      <PageHeader titulo="Reportes" />
      {error && <Alert onClose={() => setError('')}>{error}</Alert>}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="r-desde">Desde</label>
          <input id="r-desde" type="date" className="input" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="r-hasta">Hasta</label>
          <input id="r-hasta" type="date" className="input" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <button className="btn-secondary" onClick={() => { setDesde(hoyISO()); setHasta(hoyISO()); }}>Hoy</button>
        <button className="btn-secondary" onClick={() => { setDesde(hoyISO(-6)); setHasta(hoyISO()); }}>Últimos 7 días</button>
        <button className="btn-secondary" onClick={() => { setDesde(hoyISO(-29)); setHasta(hoyISO()); }}>Últimos 30 días</button>
      </div>

      {loading ? (
        <Spinner />
      ) : (
        <div className="space-y-4">
          <section className="card overflow-x-auto p-0">
            <div className="flex items-center justify-between p-4 pb-2">
              <h2 className="font-semibold">Ventas por día</h2>
              <span className="text-sm text-gray-600">{ventasPeriodo} venta(s) · <strong>{formatCOP(totalPeriodo)}</strong></span>
            </div>
            {dias.length === 0 ? (
              <p className="p-4 pt-0 text-sm text-gray-500">Sin ventas en el rango seleccionado.</p>
            ) : (
              <table className="table-base">
                <thead><tr><th>Día</th><th className="text-right">Comprobantes</th><th className="text-right">Total</th></tr></thead>
                <tbody>
                  {dias.map((d) => (
                    <tr key={d.dia}>
                      <td>{formatDia(d.dia)}</td>
                      <td className="text-right">{d.num_ventas}</td>
                      <td className="text-right font-medium">{formatCOP(d.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="card overflow-x-auto p-0">
            <h2 className="p-4 pb-2 font-semibold">Productos más vendidos</h2>
            {top.length === 0 ? (
              <p className="p-4 pt-0 text-sm text-gray-500">Sin ventas en el rango seleccionado.</p>
            ) : (
              <table className="table-base">
                <thead><tr><th>#</th><th>Producto</th><th>Código</th><th className="text-right">Unidades</th><th className="text-right">Total</th></tr></thead>
                <tbody>
                  {top.map((t, i) => (
                    <tr key={t.variant_id}>
                      <td>{i + 1}</td>
                      <td className="font-medium">{t.descripcion}</td>
                      <td className="font-mono text-xs">{t.codigo_barras}</td>
                      <td className="text-right">{t.unidades}</td>
                      <td className="text-right">{formatCOP(t.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="card overflow-x-auto p-0">
            <h2 className="p-4 pb-2 font-semibold">Stock bajo (actual)</h2>
            {bajo.length === 0 ? (
              <p className="p-4 pt-0 text-sm text-gray-500">No hay variantes por debajo del mínimo.</p>
            ) : (
              <table className="table-base">
                <thead><tr><th>Producto</th><th>Categoría</th><th>Talla / Color</th><th className="text-right">Stock</th><th className="text-right">Mínimo</th></tr></thead>
                <tbody>
                  {bajo.map((b) => (
                    <tr key={b.variant_id}>
                      <td className="font-medium">{b.producto}</td>
                      <td>{b.categoria ?? '—'}</td>
                      <td>{b.talla} / {b.color}</td>
                      <td className="text-right font-semibold text-red-600">{b.stock}</td>
                      <td className="text-right">{b.stock_minimo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
