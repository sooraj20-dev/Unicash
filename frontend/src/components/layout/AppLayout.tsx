import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Sidebar, MobileNav } from './Sidebar';
import { Header } from './Header';
import { Toaster } from 'react-hot-toast';
import { useStore } from '../../store/useStore';

export const AppLayout: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    useStore.getState().loadDatabaseData().catch((error: unknown) => {
      console.error('Could not load records from the database', error);
      toast.error('Could not connect to the database. Check that the backend is running.');
    });
  }, []);

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-bg-primary">
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((v) => !v)} />

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header />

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
