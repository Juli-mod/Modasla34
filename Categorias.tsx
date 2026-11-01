import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  actualizarCategoria,
  crearCategoria,
  eliminarCategoria,
  listarCategorias,
} from '../services/categories';
import type { Category } from '../types';
import { errMsg } from '../lib/format';
import { Alert, Modal, PageHeader, Spinner } from '../components/ui';

export default function Categorias() {
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState<{ id?: string; nombre: string } | null>(null);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setItems(await listarCategorias());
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

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!editando) return;
    const nombre = editando.nombre.trim();
    if (!nombre) {
      setErrorForm('El nombre es obligatorio');
      return;
    }
    setGuardando(true);
    try {
      if (editando.id) await actualizarCategoria(editando.id, nombre);
      else await crearCategoria(nombre);
      setEditando(null);
      await cargar();
    } catch (err) {
      setErrorForm(errMsg(err));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(c: Category) {
    if (!window.confirm(`¿Eliminar la categoría "${c.nombre}"?`)) return;
    try {
      await eliminarCategoria(c.id);
      await cargar();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  return (
    <div>
      <PageHeader titulo="Categorías">
        <button className="btn-primary" onClick={() => { setErrorForm(''); setEditando({ nombre: '' }); }}>
          + Nueva categoría
        </button>
      </PageHeader>
      {error && <Alert onClose={() => setError('')}>{error}</Alert>}

      <div className="card overflow-x-auto p-0">
        {loading ? (
          <Spinner />
        ) : items.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">No hay categorías todavía.</p>
        ) : (
          <table className="table-base">
            <thead>
              <tr><th>Nombre</th><th className="w-40 text-right">Acciones</th></tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium">{c.nombre}</td>
                  <td className="space-x-2 text-right">
                    <button className="btn-secondary btn-sm"
                      onClick={() => { setErrorForm(''); setEditando({ id: c.id, nombre: c.nombre }); }}>
                      Editar
                    </button>
                    <button className="btn-danger btn-sm" onClick={() => eliminar(c)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editando && (
        <Modal titulo={editando.id ? 'Editar categoría' : 'Nueva categoría'} onClose={() => setEditando(null)}>
          <form onSubmit={guardar} className="space-y-3">
            {errorForm && <Alert>{errorForm}</Alert>}
            <div>
              <label className="label" htmlFor="cat-nombre">Nombre</label>
              <input id="cat-nombre" className="input" autoFocus value={editando.nombre}
                onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setEditando(null)}>Cancelar</button>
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
