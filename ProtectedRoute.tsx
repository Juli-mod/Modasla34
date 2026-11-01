import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

/** Exige sesión iniciada. Con adminOnly, además exige rol admin (el vendedor va al POS). */
export default function ProtectedRoute({ adminOnly = false }: { adminOnly?: boolean }) {
  const { session, profile, loading, isAdmin, signOut } = useAuth();

  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/login" replace />;

  // Usuario autenticado pero sin perfil → no tiene acceso al sistema
  if (!profile) {
    return (
      <div className="mx-auto mt-20 max-w-md rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
        <p className="mb-3 font-semibold">Tu usuario no tiene un perfil asignado.</p>
        <p className="mb-4">Pide al administrador que revise la tabla <code>profiles</code> en Supabase.</p>
        <button className="btn-secondary" onClick={signOut}>
          Cerrar sesión
        </button>
      </div>
    );
  }

  if (adminOnly && !isAdmin) return <Navigate to="/pos" replace />;
  return <Outlet />;
}
