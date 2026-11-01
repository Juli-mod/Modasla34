import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ajustarStock, listarMovimientos } from '../services/inventory';
import { listarInventario } from '../services/variants';
import type { StockMovement, TipoMovimiento, VariantConProducto } from '../types';
import { errMsg, formatFechaHora } from '../lib/format';
import { Alert, Badge, Modal, PageHeader, Spinner } from '../components/ui';

interface FormMov {
  variante: VariantConProducto;
  tipo: TipoMovimiento;
  cantidad: string;
  motivo: string;
}

const TITULO_TIPO: Record<TipoMovimiento, string> = {
  entrada: 'Entrada de mercancía',
  salida: 'Salida de mercancía',
  ajuste: 'Ajuste de inventario (conteo físico)',
};

export default function Inventario() {
  const [tab, setTab] = useState<'existencias' | 'movimientos'>('existencias');
  const [variantes, setVariantes] = useState<VariantConProducto[]>([]);
  const [movs, setMovs] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [soloBajo, setSoloBajo] = useState(false);
  const [form, setForm] = useState<FormMov | null>(null);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [v, m] = await Promise.all([listarInventario(), listarMovimientos()]);
      setVariantes(v);
      setMovs(m);
      setError('');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return variantes.filter((v) => {
      if (soloBajo && v.stock > v.stock_minimo) return false;
      if (!q) return true;
      return (
        v.products.nombre.toLowerCase().includes(q) ||
        v.codigo_barras.toLowerCase().includes(q) ||
        v.talla.toLowerCase().includes(q) ||
        v.color.toLowerCase().includes(q)
      );
    });
  }, [variantes, busqueda, soloBajo]);

  function abrir(v: VariantConProducto, tipo: TipoMovimiento) {
    setErrorForm('');
    setForm({ variante: v, tipo, cantidad: tipo === 'ajuste' ? String(v.stock) : '', motivo: '' });
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const cant = Number(form.cantidad);
    if (form.cantidad === '' || !Number.isInteger(cant) || cant < 0) return setErrorForm('Ingresa una cantidad entera válida');
    if (form.tipo !== 'ajuste' && cant === 0) return setErrorForm('La cantidad debe ser mayor a cero');
    if (form.tipo === 'salida' && cant > form.variante.stock) {
      return setErrorForm(`La salida supera el stock disponible (${form.variante.stock})`);
    }

    setGuardando(true);
    try {
      const nuevo = await ajustarStock(form.variante.id, form.tipo, cant, form.motivo.trim());
      setOk(`Stock actualizado: ${form.variante.products.nombre} ${form.variante.talla}/${form.variante.color} → ${nuevo} unidades`);
      setForm(null);
      await cargar();
    } catch (err) {
      setErrorForm(errMsg(err));
    } finally {
      setGuardando(false);
    }
  }

  const bajoCount = variantes.filter((v) => v.activo && v.stock <= v.stock_minimo).length;

  return (
    <div>
      <PageHeader titulo="Inventario" />
      {error && <Alert onClose={() => setError('')}>{error}</Alert>}
      {ok && <Alert tipo="ok" onClose={() => setOk('')}>{ok}</Alert>}

      <div className="mb-3 flex gap-2 border-b border-gray-200">
        {(['existencias', 'movimientos'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium capitalize ${
              tab === t ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}>
            {t === 'existencias' ? `Existencias${bajoCount ? ` (${bajoCount} con stock bajo)` : ''}` : 'Historial de movimientos'}
          </button>
        ))}
      </div>

      {loading ? (
        <Spinner />
      ) : tab === 'existencias' ? (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <input className="input max-w-xs" placeholder="Buscar producto, talla, color o código…"
              value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={soloBajo} onChange={(e) => setSoloBajo(e.target.checked)} />
              Solo stock bajo
            </label>
          </div>
          <div className="card overflow-x-auto p-0">
            {filtradas.length === 0 ? (
              <p className="p-4 text-sm text-gray-500">No hay variantes que mostrar.</p>
            ) : (
              <table className="table-base">
                <thead>
                  <tr><th>Producto</th><th>Talla / Color</th><th>Código</th><th>Stock</th><th className="text-right">Movimiento</th></tr>
                </thead>
                <tbody>
                  {filtradas.map((v) => {
                    const bajo = v.stock <= v.stock_minimo;
                    return (
                      <tr key={v.id}>
                        <td className="font-medium">
                          {v.products.nombre}
                          {!v.activo && <span className="ml-2"><Badge>Inactiva</Badge></span>}
                        </td>
                        <td>{v.talla} / {v.color}</td>
                        <td className="font-mono text-xs">{v.codigo_barras}</td>
                        <td>
                          <span className={bajo ? 'font-semibold text-red-600' : ''}>{v.stock}</span>
                          <span className="text-xs text-gray-400"> / mín. {v.stock_minimo}</span>
                          {bajo && <span className="ml-2"><Badge color={v.stock === 0 ? 'red' : 'amber'}>{v.stock === 0 ? 'Agotado' : 'Bajo'}</Badge></span>}
                        </td>
                        <td className="space-x-1 whitespace-nowrap text-right">
                          <button className="btn-secondary btn-sm" onClick={() => abrir(v, 'entrada')}>+ Entrada</button>
                          <button className="btn-secondary btn-sm" onClick={() => abrir(v, 'salida')}>− Salida</button>
                          <button className="btn-secondary btn-sm" onClick={() => abrir(v, 'ajuste')}>Ajustar</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <div className="card overflow-x-auto p-0">
          {movs.length === 0 ? (
            <p className="p-4 text-sm text-gray-500">Aún no hay movimientos.</p>
          ) : (
            <table className="table-base">
              <thead>
                <tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th className="text-right">Cambio</th><th className="text-right">Stock</th><th>Motivo</th></tr>
              </thead>
              <tbody>
                {movs.map((m) => {
                  const delta = m.stock_resultante - m.stock_anterior;
                  return (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap">{formatFechaHora(m.fecha)}</td>
                      <td>
                        {m.variants ? `${m.variants.products.nombre} - ${m.variants.talla} / ${m.variants.color}` : '—'}
                      </td>
                      <td>
                        <Badge color={m.tipo === 'entrada' ? 'green' : m.tipo === 'salida' ? 'red' : 'amber'}>{m.tipo}</Badge>
                      </td>
                      <td className={`text-right font-medium ${delta < 0 ? 'text-red-600' : delta > 0 ? 'text-green-700' : ''}`}>
                        {delta > 0 ? `+${delta}` : delta}
                      </td>
                      <td className="whitespace-nowrap text-right text-gray-500">{m.stock_anterior} → {m.stock_resultante}</td>
                      <td className="text-gray-600">{m.motivo ?? ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {form && (
        <Modal titulo={TITULO_TIPO[form.tipo]} onClose={() => setForm(null)}>
          <form onSubmit={guardar} className="space-y-3">
            {errorForm && <Alert>{errorForm}</Alert>}
            <p className="text-sm">
              <strong>{form.variante.products.nombre}</strong> · {form.variante.talla} / {form.variante.color}
              <br />
              <span className="text-gray-500">Stock actual: {form.variante.stock}</span>
            </p>
            <div>
              <label className="label" htmlFor="m-cant">
                {form.tipo === 'ajuste' ? 'Nuevo stock (cantidad contada)' : 'Cantidad'}
              </label>
              <input id="m-cant" type="number" min="0" step="1" autoFocus className="input" value={form.cantidad}
                onChange={(e) => setForm({ ...form, cantidad: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="m-motivo">Motivo</label>
              <input id="m-motivo" className="input" placeholder={form.tipo === 'entrada' ? 'Ej. Compra a proveedor' : form.tipo === 'salida' ? 'Ej. Prenda dañada' : 'Ej. Conteo físico'}
                value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setForm(null)}>Cancelar</button>
              <button type="submit" className="btn-primary" disabled={guardando}>
                {guardando ? 'Guardando…' : 'Registrar'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
