import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { masVendidos, stockBajo, ventasPorDia } from '../services/reports';
import type { MasVendido, StockBajo, VentaDia } from '../types';
import { errMsg, formatCOP, hoyISO } from '../lib/format';
import { Alert, PageHeader, Spinner } from '../components/ui';

export default function Dashboard() {
  const [hoy, setHoy] = useState<VentaDia | null>(null);
  const [top, setTop] = useState<MasVendido[]>([]);
  const [bajo, setBajo] = useState<StockBajo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fecha = hoyISO();
    Promise.all([ventasPorDia(fecha, fecha), masVendidos(fecha, fecha, 5), stockBajo()])
      .then(([v, t, b]) => {
        setHoy(v[0] ?? null);
        setTop(t);
        setBajo(b);
      })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;

  return (
    <div>
      <PageHeader titulo="Dashboard">
        <Link to="/pos" className="btn-primary">Nueva venta</Link>
      </PageHeader>
      {error && <Alert>{error}</Alert>}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="card">
          <div className="text-sm text-gray-500">Ventas de hoy</div>
          <div className="text-2xl font-bold">{formatCOP(hoy?.total ?? 0)}</div>
        </div>
        <div className="card">
          <div className="text-sm text-gray-500">Comprobantes hoy</div>
          <div className="text-2xl font-bold">{hoy?.num_ventas ?? 0}</div>
        </div>
        <div className="card">
          <div className="text-sm text-gray-500">Variantes con stock bajo</div>
          <div className={`text-2xl font-bold ${bajo.length > 0 ? 'text-red-600' : ''}`}>{bajo.length}</div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 font-semibold">Más vendidos hoy</h2>
          {top.length === 0 ? (
            <p className="text-sm text-gray-500">Aún no hay ventas hoy.</p>
          ) : (
            <table className="table-base">
              <tbody>
                {top.map((t) => (
                  <tr key={t.variant_id}>
                    <td>{t.descripcion}</td>
                    <td className="text-right font-medium">{t.unidades} u.</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Stock bajo</h2>
            <Link to="/inventario" className="text-sm text-brand-600 hover:underline">Ir a inventario</Link>
          </div>
          {bajo.length === 0 ? (
            <p className="text-sm text-gray-500">Todo el stock está por encima del mínimo.</p>
          ) : (
            <table className="table-base">
              <tbody>
                {bajo.slice(0, 8).map((b) => (
                  <tr key={b.variant_id}>
                    <td>{b.producto} - {b.talla} / {b.color}</td>
                    <td className="text-right font-medium text-red-600">{b.stock} (mín. {b.stock_minimo})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
