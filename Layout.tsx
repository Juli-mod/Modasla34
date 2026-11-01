import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { TIENDA } from '../lib/config';

// adminOnly: el vendedor solo ve Punto de Venta y Comprobantes
const LINKS = [
  { to: '/', label: 'Dashboard', adminOnly: true, end: true },
  { to: '/pos', label: 'Punto de Venta', adminOnly: false },
  { to: '/comprobantes', label: 'Comprobantes', adminOnly: false },
  { to: '/productos', label: 'Productos', adminOnly: true },
  { to: '/categorias', label: 'Categorías', adminOnly: true },
  { to: '/inventario', label: 'Inventario', adminOnly: true },
  { to: '/reportes', label: 'Reportes', adminOnly: true },
];

export default function Layout() {
  const { profile, isAdmin, signOut } = useAuth();
  const links = LINKS.filter((l) => isAdmin || !l.adminOnly);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-gray-200 bg-white md:w-56 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-4 py-3 md:block">
          <div>
            <div className="text-lg font-bold text-brand-600">{TIENDA.nombre}</div>
            <div className="text-xs text-gray-500">Inventario y Punto de Venta</div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:pb-4">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-gray-600 hover:bg-gray-100'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden border-t border-gray-100 p-4 text-xs text-gray-500 md:block">
          <div className="mb-1 font-medium text-gray-700">{profile?.nombre ?? 'Usuario'}</div>
          <div className="mb-2 capitalize">{profile?.rol}</div>
          <button onClick={signOut} className="btn-secondary btn-sm w-full">
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 md:p-6">
        {/* En móvil el botón de salir va arriba */}
        <div className="mb-3 flex justify-end md:hidden">
          <button onClick={signOut} className="btn-secondary btn-sm">
            Cerrar sesión
          </button>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
