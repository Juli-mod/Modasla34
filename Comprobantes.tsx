import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listarVentas } from '../services/sales';
import type { Sale } from '../types';
import { errMsg, formatCOP, formatFechaHora, hoyISO } from '../lib/format';
import { Alert, PageHeader, Spinner } from '../components/ui';

export default function Comprobantes() {
  const [desde, setDesde] = useState(hoyISO());
  const [hasta, setHasta] = useState(hoyISO());
  const [ventas, setVentas] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (desde > hasta) {
      setError('La fecha "desde" no puede ser posterior a "hasta"');
      return;
    }
    let vigente = true;
    setLoading(true);
    listarVentas(desde, hasta)
      .then((v) => { if (vigente) { setVentas(v); setError(''); } })
      .catch((e) => vigente && setError(errMsg(e)))
      .finally(() => vigente && setLoading(false));
    return () => { vigente = false; };
  }, [desde, hasta]);

  const total = ventas.reduce((s, v) => s + Number(v.total), 0);

  return (
    <div>
      <PageHeader titulo="Comprobantes de venta">
        <Link to="/pos" className="btn-primary">Nueva venta</Link>
      </PageHeader>
      {error && <Alert onClose={() => setError('')}>{error}</Alert>}

      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="desde">Desde</label>
          <input id="desde" type="date" className="input" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="hasta">Hasta</label>
          <input id="hasta" type="date" className="input" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <div className="pb-2 text-sm text-gray-600">
          {ventas.length} comprobante(s) · <strong>{formatCOP(total)}</strong>
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        {loading ? (
          <Spinner />
        ) : ventas.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">No hay comprobantes en este rango.</p>
        ) : (
          <table className="table-base">
            <thead>
              <tr><th>Número</th><th>Fecha</th><th>Atendió</th><th>Pago</th><th className="text-right">Total</th><th></th></tr>
            </thead>
            <tbody>
              {ventas.map((v) => (
                <tr key={v.id}>
                  <td className="font-mono font-medium">{v.numero_comprobante}</td>
                  <td>{formatFechaHora(v.fecha)}</td>
                  <td>{v.profiles?.nombre ?? '—'}</td>
                  <td className="capitalize">{v.metodo_pago}</td>
                  <td className="text-right font-medium">{formatCOP(v.total)}</td>
                  <td className="text-right">
                    <Link to={`/comprobantes/${v.id}`} className="btn-secondary btn-sm">Ver</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
