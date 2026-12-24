import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Fuel, Route, DollarSign, Wrench, FileText,
  BarChart3, Settings, ChevronLeft, ChevronRight, Bike, Bell, MoreHorizontal, X, Sparkles
} from 'lucide-react';
import { useStore } from '../../store/useStore';
import { clsx } from 'clsx';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Overview' },
  { to: '/fuel', icon: Fuel, label: 'Fuel & Mileage' },
  { to: '/maintenance', icon: Wrench, label: 'Maintenance' },
  { to: '/expenses', icon: DollarSign, label: 'Expenses' },
  { to: '/rides', icon: Route, label: 'Ride Log' },
  { to: '/documents', icon: FileText, label: 'Documents' },
  { to: '/reports', icon: BarChart3, label: 'Reports' },
  { to: '/ai-garage', icon: Sparkles, label: 'AI Garage' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => {
  const { notifications, bikes, activeBikeId } = useStore();
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeBike = bikes.find((b) => b.id === activeBikeId);
  const location = useLocation();

  return (
    <aside
      className={clsx(
        'hidden md:flex flex-col h-screen sticky top-0 bg-bg-secondary/75 border-r border-white/[0.06] transition-all duration-300 z-30',
        collapsed ? 'w-16' : 'w-56'
      )}
    >
      {/* Logo */}
      <div className={clsx('flex items-center gap-3 px-4 py-6 border-b border-white/[0.06]', collapsed && 'justify-center px-2')}>
        <img
          src="/icon-192.png"
          alt="Unicash Logo"
          className="flex-shrink-0 w-9 h-9 rounded-xl object-cover bg-white shadow-lg shadow-black/25 border border-white/15"
        />
        {!collapsed && (
          <div>
            <span className="font-bold text-text-primary text-base tracking-tight">Unicash</span>
            <div className="text-[10px] text-text-secondary">Personal Garage</div>
          </div>
        )}
      </div>

      {/* Bike name pill */}
      {!collapsed && activeBike && (
        <div className="mx-3 mt-4 rounded-2xl border border-border bg-bg-panel px-3.5 py-3">
          <div className="text-[9px] font-semibold uppercase tracking-[0.2em] text-text-secondary">Active bike</div>
          <div className="mt-1 truncate text-xs font-semibold text-text-primary">{activeBike.name}</div>
          <div className="mt-2 flex items-center gap-1.5 text-[10px] text-accent-primary"><span className="h-1.5 w-1.5 rounded-full bg-accent-primary" /> Garage ready</div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-5 px-2.5 space-y-1 scrollbar-hide">
        {navItems.map(({ to, icon: Icon, label }) => {
          const isActive = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              className={clsx(
                'sidebar-link group relative',
                isActive && 'active',
                collapsed && 'justify-center px-0'
              )}
              title={collapsed ? label : undefined}
            >
              <Icon size={18} className="flex-shrink-0" />
              {!collapsed && <span>{label}</span>}
              {collapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-bg-elevated border border-border rounded text-xs text-text-primary whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                  {label}
                </div>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Notifications & collapse */}
      <div className="border-t border-white/[0.06] p-2.5 space-y-1">
        <NavLink
          to="/notifications"
          className={clsx('sidebar-link relative', collapsed && 'justify-center px-0')}
          title={collapsed ? 'Notifications' : undefined}
        >
          <Bell size={18} className="flex-shrink-0" />
          {!collapsed && <span>Notifications</span>}
          {unreadCount > 0 && (
            <span className={clsx(
              'bg-danger text-white text-[10px] font-bold rounded-full flex items-center justify-center',
              collapsed ? 'absolute -top-1 -right-1 w-4 h-4' : 'ml-auto w-5 h-5'
            )}>
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </NavLink>

        <button
          onClick={onToggle}
          className="sidebar-link w-full"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={18} /> : (
            <>
              <ChevronLeft size={18} />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};

// ─────────────────────────────────────────────────────────
// Mobile Bottom Nav
// ─────────────────────────────────────────────────────────
const mobileNavItems = [
  { to: '/', icon: LayoutDashboard, label: 'Home' },
  { to: '/fuel', icon: Fuel, label: 'Fuel' },
  { to: '/maintenance', icon: Wrench, label: 'Maintenance' },
  { to: '/expenses', icon: DollarSign, label: 'Expenses' },
];

const moreNavItems = [
  { to: '/rides', icon: Route, label: 'Ride Log' },
  { to: '/maintenance', icon: Wrench, label: 'Maintenance' },
  { to: '/documents', icon: FileText, label: 'Documents' },
  { to: '/reports', icon: BarChart3, label: 'Reports' },
  { to: '/ai-garage', icon: Sparkles, label: 'AI Garage' },
  { to: '/bike-profile', icon: Bike, label: 'Bike Profile' },
  { to: '/notifications', icon: Bell, label: 'Notifications' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export const MobileNav: React.FC = () => {
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const isMoreActive = moreNavItems.some((item) => location.pathname.startsWith(item.to));

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden bg-black/60 backdrop-blur-sm"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="absolute bottom-16 left-3 right-3 bg-bg-panel border border-border rounded-2xl p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                More Pages
              </span>
              <button
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary"
                aria-label="Close menu"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {moreNavItems.map(({ to, icon: Icon, label }) => {
                const active = location.pathname.startsWith(to);
                return (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMoreOpen(false)}
                    className={clsx(
                      'flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border text-center transition-colors',
                      active
                        ? 'bg-accent-primary/10 border-accent-primary/50 text-accent-primary'
                        : 'bg-bg-elevated border-border text-text-secondary hover:text-text-primary'
                    )}
                  >
                    <Icon size={20} />
                    <span className="text-[11px] font-medium leading-tight">{label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav className="fixed bottom-2 left-3 right-3 z-40 rounded-2xl border border-white/10 bg-bg-secondary/95 pb-[env(safe-area-inset-bottom)] shadow-2xl shadow-black/40 backdrop-blur-xl md:hidden">
        <div className="flex items-center justify-around px-1 py-1.5">
          {mobileNavItems.map(({ to, icon: Icon, label }) => {
            const isActive = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
            return (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMoreOpen(false)}
                className={clsx(
                  'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5 min-h-[44px] rounded-xl transition-colors',
                  isActive ? 'text-accent-primary bg-accent-primary/10' : 'text-text-secondary hover:text-text-primary'
                )}
              >
                <Icon size={20} />
                <span className="text-[9px] font-medium sm:text-[10px]">{label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={clsx(
              'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5 min-h-[44px] rounded-xl transition-colors',
              moreOpen || isMoreActive ? 'text-accent-primary bg-accent-primary/10' : 'text-text-secondary hover:text-text-primary'
            )}
          >
            <MoreHorizontal size={20} />
            <span className="text-[9px] font-medium sm:text-[10px]">More</span>
          </button>
        </div>
      </nav>
    </>
  );
};
