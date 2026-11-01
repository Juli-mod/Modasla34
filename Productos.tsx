import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { listarCategorias } from '../services/categories';
import {
  actualizarProducto,
  crearProducto,
  eliminarProducto,
  listarProductos,
} from '../services/products';
import type { Category, Product } from '../types';
import { errMsg, formatCOP } from '../lib/format';
import { Alert, Badge, Modal, PageHeader, Spinner } from '../components/ui';

interface Form {
  id?: string;
  nombre: string;
  descripcion: string;
  category_id: string;
  precio_base: string;
  activo: boolean;
}

const VACIO: Form = { nombre: '', descripcion: '', category_id: '', precio_base: '', activo: true };

export default function Productos() {
  const [productos, setProductos] = useState<Product[]>([]);
  const [categorias, setCategorias] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroCat, setFiltroCat] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([listarProductos(), listarCategorias()]);
      setProductos(p);
      setCategorias(c);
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

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return productos.filter(
      (p) => (!q || p.nombre.toLowerCase().includes(q)) && (!filtroCat || p.category_id === filtroCat),
    );
  }, [productos, busqueda, filtroCat]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const precio = Number(form.precio_base);
    if (!form.nombre.trim()) return setErrorForm('El nombre es obligatorio');
    if (form.precio_base === '' || Number.isNaN(precio) || precio < 0) return setErrorForm('Ingresa un precio válido');

    const datos = {
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim() || null,
      category_id: form.category_id || null,
      precio_base: precio,
      activo: form.activo,
    };
    setGuardando(true);
    try {
      if (form.id) await actualizarProducto(form.id, datos);
      else await crearProducto(datos);
      setForm(null);
      await cargar();
    } catch (err) {
      setErrorForm(errMsg(err));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(p: Product) {
    if (!window.confirm(`¿Eliminar "${p.nombre}" y todas sus variantes?`)) return;
    try {
      await eliminarProducto(p.id);
      await cargar();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  function editar(p: Product) {
    setErrorForm('');
    setForm({
      id: p.id,
      nombre: p.nombre,
      descripcion: p.descripcion ?? '',
      category_id: p.category_id ?? '',
      precio_base: String(p.precio_base),
      activo: p.activo,
    });
  }

  return (
    <div>
      <PageHeader titulo="Productos">
        <button className="btn-primary" onClick={() => { setErrorForm(''); setForm(VACIO); }}>
          + Nuevo producto
        </button>
      </PageHeader>
      {error && <Alert onClose={() => setError('')}>{error}</Alert>}

      <div className="mb-3 flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder="Buscar por nombre…" value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)} />
        <select className="input max-w-[12rem]" value={filtroCat} onChange={(e) => setFiltroCat(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </div>

      <div className="card overflow-x-auto p-0">
        {loading ? (
          <Spinner />
        ) : filtrados.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">No hay productos que mostrar.</p>
        ) : (
          <table className="table-base">
            <thead>
              <tr><th>Producto</th><th>Categoría</th><th>Precio base</th><th>Estado</th><th className="text-right">Acciones</th></tr>
            </thead>
            <tbody>
              {filtrados.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="font-medium">{p.nombre}</div>
                    {p.descripcion && <div className="text-xs text-gray-500">{p.descripcion}</div>}
                  </td>
                  <td>{p.categories?.nombre ?? '—'}</td>
                  <td>{formatCOP(p.precio_base)}</td>
                  <td>{p.activo ? <Badge color="green">Activo</Badge> : <Badge>Inactivo</Badge>}</td>
                  <td className="space-x-2 whitespace-nowrap text-right">
                    <Link to={`/productos/${p.id}/variantes`} className="btn-primary btn-sm">Variantes</Link>
                    <button className="btn-secondary btn-sm" onClick={() => editar(p)}>Editar</button>
                    <button className="btn-danger btn-sm" onClick={() => eliminar(p)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {form && (
        <Modal titulo={form.id ? 'Editar producto' : 'Nuevo producto'} onClose={() => setForm(null)}>
          <form onSubmit={guardar} className="space-y-3">
            {errorForm && <Alert>{errorForm}</Alert>}
            <div>
              <label className="label" htmlFor="p-nombre">Nombre</label>
              <input id="p-nombre" className="input" autoFocus value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="p-cat">Categoría</label>
              <select id="p-cat" className="input" value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                <option value="">Sin categoría</option>
                {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="p-precio">Precio base (COP)</label>
              <input id="p-precio" type="number" min="0" step="100" className="input" value={form.precio_base}
                onChange={(e) => setForm({ ...form, precio_base: e.target.value })} />
              <p className="mt-1 text-xs text-gray-500">Cada variante puede tener su propio precio; si no, usa este.</p>
            </div>
            <div>
              <label className="label" htmlFor="p-desc">Descripción</label>
              <textarea id="p-desc" rows={3} className="input" value={form.descripcion}
                onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} />
              Producto activo (se puede vender)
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
