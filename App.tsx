import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { supabaseConfigurado } from './lib/supabase';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Categorias from './pages/Categorias';
import Productos from './pages/Productos';
import Variantes from './pages/Variantes';
import Inventario from './pages/Inventario';
import POS from './pages/POS';
import Comprobantes from './pages/Comprobantes';
import Comprobante from './pages/Comprobante';
import Reportes from './pages/Reportes';

function ConfiguracionFaltante() {
  return (
    <div className="mx-auto mt-16 max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
      <h1 className="mb-2 text-lg font-bold">Falta configurar Supabase</h1>
      <p className="mb-2">
        Crea un archivo <code>.env</code> en la raíz del proyecto (copia <code>.env.example</code>) con:
      </p>
      <pre className="mb-2 overflow-x-auto rounded bg-white p-3 text-xs">
        {`VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co\nVITE_SUPABASE_ANON_KEY=tu-anon-key`}
      </pre>
      <p>Luego reinicia <code>npm run dev</code>. Los pasos están en el README.</p>
    </div>
  );
}

export default function App() {
  if (!supabaseConfigurado) return <ConfiguracionFaltante />;

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          {/* Requiere sesión (admin o vendedor) */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/pos" element={<POS />} />
              <Route path="/comprobantes" element={<Comprobantes />} />
              <Route path="/comprobantes/:id" element={<Comprobante />} />

              {/* Solo administrador */}
              <Route element={<ProtectedRoute adminOnly />}>
                <Route index element={<Dashboard />} />
                <Route path="/categorias" element={<Categorias />} />
                <Route path="/productos" element={<Productos />} />
                <Route path="/productos/:id/variantes" element={<Variantes />} />
                <Route path="/inventario" element={<Inventario />} />
                <Route path="/reportes" element={<Reportes />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
