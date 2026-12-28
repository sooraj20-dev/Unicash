import React, { useEffect, useState } from 'react';
import { useLocation, NavLink } from 'react-router-dom';
import { Bell, Bike, Settings, ChevronRight, Download, WifiOff, RefreshCw } from 'lucide-react';
import { useStore } from '../../store/useStore';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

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
  const { notifications, bikes, activeBikeId, isOnline, isSyncing, pendingSyncQueue, syncPendingChanges } = useStore();
  const hasInternet = typeof navigator === 'undefined' ? true : (navigator.onLine || isOnline);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeBike = bikes.find((b) => b.id === activeBikeId);
  const title = pageTitles[location.pathname] || 'Unicash';

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-bg-primary/85 backdrop-blur-xl">
      <div className="flex h-[68px] items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Mobile logo */}
        <div className="flex items-center gap-2 md:hidden">
          <img
            src="/icon-192.png"
            alt="Unicash Logo"
            className="h-8 w-8 rounded-xl object-cover bg-white shadow-lg shadow-black/25 border border-white/15"
          />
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
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="flex items-center gap-1.5 rounded-full border border-accent-primary/40 bg-accent-primary/15 px-3 py-1.5 text-xs font-medium text-accent-primary hover:bg-accent-primary/25 transition-colors"
              title="Install Unicash on your device"
            >
              <Download size={13} />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}

          {!hasInternet ? (
            <span className="flex items-center gap-1.5 rounded-full border border-warn/30 bg-warn/10 px-2.5 py-1.5 text-xs font-medium text-warn">
              <WifiOff size={13} />
              <span className="hidden sm:inline">Offline</span>
              {pendingSyncQueue.length > 0 && <span>({pendingSyncQueue.length})</span>}
            </span>
          ) : pendingSyncQueue.length > 0 ? (
            <button
              type="button"
              onClick={() => syncPendingChanges()}
              disabled={isSyncing}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                !isOnline
                  ? 'border-warn/30 bg-warn/10 text-warn hover:bg-warn/20'
                  : 'border-accent-primary/30 bg-accent-primary/10 text-accent-primary hover:bg-accent-primary/20'
              }`}
              title={!isOnline ? 'Server unreachable — tap to retry sync' : 'Sync pending offline changes'}
            >
              <RefreshCw size={13} className={isSyncing ? 'animate-spin' : ''} />
              <span>{!isOnline ? 'Retry' : 'Sync'} ({pendingSyncQueue.length})</span>
            </button>
          ) : null}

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
