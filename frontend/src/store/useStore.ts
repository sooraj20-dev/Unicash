import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type {
  Bike, FuelEntry, Ride, Expense, MaintenanceRecord, MaintenanceReminder,
  VehicleDocument, AppNotification, Budget, HealthCheckItem, AppSettings,
} from '../types';
import { defaultSettings } from '../data/demoData';
import { apiClient } from '../services/api';

// UUID shim
function uid(): string {
  return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
}

interface AppState {
  // Data
  bikes: Bike[];
  fuelEntries: FuelEntry[];
  rides: Ride[];
  expenses: Expense[];
  maintenanceRecords: MaintenanceRecord[];
  reminders: MaintenanceReminder[];
  documents: VehicleDocument[];
  notifications: AppNotification[];
  budgets: Budget[];
  healthChecks: HealthCheckItem[];
  settings: AppSettings;
  activeBikeId: string;
  isDemoData: boolean;
  loadDatabaseData: () => Promise<void>;

  // Actions — Bike
  addBike: (bike: Omit<Bike, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateBike: (id: string, updates: Partial<Bike>) => Promise<void>;
  deleteBike: (id: string) => Promise<void>;
  setActiveBike: (id: string) => void;

  // Actions — Fuel
  addFuelEntry: (entry: Omit<FuelEntry, 'id' | 'createdAt'>) => Promise<void>;
  updateFuelEntry: (id: string, updates: Partial<FuelEntry>) => Promise<void>;
  deleteFuelEntry: (id: string) => Promise<void>;

  // Actions — Rides
  addRide: (ride: Omit<Ride, 'id' | 'createdAt'>) => void;
  updateRide: (id: string, updates: Partial<Ride>) => void;
  deleteRide: (id: string) => void;

  // Actions — Expenses
  addExpense: (expense: Omit<Expense, 'id' | 'createdAt'>) => Promise<void>;
  updateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  // Actions — Maintenance
  addMaintenanceRecord: (record: Omit<MaintenanceRecord, 'id' | 'createdAt'>) => Promise<void>;
  updateMaintenanceRecord: (id: string, updates: Partial<MaintenanceRecord>) => Promise<void>;
  deleteMaintenanceRecord: (id: string) => Promise<void>;

  // Actions — Reminders
  addReminder: (reminder: Omit<MaintenanceReminder, 'id' | 'createdAt'>) => void;
  updateReminder: (id: string, updates: Partial<MaintenanceReminder>) => void;
  deleteReminder: (id: string) => void;

  // Actions — Documents
  addDocument: (doc: Omit<VehicleDocument, 'id' | 'createdAt'>) => void;
  updateDocument: (id: string, updates: Partial<VehicleDocument>) => void;
  deleteDocument: (id: string) => void;

  // Actions — Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;
  addNotification: (notif: Omit<AppNotification, 'id' | 'createdAt'>) => void;

  // Actions — Budget
  addBudget: (budget: Omit<Budget, 'id' | 'createdAt'>) => void;
  updateBudget: (id: string, updates: Partial<Budget>) => void;
  deleteBudget: (id: string) => void;

  // Actions — Health
  updateHealthCheck: (id: string, updates: Partial<HealthCheckItem>) => void;
  addHealthCheck: (item: Omit<HealthCheckItem, 'id'>) => void;

  // Actions — Settings
  updateSettings: (updates: Partial<AppSettings>) => void;

  // Actions — Data management
  clearDemoData: () => void;
  resetAll: () => void;
}

const initialState = {
  bikes: [] as Bike[],
  fuelEntries: [] as FuelEntry[],
  rides: [] as Ride[],
  expenses: [] as Expense[],
  maintenanceRecords: [] as MaintenanceRecord[],
  reminders: [] as MaintenanceReminder[],
  documents: [] as VehicleDocument[],
  notifications: [] as AppNotification[],
  budgets: [] as Budget[],
  healthChecks: [] as HealthCheckItem[],
  settings: defaultSettings,
  activeBikeId: '',
  isDemoData: false,
};

export const useStore = create<AppState>()(
  persist(
    immer((set, get) => ({
      ...initialState,

      loadDatabaseData: async () => {
        const [bikes, fuelEntries, expenses, maintenanceRecords] = await Promise.all([
          apiClient.getBikes(), apiClient.getFuelEntries(), apiClient.getExpenses(), apiClient.getMaintenance(),
        ]);
        set((state) => {
          state.bikes = bikes;
          state.fuelEntries = fuelEntries;
          state.expenses = expenses;
          state.maintenanceRecords = maintenanceRecords;
          if (!bikes.some((bike) => bike.id === state.activeBikeId)) {
            state.activeBikeId = bikes[0]?.id ?? '';
          }
          state.isDemoData = false;
        });
      },

      // ── Bike ──────────────────────────────────────────
      addBike: async (bike) => { await apiClient.createBike(bike); await get().loadDatabaseData(); },
      updateBike: async (id, updates) => { await apiClient.updateBike(id, updates); await get().loadDatabaseData(); },
      deleteBike: async (id) => { await apiClient.deleteBike(id); await get().loadDatabaseData(); },
      setActiveBike: (id) => set((state) => { state.activeBikeId = id; }),

      // ── Fuel ─────────────────────────────────────────
      addFuelEntry: async (entry) => { await apiClient.createFuelEntry(entry); await get().loadDatabaseData(); },
      updateFuelEntry: async (id, updates) => { await apiClient.updateFuelEntry(id, updates); await get().loadDatabaseData(); },
      deleteFuelEntry: async (id) => { await apiClient.deleteFuelEntry(id); await get().loadDatabaseData(); },

      addRide: (ride) => set((state) => {
        state.rides.push({ ...ride, id: uid(), createdAt: new Date().toISOString() });
        state.rides.sort((a, b) => a.date < b.date ? -1 : 1);
        const bike = state.bikes.find((b) => b.id === ride.bikeId);
        if (bike && ride.endOdometer > bike.currentOdometer) {
          bike.currentOdometer = ride.endOdometer;
          bike.updatedAt = new Date().toISOString();
        }
      }),
      updateRide: (id, updates) => set((state) => {
        const idx = state.rides.findIndex((r) => r.id === id);
        if (idx !== -1) Object.assign(state.rides[idx], updates);
      }),
      deleteRide: (id) => set((state) => {
        state.rides = state.rides.filter((r) => r.id !== id);
      }),

      // ── Expenses ──────────────────────────────────────
      addExpense: async (expense) => { await apiClient.createExpense(expense); await get().loadDatabaseData(); },
      updateExpense: async (id, updates) => { await apiClient.updateExpense(id, updates); await get().loadDatabaseData(); },
      deleteExpense: async (id) => { await apiClient.deleteExpense(id); await get().loadDatabaseData(); },

      addMaintenanceRecord: async (record) => { await apiClient.createMaintenance(record); await get().loadDatabaseData(); },
      updateMaintenanceRecord: async (id, updates) => { await apiClient.updateMaintenance(id, updates); await get().loadDatabaseData(); },
      deleteMaintenanceRecord: async (id) => { await apiClient.deleteMaintenance(id); await get().loadDatabaseData(); },

      addReminder: (reminder) => set((state) => {
        state.reminders.push({ ...reminder, id: uid(), createdAt: new Date().toISOString() });
      }),
      updateReminder: (id, updates) => set((state) => {
        const idx = state.reminders.findIndex((r) => r.id === id);
        if (idx !== -1) Object.assign(state.reminders[idx], updates);
      }),
      deleteReminder: (id) => set((state) => {
        state.reminders = state.reminders.filter((r) => r.id !== id);
      }),

      // ── Documents ─────────────────────────────────────
      addDocument: (doc) => set((state) => {
        state.documents.push({ ...doc, id: uid(), createdAt: new Date().toISOString() });
      }),
      updateDocument: (id, updates) => set((state) => {
        const idx = state.documents.findIndex((d) => d.id === id);
        if (idx !== -1) Object.assign(state.documents[idx], updates);
      }),
      deleteDocument: (id) => set((state) => {
        state.documents = state.documents.filter((d) => d.id !== id);
      }),

      // ── Notifications ─────────────────────────────────
      markNotificationRead: (id) => set((state) => {
        const n = state.notifications.find((n) => n.id === id);
        if (n) n.isRead = true;
      }),
      markAllNotificationsRead: () => set((state) => {
        state.notifications.forEach((n) => { n.isRead = true; });
      }),
      dismissNotification: (id) => set((state) => {
        state.notifications = state.notifications.filter((n) => n.id !== id);
      }),
      addNotification: (notif) => set((state) => {
        state.notifications.unshift({ ...notif, id: uid(), createdAt: new Date().toISOString() });
      }),

      // ── Budget ────────────────────────────────────────
      addBudget: (budget) => set((state) => {
        state.budgets.push({ ...budget, id: uid(), createdAt: new Date().toISOString() });
      }),
      updateBudget: (id, updates) => set((state) => {
        const idx = state.budgets.findIndex((b) => b.id === id);
        if (idx !== -1) Object.assign(state.budgets[idx], updates);
      }),
      deleteBudget: (id) => set((state) => {
        state.budgets = state.budgets.filter((b) => b.id !== id);
      }),

      // ── Health ────────────────────────────────────────
      updateHealthCheck: (id, updates) => set((state) => {
        const idx = state.healthChecks.findIndex((h) => h.id === id);
        if (idx !== -1) Object.assign(state.healthChecks[idx], updates);
      }),
      addHealthCheck: (item) => set((state) => {
        state.healthChecks.push({ ...item, id: uid() });
      }),

      // ── Settings ─────────────────────────────────────
      updateSettings: (updates) => set((state) => {
        Object.assign(state.settings, updates);
      }),

      // ── Data management ───────────────────────────────
      clearDemoData: () => set((state) => {
        state.bikes = [];
        state.fuelEntries = [];
        state.rides = [];
        state.expenses = [];
        state.maintenanceRecords = [];
        state.reminders = [];
        state.documents = [];
        state.notifications = [];
        state.budgets = [];
        state.healthChecks = [];
        state.activeBikeId = '';
        state.isDemoData = false;
      }),
      resetAll: () => set((state) => {
        Object.assign(state, initialState);
      }),
    })),
    {
      name: 'mototrack-storage',
      version: 2,
    }
  )
);
