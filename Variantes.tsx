import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { obtenerProducto } from '../services/products';
import {
  actualizarVariante,
  crearVariante,
  eliminarVariante,
  generarCodigoBarras,
  listarVariantesDeProducto,
} from '../services/variants';
import type { Product, Variant } from '../types';
import { errMsg, formatCOP } from '../lib/format';
import { imprimirEtiquetas } from '../lib/labels';
import { Alert, Badge, Modal, PageHeader, Spinner } from '../components/ui';

interface Form {
  id?: string;
  talla: string;
  color: string;
  codigo_barras: string;
  stock_inicial: string; // solo al crear; después el stock se cambia desde Inventario
  stock_minimo: string;
  precio: string; // vacío = usa el precio base del producto
  activo: boolean;
}

const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Única', '6', '8', '10', '12', '14', '16', '28', '30', '32', '34', '36', '38', '40'];

const nuevoForm = (): Form => ({
  talla: '', color: '', codigo_barras: generarCodigoBarras(), stock_inicial: '0', stock_minimo: '3', precio: '', activo: true,
});

export default function Variantes() {
  const { id = '' } = useParams();
  const [producto, setProducto] = useState<Product | null>(null);
  const [variantes, setVariantes] = useState<Variant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [p, v] = await Promise.all([obtenerProducto(id), listarVariantesDeProducto(id)]);
      setProducto(p);
      setVariantes(v);
      setError('');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!form || !producto) return;

    const talla = form.talla.trim();
    const color = form.color.trim();
    const codigo = form.codigo_barras.trim();
    const stockMin = Number(form.stock_minimo);
    const stockIni = Number(form.stock_inicial);
    const precio = form.precio.trim() === '' ? null : Number(form.precio);

    if (!talla || !color) return setErrorForm('Talla y color son obligatorios');
    if (!codigo) return setErrorForm('El código de barras es obligatorio');
    if (!Number.isInteger(stockMin) || stockMin < 0) return setErrorForm('El stock mínimo debe ser un entero ≥ 0');
    if (!form.id && (!Number.isInteger(stockIni) || stockIni < 0)) return setErrorForm('El stock inicial debe ser un entero ≥ 0');
    if (precio !== null && (Number.isNaN(precio) || precio < 0)) return setErrorForm('El precio no es válido');

    setGuardando(true);
    try {
      const base = { talla, color, codigo_barras: codigo, stock_minimo: stockMin, precio, activo: form.activo };
      if (form.id) await actualizarVariante(form.id, base);
      else await crearVariante({ ...base, product_id: producto.id }, stockIni);
      setForm(null);
      await cargar();
    } catch (err) {
      setErrorForm(errMsg(err));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(v: Variant) {
    if (!window.confirm(`¿Eliminar la variante ${v.talla} / ${v.color}?`)) return;
    try {
      await eliminarVariante(v.id);
      await cargar();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  function etiquetas(lista: Variant[], preguntar: boolean) {
    if (!producto) return;
    let copias = 1;
    if (preguntar) {
      const r = window.prompt('¿Cuántas etiquetas imprimir por variante?', '1');
      if (r === null) return;
      copias = Math.floor(Number(r));
      if (!Number.isFinite(copias) || copias < 1 || copias > 200) return setError('Cantidad de etiquetas no válida (1 a 200)');
    }
    const ok = imprimirEtiquetas(
      lista.map((v) => ({
        producto: producto.nombre,
        talla: v.talla,
        color: v.color,
        codigo: v.codigo_barras,
        precio: Number(v.precio ?? producto.precio_base),
        copias,
      })),
    );
    if (!ok) setError('No hay etiquetas para imprimir');
  }

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="mb-2 text-sm">
        <Link to="/productos" className="text-brand-600 hover:underline">← Productos</Link>
      </div>
      <PageHeader titulo={producto ? `Variantes: ${producto.nombre}` : 'Variantes'}>
        {variantes.length > 0 && (
          <button className="btn-secondary" onClick={() => etiquetas(variantes, true)}>Imprimir etiquetas</button>
        )}
        <button className="btn-primary" disabled={!producto} onClick={() => { setErrorForm(''); setForm(nuevoForm()); }}>
          + Nueva variante
        </button>
      </PageHeader>
      {producto && (
        <p className="mb-3 text-sm text-gray-600">
          Precio base: <strong>{formatCOP(producto.precio_base)}</strong>
          {producto.categories?.nombre ? ` · Categoría: ${producto.categories.nombre}` : ''}
        </p>
      )}
      {error && <Alert onClose={() => setError('')}>{error}</Alert>}

      <div className="card overflow-x-auto p-0">
        {variantes.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">Este producto aún no tiene variantes (talla/color).</p>
        ) : (
          <table className="table-base">
            <thead>
              <tr><th>Talla</th><th>Color</th><th>Código de barras</th><th>Stock</th><th>Precio</th><th>Estado</th><th className="text-right">Acciones</th></tr>
            </thead>
            <tbody>
              {variantes.map((v) => (
                <tr key={v.id}>
                  <td className="font-medium">{v.talla}</td>
                  <td>{v.color}</td>
                  <td className="font-mono text-xs">{v.codigo_barras}</td>
                  <td>
                    <span className={v.stock <= v.stock_minimo ? 'font-semibold text-red-600' : ''}>{v.stock}</span>
                    <span className="text-xs text-gray-400"> / mín. {v.stock_minimo}</span>
                  </td>
                  <td>{v.precio != null ? formatCOP(v.precio) : <span className="text-gray-400">base</span>}</td>
                  <td>{v.activo ? <Badge color="green">Activa</Badge> : <Badge>Inactiva</Badge>}</td>
                  <td className="space-x-2 whitespace-nowrap text-right">
                    <button className="btn-secondary btn-sm" onClick={() => etiquetas([v], true)}>Etiqueta</button>
                    <button className="btn-secondary btn-sm" onClick={() => {
                      setErrorForm('');
                      setForm({
                        id: v.id, talla: v.talla, color: v.color, codigo_barras: v.codigo_barras,
                        stock_inicial: '0', stock_minimo: String(v.stock_minimo),
                        precio: v.precio != null ? String(v.precio) : '', activo: v.activo,
                      });
                    }}>Editar</button>
                    <button className="btn-danger btn-sm" onClick={() => eliminar(v)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {form && (
        <Modal titulo={form.id ? 'Editar variante' : 'Nueva variante'} onClose={() => setForm(null)}>
          <form onSubmit={guardar} className="space-y-3">
            {errorForm && <Alert>{errorForm}</Alert>}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="v-talla">Talla</label>
                <input id="v-talla" list="tallas" className="input" autoFocus value={form.talla}
                  onChange={(e) => setForm({ ...form, talla: e.target.value })} />
                <datalist id="tallas">{TALLAS.map((t) => <option key={t} value={t} />)}</datalist>
              </div>
              <div>
                <label className="label" htmlFor="v-color">Color</label>
                <input id="v-color" className="input" value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })} />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="v-codigo">Código de barras (único)</label>
              <div className="flex gap-2">
                <input id="v-codigo" className="input font-mono" value={form.codigo_barras}
                  onChange={(e) => setForm({ ...form, codigo_barras: e.target.value })} />
                <button type="button" className="btn-secondary whitespace-nowrap"
                  onClick={() => setForm({ ...form, codigo_barras: generarCodigoBarras() })}>
                  Generar
                </button>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Puedes escanear el código que ya trae la prenda o generar uno interno e imprimir la etiqueta.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {!form.id && (
                <div>
                  <label className="label" htmlFor="v-stock">Stock inicial</label>
                  <input id="v-stock" type="number" min="0" step="1" className="input" value={form.stock_inicial}
                    onChange={(e) => setForm({ ...form, stock_inicial: e.target.value })} />
                </div>
              )}
              <div>
                <label className="label" htmlFor="v-min">Stock mínimo (alerta)</label>
                <input id="v-min" type="number" min="0" step="1" className="input" value={form.stock_minimo}
                  onChange={(e) => setForm({ ...form, stock_minimo: e.target.value })} />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="v-precio">Precio de esta variante (opcional)</label>
              <input id="v-precio" type="number" min="0" step="100" className="input" placeholder="Vacío = precio base"
                value={form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} />
            </div>

            {form.id && (
              <p className="text-xs text-gray-500">El stock se modifica desde Inventario (entradas, salidas y ajustes).</p>
            )}

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} />
              Variante activa (se puede vender)
            </label>

            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setForm(null)}>Cancelar</button>
              <button type="submit" className="btn-primary" disabled={guardando}>
                {guardando ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
