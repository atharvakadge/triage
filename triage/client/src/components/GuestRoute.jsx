import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loading } from './States';

/** Login/register pages: logged-in users are sent to the dashboard instead. */
export default function GuestRoute() {
  const { user, loading } = useAuth();

  if (loading) return <Loading label="Restoring your session" fullPage />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
