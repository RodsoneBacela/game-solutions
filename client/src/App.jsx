import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import AppLayout from '@/components/layout/AppLayout';
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/DashboardPage';
import SessionsPage from '@/pages/SessionsPage';
import LedgerPage from '@/pages/LedgerPage';
import EquipmentPage from '@/pages/EquipmentPage';
import ReportsPage from '@/pages/ReportsPage';
import StationsPage from '@/pages/StationsPage';
import UsersPage from '@/pages/UsersPage';
import SettingsPage from '@/pages/SettingsPage';
import TournamentsPage from '@/pages/TournamentsPage';
import TournamentDetailPage from '@/pages/TournamentDetailPage';

function RequireAuth({ children }) {
  const token = useAuthStore((s) => s.token);
  return token ? children : <Navigate to="/login" replace />;
}
function RequireAdmin({ children }) {
  const user = useAuthStore((s) => s.user);
  return user?.role === 'admin' ? children : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RequireAuth><AppLayout /></RequireAuth>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard"              element={<DashboardPage />} />
        <Route path="sessions"               element={<SessionsPage />} />
        <Route path="ledger"                 element={<LedgerPage />} />
        <Route path="equipment"              element={<EquipmentPage />} />
        <Route path="reports"                element={<ReportsPage />} />
        <Route path="tournaments"            element={<TournamentsPage />} />
        <Route path="tournaments/:id"        element={<TournamentDetailPage />} />
        <Route path="settings"               element={<SettingsPage />} />
        <Route path="stations" element={<RequireAdmin><StationsPage /></RequireAdmin>} />
        <Route path="users"    element={<RequireAdmin><UsersPage /></RequireAdmin>} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
