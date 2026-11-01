import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { buscarPorCodigo, buscarPorNombre } from '../services/variants';
import { registrarVenta } from '../services/sales';
import { precioDe, type VariantConProducto } from '../types';
import { errMsg, formatCOP } from '../lib/format';
import { METODOS_PAGO } from '../lib/config';
import { Alert, PageHeader } from '../components/ui';

interface Linea {
  variant: VariantConProducto;
  cantidad: number;
}

type Mensaje = { tipo: 'error' | 'ok' | 'info'; texto: string } | null;

export default function POS() {
  const navigate = useNavigate();
  const [carrito, setCarrito] = useState<Linea[]>([]);
  const [codigo, setCodigo] = useState('');
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const [sugerencias, setSugerencias] = useState<VariantConProducto[]>([]);
  const [metodo, setMetodo] = useState<string>('efectivo');
  const [cobrando, setCobrando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // El lector USB "teclea" el código y pulsa Enter: el campo debe tener siempre el foco.
  // carritoRef es la fuente de verdad síncrona: si se escanean dos códigos seguidos
  // no se pierde ninguno por usar un estado desactualizado.
  const carritoRef = useRef<Linea[]>([]);
  const guardarCarrito = (n: Linea[]) => {
    carritoRef.current = n;
    setCarrito(n);
  };

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const total = carrito.reduce((s, l) => s + precioDe(l.variant) * l.cantidad, 0);
  const unidades = carrito.reduce((s, l) => s + l.cantidad, 0);

  function agregar(v: VariantConProducto) {
    const etiqueta = `${v.products.nombre} ${v.talla}/${v.color}`;
    if (!v.activo || !v.products.activo) {
      setMensaje({ tipo: 'error', texto: `${etiqueta} está inactivo y no se puede vender` });
      return;
    }
    const actual = carritoRef.current;
    const existente = actual.find((l) => l.variant.id === v.id);
    const nueva = (existente?.cantidad ?? 0) + 1;
    if (nueva > v.stock) {
      setMensaje({
        tipo: 'error',
        texto: v.stock === 0 ? `${etiqueta}: sin stock` : `${etiqueta}: solo hay ${v.stock} en stock`,
      });
      return;
    }
    guardarCarrito(
      existente
        ? actual.map((l) => (l.variant.id === v.id ? { ...l, cantidad: nueva } : l))
        : [...actual, { variant: v, cantidad: 1 }],
    );
    setMensaje({ tipo: 'ok', texto: `Agregado: ${etiqueta}` });
  }

  async function onScan(e: FormEvent) {
    e.preventDefault();
    const texto = codigo.trim();
    if (!texto) return;
    setCodigo('');
    setSugerencias([]);
    try {
      const v = await buscarPorCodigo(texto);
      if (v) {
        agregar(v);
      } else {
        // No es un código de barras conocido → intentamos buscar por nombre
        const lista = await buscarPorNombre(texto);
        if (lista.length === 0) setMensaje({ tipo: 'error', texto: `No se encontró "${texto}"` });
        else {
          setSugerencias(lista);
          setMensaje({ tipo: 'info', texto: 'Elige la variante a agregar:' });
        }
      }
    } catch (err) {
      setMensaje({ tipo: 'error', texto: errMsg(err) });
    } finally {
      inputRef.current?.focus();
    }
  }

  function cambiarCantidad(id: string, cantidad: number) {
    const actual = carritoRef.current;
    const linea = actual.find((l) => l.variant.id === id);
    if (!linea || !Number.isFinite(cantidad)) return;
    const c = Math.max(1, Math.min(Math.floor(cantidad), linea.variant.stock));
    guardarCarrito(actual.map((l) => (l.variant.id === id ? { ...l, cantidad: c } : l)));
  }

  function quitar(id: string) {
    guardarCarrito(carritoRef.current.filter((l) => l.variant.id !== id));
    inputRef.current?.focus();
  }

  async function cobrar() {
    if (carrito.length === 0 || cobrando) return;
    setCobrando(true);
    setMensaje(null);
    try {
      // Una sola llamada: la base de datos valida stock, descuenta y numera de forma atómica
      const ventaId = await registrarVenta(
        carrito.map((l) => ({ variant_id: l.variant.id, cantidad: l.cantidad })),
        metodo,
      );
      navigate(`/comprobantes/${ventaId}`, { state: { nuevo: true } });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: errMsg(err) });
      setCobrando(false);
    }
  }

  return (
    <div>
      <PageHeader titulo="Punto de Venta" />

      <form onSubmit={onScan} className="mb-3 flex gap-2">
        <input
          ref={inputRef}
          className="input text-lg"
          placeholder="Escanea el código de barras (o escribe un nombre y pulsa Enter)"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          autoComplete="off"
          inputMode="text"
        />
        <button type="submit" className="btn-primary">Agregar</button>
      </form>

      {mensaje && <Alert tipo={mensaje.tipo} onClose={() => setMensaje(null)}>{mensaje.texto}</Alert>}

      {sugerencias.length > 0 && (
        <div className="card mb-3 p-2">
          {sugerencias.map((s) => (
            <button key={s.id} type="button"
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-gray-100"
              onClick={() => { agregar(s); setSugerencias([]); inputRef.current?.focus(); }}>
              <span>{s.products.nombre} — {s.talla} / {s.color}</span>
              <span className="text-gray-500">{formatCOP(precioDe(s))} · stock {s.stock}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <section className="card overflow-x-auto p-0">
          {carrito.length === 0 ? (
            <p className="p-6 text-center text-sm text-gray-500">El carrito está vacío. Escanea una prenda para empezar.</p>
          ) : (
            <table className="table-base">
              <thead>
                <tr><th>Producto</th><th>Precio</th><th className="w-36">Cant.</th><th className="text-right">Subtotal</th><th></th></tr>
              </thead>
              <tbody>
                {carrito.map((l) => (
                  <tr key={l.variant.id}>
                    <td>
                      <div className="font-medium">{l.variant.products.nombre}</div>
                      <div className="text-xs text-gray-500">{l.variant.talla} / {l.variant.color} · stock {l.variant.stock}</div>
                    </td>
                    <td>{formatCOP(precioDe(l.variant))}</td>
                    <td>
                      <div className="flex items-center gap-1">
                        <button type="button" className="btn-secondary btn-sm" aria-label="Menos"
                          onClick={() => cambiarCantidad(l.variant.id, l.cantidad - 1)}>−</button>
                        <input type="number" min={1} max={l.variant.stock} className="input w-14 px-1 py-1 text-center"
                          value={l.cantidad} onChange={(e) => cambiarCantidad(l.variant.id, Number(e.target.value))} />
                        <button type="button" className="btn-secondary btn-sm" aria-label="Más"
                          onClick={() => cambiarCantidad(l.variant.id, l.cantidad + 1)}>+</button>
                      </div>
                    </td>
                    <td className="text-right font-medium">{formatCOP(precioDe(l.variant) * l.cantidad)}</td>
                    <td className="text-right">
                      <button type="button" className="text-red-600 hover:underline" onClick={() => quitar(l.variant.id)}>Quitar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <aside className="card h-fit space-y-3">
          <div className="flex justify-between text-sm text-gray-600">
            <span>Unidades</span><span>{unidades}</span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-sm text-gray-600">Total</span>
            <span className="text-3xl font-bold">{formatCOP(total)}</span>
          </div>
          <div>
            <label className="label" htmlFor="pago">Método de pago</label>
            <select id="pago" className="input capitalize" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
              {METODOS_PAGO.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <button className="btn-primary w-full py-3 text-base" disabled={carrito.length === 0 || cobrando} onClick={cobrar}>
            {cobrando ? 'Registrando…' : 'Cobrar y generar comprobante'}
          </button>
          {carrito.length > 0 && (
            <button className="btn-secondary w-full" disabled={cobrando}
              onClick={() => { guardarCarrito([]); setMensaje(null); inputRef.current?.focus(); }}>
              Vaciar carrito
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
