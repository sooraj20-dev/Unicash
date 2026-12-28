import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
import { WifiOff, RefreshCw } from 'lucide-react';
import { Sidebar, MobileNav } from './Sidebar';
import { Header } from './Header';
import { isNetworkOrOfflineError, useStore } from '../../store/useStore';

export const AppLayout: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { isOnline, isSyncing, lastSyncError, pendingSyncQueue, syncPendingChanges } = useStore();
  const browserOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  const hasInternet = browserOnline || isOnline;

  useEffect(() => {
    const syncAndLoad = async (showSyncToast = false) => {
      const store = useStore.getState();
      if (store.isSyncing) return;
      try {
        if (store.pendingSyncQueue.length > 0) {
          const { synced, remaining } = await store.syncPendingChanges();
          if (showSyncToast && synced > 0) {
            toast.success(`Synced ${synced} offline change${synced === 1 ? '' : 's'} to database`);
          }
          if (synced > 0 || remaining > 0) return;
        }
        await store.loadDatabaseData();
      } catch (error: unknown) {
        if (isNetworkOrOfflineError(error)) {
          useStore.getState().setOnlineStatus(false);
          return;
        }
        console.error('Could not load records from the database', error);
        toast.error('Could not connect to the database. Check that the backend is running.');
      }
    };

    if (navigator.onLine) {
      syncAndLoad(false);
    } else {
      useStore.getState().setOnlineStatus(false);
    }

    const handleOnline = () => {
      useStore.getState().setOnlineStatus(true);
      toast.success('Internet restored — syncing data...');
      syncAndLoad(true);
    };

    const handleOffline = () => {
      useStore.getState().setOnlineStatus(false);
      toast('You are offline. Entries will be saved locally and synced automatically.', {
        icon: '📶',
      });
    };

    const handleResume = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        const store = useStore.getState();
        if (store.pendingSyncQueue.length > 0 || !store.isOnline) {
          syncAndLoad(false);
        }
      }
    };

    const retryInterval = window.setInterval(() => {
      if (!navigator.onLine) return;
      const store = useStore.getState();
      if (!store.isSyncing && (store.pendingSyncQueue.length > 0 || !store.isOnline)) {
        syncAndLoad(false);
      }
    }, 15000);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    return () => {
      window.clearInterval(retryInterval);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, []);

  const handleManualSync = async () => {
    const { synced, remaining, error } = await syncPendingChanges();
    if (synced > 0 && remaining === 0) {
      toast.success(`Synced ${synced} change${synced === 1 ? '' : 's'} to database`);
    } else if (synced > 0 && remaining > 0) {
      toast(`Synced ${synced}, ${remaining} still pending. Server may be waking up.`);
    } else if (remaining > 0 && !navigator.onLine) {
      toast.error('Still offline. Changes will sync when internet returns.');
    } else if (remaining > 0) {
      toast.error(error ? `Sync failed: ${error}` : 'Could not reach server. Retrying automatically.');
    }
  };

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-bg-primary">
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((v) => !v)} />

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header />

        {(!isOnline || pendingSyncQueue.length > 0) && (
          <div className={`px-4 py-2 text-xs flex items-center justify-between gap-3 border-b ${
            !isOnline
              ? 'bg-warn/10 border-warn/25 text-warn'
              : 'bg-accent-primary/10 border-accent-primary/25 text-accent-primary'
          }`}>
            <div className="flex items-center gap-2 min-w-0">
              {!hasInternet ? <WifiOff size={14} className="flex-shrink-0" /> : <RefreshCw size={14} className={isSyncing ? 'animate-spin flex-shrink-0' : 'flex-shrink-0'} />}
              <span className="truncate">
                {!hasInternet
                  ? `Offline mode — ${pendingSyncQueue.length > 0 ? `${pendingSyncQueue.length} pending change(s) saved locally` : 'new entries will save locally and sync when online'}`
                  : isSyncing
                  ? `Syncing ${pendingSyncQueue.length} pending change(s) to database...`
                  : !isOnline
                  ? pendingSyncQueue.length > 0
                    ? `Server unreachable — ${pendingSyncQueue.length} pending change(s) saved locally${lastSyncError ? ` (${lastSyncError})` : ''}`
                    : 'Server unreachable — retrying connection automatically...'
                  : `${pendingSyncQueue.length} offline change(s) ready to sync`}
              </span>
            </div>
            {hasInternet && pendingSyncQueue.length > 0 && !isSyncing && (
              <button
                type="button"
                onClick={handleManualSync}
                className="px-2.5 py-1 rounded-md bg-accent-primary text-bg-primary font-semibold hover:opacity-90 flex-shrink-0"
              >
                {!isOnline ? 'Retry Sync' : 'Sync Now'}
              </button>
            )}
          </div>
        )}

        <main className="flex-1 overflow-y-auto pb-24 md:pb-8">
          <div className="mx-auto w-full max-w-[1480px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>

      <MobileNav />

      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#1D2023',
            color: '#F3F4F6',
            border: '1px solid #323743',
            borderRadius: '10px',
            fontSize: '14px',
          },
          success: { iconTheme: { primary: '#D59A55', secondary: '#090A0C' } },
          error: { iconTheme: { primary: '#E27469', secondary: '#090A0C' } },
        }}
      />
    </div>
  );
};
