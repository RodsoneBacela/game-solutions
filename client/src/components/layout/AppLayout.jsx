import { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Play, BookOpen, Monitor, BarChart3, Settings, MonitorPlay, UserCog, LogOut, Menu, X, Zap, Circle, Trophy } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/authStore';
import { Clock } from '@/components/ui';
import api from '@/lib/api';
import toast from 'react-hot-toast';

const NAV_ITEMS = [
  { to: '/dashboard',   label: 'Dashboard',   icon: LayoutDashboard, badgeKey: 'active_sessions' },
  { to: '/sessions',    label: 'Sessions',    icon: Play,            badgeKey: 'active_sessions' },
  { to: '/tournaments', label: 'Tournaments', icon: Trophy },
  { to: '/equipment',   label: 'Equipment',   icon: Monitor },
  { to: '/ledger',      label: 'Ledger',      icon: BookOpen },
  { to: '/reports',     label: 'Reports',     icon: BarChart3 },
  { to: '/settings',    label: 'Settings',    icon: Settings },
];

const ADMIN_NAV = [
  { to: '/stations', label: 'Stations', icon: MonitorPlay },
  { to: '/users',    label: 'Users',    icon: UserCog },
];

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const { data: kpis } = useQuery({
    queryKey: ['dashboard-kpis'],
    queryFn: () => api.get('/dashboard').then((r) => r.data.kpis),
    refetchInterval: 30_000,
  });

  const handleLogout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    logout();
    navigate('/login');
    toast.success('Logged out');
  };

  const navItems = user?.role === 'admin' ? [...NAV_ITEMS, ...ADMIN_NAV] : NAV_ITEMS;
  const allNav   = [...NAV_ITEMS, ...ADMIN_NAV];
  const pageTitle = allNav.find((n) => location.pathname.startsWith(n.to))?.label || 'Game Solutions';

  return (
    <div className="flex h-screen overflow-hidden bg-surface">
      {sidebarOpen && <div className="fixed inset-0 bg-black/60 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      <aside className={`fixed lg:relative z-40 h-screen w-56 bg-surface-panel border-r border-border flex flex-col transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex items-center gap-3 px-4 py-5 border-b border-border flex-shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand to-accent-orange flex items-center justify-center shadow-lg shadow-brand/30 flex-shrink-0">
            <Zap className="w-5 h-5 text-black" />
          </div>
          <div>
            <div className="font-display font-bold text-base tracking-widest text-brand leading-none">GAME</div>
            <div className="font-display font-bold text-base tracking-widest text-brand leading-none">SOLUTIONS</div>
          </div>
        </div>

        <nav className="flex-1 py-3 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon, badgeKey, badgeRed }) => {
            const count = badgeKey ? (kpis?.[badgeKey] || 0) : 0;
            return (
              <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}>
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="flex-1">{label}</span>
                {count > 0 && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full font-mono ${badgeRed ? 'bg-accent-red/20 text-accent-red' : 'bg-accent-teal/20 text-accent-teal'}`}>
                    {count}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-border p-4 space-y-3 flex-shrink-0">
          <Clock />
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${user?.role === 'admin' ? 'bg-brand/20 text-brand' : 'bg-accent-teal/20 text-accent-teal'}`}>
              {(user?.username || '?').charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold truncate">{user?.username}</div>
              <div className={`text-[10px] uppercase tracking-widest ${user?.role === 'admin' ? 'text-brand' : 'text-slate-500'}`}>{user?.role}</div>
            </div>
            <button onClick={handleLogout} className="text-slate-600 hover:text-accent-red transition-colors" title="Logout">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 bg-surface-panel border-b border-border flex items-center gap-4 px-5 flex-shrink-0">
          <button className="lg:hidden text-slate-400 hover:text-white" onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <h1 className="font-display text-xl font-semibold tracking-wide flex-1">{pageTitle}</h1>
          <Circle className="w-2 h-2 fill-accent-green text-accent-green animate-pulse" title="Live" />
        </header>
        <main className="flex-1 overflow-y-auto p-5"><Outlet /></main>
      </div>
    </div>
  );
}
