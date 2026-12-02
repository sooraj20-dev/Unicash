import React from 'react';
import { useLocation, NavLink } from 'react-router-dom';
import { Bell, Bike, Settings, ChevronRight } from 'lucide-react';
import { useStore } from '../../store/useStore';

const pageTitles: Record<string, string> = {
  '/': 'Dashboard',
  '/fuel': 'Fuel & Mileage',
  '/rides': 'Ride Log',
  '/expenses': 'Expenses',
  '/maintenance': 'Maintenance',
  '/documents': 'Documents',
  '/reports': 'Reports & Analytics',
  '/settings': 'Settings',
  '/notifications': 'Notifications',
  '/bike-profile': 'Bike Profile',
};

export const Header: React.FC = () => {
  const location = useLocation();
  const { notifications, bikes, activeBikeId } = useStore();
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeBike = bikes.find((b) => b.id === activeBikeId);
  const title = pageTitles[location.pathname] || 'Unicash';

  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-bg-primary/85 backdrop-blur-xl">
      <div className="flex h-[68px] items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Mobile logo */}
        <div className="flex items-center gap-2 md:hidden">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-primary shadow-lg shadow-accent-primary/15">
            <Bike size={14} className="text-bg-primary" />
          </div>
          <span className="font-bold text-text-primary">Unicash</span>
        </div>

        {/* Page title — desktop */}
        <div className="hidden md:flex items-center gap-2.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-text-secondary">Unicash garage</p>
            <h1 className="text-base font-semibold tracking-tight text-text-primary">{title}</h1>
          </div>
          {activeBike && (
            <>
              <ChevronRight size={14} className="text-text-secondary/50" />
              <span className="rounded-full border border-border bg-bg-panel px-3 py-1 text-xs text-text-secondary">{activeBike.name}</span>
            </>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          {/* Bike selector — just name on desktop */}
          {activeBike && (
            <NavLink
              to="/bike-profile"
              className="hidden md:flex items-center gap-2 rounded-full border border-border bg-bg-panel px-3.5 py-2 transition-colors hover:border-accent-primary/50"
            >
              <Bike size={14} className="text-accent-primary" />
              <span className="text-xs font-medium text-text-primary truncate max-w-32">
                {activeBike.registrationNumber}
              </span>
            </NavLink>
          )}

          <NavLink
            to="/notifications"
            aria-label="Notifications"
            className="relative rounded-full border border-border bg-bg-panel p-2.5 transition-colors hover:border-accent-primary/50 hover:text-accent-primary"
          >
            <Bell size={18} className="text-text-secondary" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-danger text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </NavLink>

          <NavLink
            to="/settings"
            aria-label="Settings"
            className="rounded-full border border-border bg-bg-panel p-2.5 transition-colors hover:border-accent-primary/50 hover:text-accent-primary"
          >
            <Settings size={18} className="text-text-secondary" />
          </NavLink>
        </div>
      </div>
    </header>
  );
};
