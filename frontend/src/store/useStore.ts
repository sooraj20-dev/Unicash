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

const OFFLINE_ID_PREFIX = 'offline_';

export type PendingSyncEntity = 'bike' | 'fuel' | 'ride' | 'expense' | 'maintenance' | 'reminder' | 'document' | 'budget';
export type PendingSyncAction = 'create' | 'update' | 'delete';

export interface PendingSyncOperation {
  id: string;
  entity: PendingSyncEntity;
  action: PendingSyncAction;
  targetId: string;
  payload?: Record<string, unknown>;
  createdAt: string;
}

export function isNetworkOrOfflineError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (error instanceof TypeError) return true;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('network request failed') ||
      msg.includes('load failed') ||
      msg.includes('err_internet_disconnected') ||
      msg.includes('api 502') ||
      msg.includes('api 503') ||
      msg.includes('api 504')
    );
  }
  return false;
}

type SyncableStoreKey = 'bikes' | 'fuelEntries' | 'rides' | 'expenses' | 'maintenanceRecords' | 'reminders' | 'documents' | 'budgets';

const ENTITY_STORE_KEY: Record<PendingSyncEntity, SyncableStoreKey> = {
  bike: 'bikes',
  fuel: 'fuelEntries',
  ride: 'rides',
  expense: 'expenses',
  maintenance: 'maintenanceRecords',
  reminder: 'reminders',
  document: 'documents',
  budget: 'budgets',
};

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

  // Offline & Sync State
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  pendingSyncQueue: PendingSyncOperation[];
  setOnlineStatus: (online: boolean) => void;
  loadDatabaseData: () => Promise<void>;
  syncPendingChanges: () => Promise<{ synced: number; remaining: number; error: string | null }>;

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
  addRide: (ride: Omit<Ride, 'id' | 'createdAt'>) => Promise<void>;
  updateRide: (id: string, updates: Partial<Ride>) => Promise<void>;
  deleteRide: (id: string) => Promise<void>;

  // Actions — Expenses
  addExpense: (expense: Omit<Expense, 'id' | 'createdAt'>) => Promise<void>;
  updateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  // Actions — Maintenance
  addMaintenanceRecord: (record: Omit<MaintenanceRecord, 'id' | 'createdAt'>) => Promise<void>;
  updateMaintenanceRecord: (id: string, updates: Partial<MaintenanceRecord>) => Promise<void>;
  deleteMaintenanceRecord: (id: string) => Promise<void>;

  // Actions — Reminders
  addReminder: (reminder: Omit<MaintenanceReminder, 'id' | 'createdAt'>) => Promise<void>;
  updateReminder: (id: string, updates: Partial<MaintenanceReminder>) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;

  // Actions — Documents
  addDocument: (doc: Omit<VehicleDocument, 'id' | 'createdAt'>) => Promise<void>;
  updateDocument: (id: string, updates: Partial<VehicleDocument>) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;

  // Actions — Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;
  addNotification: (notif: Omit<AppNotification, 'id' | 'createdAt'>) => void;

  // Actions — Budget
  addBudget: (budget: Omit<Budget, 'id' | 'createdAt'>) => Promise<void>;
  updateBudget: (id: string, updates: Partial<Budget>) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;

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
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncing: false,
  lastSyncedAt: null as string | null,
  lastSyncError: null as string | null,
  pendingSyncQueue: [] as PendingSyncOperation[],
};

export const useStore = create<AppState>()(
  persist(
    immer((set, get) => {
      const enqueueOfflineCreate = (
        entity: PendingSyncEntity,
        payload: Record<string, unknown>,
      ) => {
        const now = new Date().toISOString();
        const tempId = `${OFFLINE_ID_PREFIX}${uid()}`;
        const storeKey = ENTITY_STORE_KEY[entity];
        set((state) => {
          const record = {
            ...payload,
            id: tempId,
            createdAt: now,
            ...(entity === 'bike' ? { updatedAt: now } : {}),
          };
          (state[storeKey] as Array<Record<string, unknown>>).push(record);
          if (entity === 'bike' && !state.activeBikeId) {
            state.activeBikeId = tempId;
          }
          state.pendingSyncQueue.push({
            id: uid(),
            entity,
            action: 'create',
            targetId: tempId,
            payload,
            createdAt: now,
          });
        });
      };

      const enqueueOfflineUpdate = (
        entity: PendingSyncEntity,
        targetId: string,
        updates: Record<string, unknown>,
      ) => {
        const storeKey = ENTITY_STORE_KEY[entity];
        set((state) => {
          const list = state[storeKey] as Array<Record<string, unknown>>;
          const idx = list.findIndex((item) => item.id === targetId);
          if (idx !== -1) {
            Object.assign(list[idx], updates);
          }
          const existingCreate = state.pendingSyncQueue.find(
            (op) => op.entity === entity && op.action === 'create' && op.targetId === targetId
          );
          if (existingCreate) {
            existingCreate.payload = { ...(existingCreate.payload || {}), ...updates };
            return;
          }
          const existingUpdate = state.pendingSyncQueue.find(
            (op) => op.entity === entity && op.action === 'update' && op.targetId === targetId
          );
          if (existingUpdate) {
            existingUpdate.payload = { ...(existingUpdate.payload || {}), ...updates };
            return;
          }
          state.pendingSyncQueue.push({
            id: uid(),
            entity,
            action: 'update',
            targetId,
            payload: updates,
            createdAt: new Date().toISOString(),
          });
        });
      };

      const enqueueOfflineDelete = (entity: PendingSyncEntity, targetId: string) => {
        const storeKey = ENTITY_STORE_KEY[entity];
        set((state) => {
          const list = state[storeKey] as Array<Record<string, unknown>>;
          state[storeKey] = list.filter((item) => item.id !== targetId) as never;
          if (entity === 'bike' && state.activeBikeId === targetId) {
            state.activeBikeId = state.bikes[0]?.id ?? '';
          }
          if (targetId.startsWith(OFFLINE_ID_PREFIX)) {
            state.pendingSyncQueue = state.pendingSyncQueue.filter(
              (op) => op.targetId !== targetId && op.payload?.bikeId !== targetId
            );
            return;
          }
          state.pendingSyncQueue = state.pendingSyncQueue.filter(
            (op) => !(op.entity === entity && op.action === 'update' && op.targetId === targetId)
          );
          state.pendingSyncQueue.push({
            id: uid(),
            entity,
            action: 'delete',
            targetId,
            createdAt: new Date().toISOString(),
          });
        });
      };

      const executeWithOfflineFallback = async (
        onlineCall: () => Promise<void>,
        offlineFallback: () => void,
        targetId?: string,
      ) => {
        const canTryOnline =
          (typeof navigator === 'undefined' || navigator.onLine) &&
          !(targetId && targetId.startsWith(OFFLINE_ID_PREFIX));

        if (!canTryOnline) {
          offlineFallback();
          return;
        }
        try {
          await onlineCall();
          await get().loadDatabaseData();
        } catch (error) {
          if (isNetworkOrOfflineError(error)) {
            set((state) => {
              state.isOnline = false;
              state.lastSyncError = error instanceof Error ? error.message : 'Network error';
            });
            offlineFallback();
            return;
          }
          throw error;
        }
      };

      return {
        ...initialState,

        setOnlineStatus: (online) => set((state) => {
          state.isOnline = online;
          if (online) state.lastSyncError = null;
        }),

        loadDatabaseData: async () => {
          const [bikes, fuelEntries, rides, expenses, maintenanceRecords, reminders, documents, budgets] = await Promise.all([
            apiClient.getBikes(),
            apiClient.getFuelEntries(),
            apiClient.getRides(),
            apiClient.getExpenses(),
            apiClient.getMaintenance(),
            apiClient.getReminders(),
            apiClient.getDocuments(),
            apiClient.getBudgets(),
          ]);
          set((state) => {
            state.bikes = bikes;
            state.fuelEntries = fuelEntries;
            state.rides = rides;
            state.expenses = expenses;
            state.maintenanceRecords = maintenanceRecords;
            state.reminders = reminders;
            state.documents = documents;
            state.budgets = budgets;
            if (!bikes.some((bike) => bike.id === state.activeBikeId)) {
              state.activeBikeId = bikes[0]?.id ?? '';
            }
            state.isDemoData = false;
            state.isOnline = true;
            state.lastSyncError = null;
          });
        },

        syncPendingChanges: async () => {
          const initialQueue = get().pendingSyncQueue;
          if (get().isSyncing || initialQueue.length === 0) {
            return { synced: 0, remaining: initialQueue.length, error: null };
          }
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            set((state) => { state.isOnline = false; });
            return { synced: 0, remaining: initialQueue.length, error: 'Device is offline' };
          }

          set((state) => {
            state.isSyncing = true;
            state.lastSyncError = null;
          });
          let synced = 0;
          let syncError: string | null = null;
          const idMap: Record<string, string> = {};

          try {
            const queueSnapshot = [...get().pendingSyncQueue];
            for (const op of queueSnapshot) {
              const resolvedTargetId = idMap[op.targetId] ?? op.targetId;
              const rawPayload = op.payload ? { ...op.payload } : undefined;
              if (rawPayload && typeof rawPayload.bikeId === 'string' && idMap[rawPayload.bikeId]) {
                rawPayload.bikeId = idMap[rawPayload.bikeId];
              }

              try {
                let createdId: string | undefined;
                if (op.action === 'create' && rawPayload) {
                  if (op.entity === 'bike') {
                    createdId = (await apiClient.createBike(rawPayload as Omit<Bike, 'id' | 'createdAt' | 'updatedAt'>)).id;
                  } else if (op.entity === 'fuel') {
                    createdId = (await apiClient.createFuelEntry(rawPayload as Omit<FuelEntry, 'id' | 'createdAt'>)).id;
                  } else if (op.entity === 'ride') {
                    createdId = (await apiClient.createRide(rawPayload as Omit<Ride, 'id' | 'createdAt'>)).id;
                  } else if (op.entity === 'expense') {
                    createdId = (await apiClient.createExpense(rawPayload as Omit<Expense, 'id' | 'createdAt'>)).id;
                  } else if (op.entity === 'maintenance') {
                    createdId = (await apiClient.createMaintenance(rawPayload as Omit<MaintenanceRecord, 'id' | 'createdAt'>)).id;
                  } else if (op.entity === 'reminder') {
                    createdId = (await apiClient.createReminder(rawPayload as Omit<MaintenanceReminder, 'id' | 'createdAt'>)).id;
                  } else if (op.entity === 'document') {
                    createdId = (await apiClient.createDocument(rawPayload as Omit<VehicleDocument, 'id' | 'createdAt'>)).id;
                  } else if (op.entity === 'budget') {
                    createdId = (await apiClient.createBudget(rawPayload as Omit<Budget, 'id' | 'createdAt'>)).id;
                  }
                  if (createdId && op.targetId.startsWith(OFFLINE_ID_PREFIX)) {
                    idMap[op.targetId] = createdId;
                  }
                } else if (op.action === 'update' && rawPayload) {
                  if (op.entity === 'bike') await apiClient.updateBike(resolvedTargetId, rawPayload as Partial<Bike>);
                  else if (op.entity === 'fuel') await apiClient.updateFuelEntry(resolvedTargetId, rawPayload as Partial<FuelEntry>);
                  else if (op.entity === 'ride') await apiClient.updateRide(resolvedTargetId, rawPayload as Partial<Ride>);
                  else if (op.entity === 'expense') await apiClient.updateExpense(resolvedTargetId, rawPayload as Partial<Expense>);
                  else if (op.entity === 'maintenance') await apiClient.updateMaintenance(resolvedTargetId, rawPayload as Partial<MaintenanceRecord>);
                  else if (op.entity === 'reminder') await apiClient.updateReminder(resolvedTargetId, rawPayload as Partial<MaintenanceReminder>);
                  else if (op.entity === 'document') await apiClient.updateDocument(resolvedTargetId, rawPayload as Partial<VehicleDocument>);
                  else if (op.entity === 'budget') await apiClient.updateBudget(resolvedTargetId, rawPayload as Partial<Budget>);
                } else if (op.action === 'delete') {
                  if (op.entity === 'bike') await apiClient.deleteBike(resolvedTargetId);
                  else if (op.entity === 'fuel') await apiClient.deleteFuelEntry(resolvedTargetId);
                  else if (op.entity === 'ride') await apiClient.deleteRide(resolvedTargetId);
                  else if (op.entity === 'expense') await apiClient.deleteExpense(resolvedTargetId);
                  else if (op.entity === 'maintenance') await apiClient.deleteMaintenance(resolvedTargetId);
                  else if (op.entity === 'reminder') await apiClient.deleteReminder(resolvedTargetId);
                  else if (op.entity === 'document') await apiClient.deleteDocument(resolvedTargetId);
                  else if (op.entity === 'budget') await apiClient.deleteBudget(resolvedTargetId);
                }

                synced++;
                set((state) => {
                  state.pendingSyncQueue = state.pendingSyncQueue.filter((item) => item.id !== op.id);
                  if (createdId && op.targetId.startsWith(OFFLINE_ID_PREFIX)) {
                    if (state.activeBikeId === op.targetId) {
                      state.activeBikeId = createdId;
                    }
                    // Persist remapped IDs into remaining queued ops so partial syncs don't orphan offline references
                    state.pendingSyncQueue.forEach((queued) => {
                      if (queued.targetId === op.targetId) {
                        queued.targetId = createdId;
                      }
                      if (queued.payload && queued.payload.bikeId === op.targetId) {
                        queued.payload.bikeId = createdId;
                      }
                    });
                  }
                });
              } catch (error) {
                if (isNetworkOrOfflineError(error)) {
                  syncError = error instanceof Error ? error.message : 'Unable to reach server';
                  set((state) => {
                    state.isOnline = false;
                    state.lastSyncError = syncError;
                  });
                  break;
                }
                // Drop non-retryable stale operations (e.g. 404 already deleted on server)
                console.error('Dropping non-retryable sync operation:', op, error);
                set((state) => {
                  state.pendingSyncQueue = state.pendingSyncQueue.filter((item) => item.id !== op.id);
                });
              }
            }

            if (synced > 0) {
              set((state) => {
                state.lastSyncedAt = new Date().toISOString();
                if (!syncError) {
                  state.isOnline = true;
                  state.lastSyncError = null;
                }
              });
              try {
                await get().loadDatabaseData();
              } catch (error) {
                if (isNetworkOrOfflineError(error)) {
                  syncError = error instanceof Error ? error.message : 'Unable to refresh data from server';
                  set((state) => {
                    state.isOnline = false;
                    state.lastSyncError = syncError;
                  });
                } else {
                  console.error('Could not refresh data after sync:', error);
                }
              }
            }
          } finally {
            set((state) => { state.isSyncing = false; });
          }

          return { synced, remaining: get().pendingSyncQueue.length, error: syncError };
        },

        // ── Bike ──────────────────────────────────────────
        addBike: async (bike) => executeWithOfflineFallback(
          async () => { await apiClient.createBike(bike); },
          () => enqueueOfflineCreate('bike', bike as unknown as Record<string, unknown>),
        ),
        updateBike: async (id, updates) => executeWithOfflineFallback(
          async () => { await apiClient.updateBike(id, updates); },
          () => enqueueOfflineUpdate('bike', id, updates as unknown as Record<string, unknown>),
          id,
        ),
        deleteBike: async (id) => executeWithOfflineFallback(
          async () => { await apiClient.deleteBike(id); },
          () => enqueueOfflineDelete('bike', id),
          id,
        ),
        setActiveBike: (id) => set((state) => { state.activeBikeId = id; }),

        // ── Fuel ─────────────────────────────────────────
        addFuelEntry: async (entry) => executeWithOfflineFallback(
          async () => { await apiClient.createFuelEntry(entry); },
          () => enqueueOfflineCreate('fuel', entry as unknown as Record<string, unknown>),
        ),
        updateFuelEntry: async (id, updates) => executeWithOfflineFallback(
          async () => { await apiClient.updateFuelEntry(id, updates); },
          () => enqueueOfflineUpdate('fuel', id, updates as unknown as Record<string, unknown>),
          id,
        ),
        deleteFuelEntry: async (id) => executeWithOfflineFallback(
          async () => { await apiClient.deleteFuelEntry(id); },
          () => enqueueOfflineDelete('fuel', id),
          id,
        ),

        addRide: async (ride) => executeWithOfflineFallback(
          async () => { await apiClient.createRide(ride); },
          () => {
            enqueueOfflineCreate('ride', ride as unknown as Record<string, unknown>);
            set((state) => {
              state.rides.sort((a, b) => a.date < b.date ? -1 : 1);
              const bike = state.bikes.find((b) => b.id === ride.bikeId);
              if (bike && ride.endOdometer > bike.currentOdometer) {
                bike.currentOdometer = ride.endOdometer;
                bike.updatedAt = new Date().toISOString();
              }
            });
          },
        ),
        updateRide: async (id, updates) => executeWithOfflineFallback(
          async () => { await apiClient.updateRide(id, updates); },
          () => enqueueOfflineUpdate('ride', id, updates as unknown as Record<string, unknown>), id,
        ),
        deleteRide: async (id) => executeWithOfflineFallback(
          async () => { await apiClient.deleteRide(id); },
          () => enqueueOfflineDelete('ride', id), id,
        ),

        // ── Expenses ──────────────────────────────────────
        addExpense: async (expense) => executeWithOfflineFallback(
          async () => { await apiClient.createExpense(expense); },
          () => enqueueOfflineCreate('expense', expense as unknown as Record<string, unknown>),
        ),
        updateExpense: async (id, updates) => executeWithOfflineFallback(
          async () => { await apiClient.updateExpense(id, updates); },
          () => enqueueOfflineUpdate('expense', id, updates as unknown as Record<string, unknown>),
          id,
        ),
        deleteExpense: async (id) => executeWithOfflineFallback(
          async () => { await apiClient.deleteExpense(id); },
          () => enqueueOfflineDelete('expense', id),
          id,
        ),

        // ── Maintenance ───────────────────────────────────
        addMaintenanceRecord: async (record) => executeWithOfflineFallback(
          async () => { await apiClient.createMaintenance(record); },
          () => enqueueOfflineCreate('maintenance', record as unknown as Record<string, unknown>),
        ),
        updateMaintenanceRecord: async (id, updates) => executeWithOfflineFallback(
          async () => { await apiClient.updateMaintenance(id, updates); },
          () => enqueueOfflineUpdate('maintenance', id, updates as unknown as Record<string, unknown>),
          id,
        ),
        deleteMaintenanceRecord: async (id) => executeWithOfflineFallback(
          async () => { await apiClient.deleteMaintenance(id); },
          () => enqueueOfflineDelete('maintenance', id),
          id,
        ),

        addReminder: async (reminder) => executeWithOfflineFallback(
          async () => { await apiClient.createReminder(reminder); },
          () => enqueueOfflineCreate('reminder', reminder as unknown as Record<string, unknown>),
        ),
        updateReminder: async (id, updates) => executeWithOfflineFallback(
          async () => { await apiClient.updateReminder(id, updates); },
          () => enqueueOfflineUpdate('reminder', id, updates as unknown as Record<string, unknown>), id,
        ),
        deleteReminder: async (id) => executeWithOfflineFallback(
          async () => { await apiClient.deleteReminder(id); },
          () => enqueueOfflineDelete('reminder', id), id,
        ),

        // ── Documents ─────────────────────────────────────
        addDocument: async (doc) => executeWithOfflineFallback(
          async () => { await apiClient.createDocument(doc); },
          () => enqueueOfflineCreate('document', doc as unknown as Record<string, unknown>),
        ),
        updateDocument: async (id, updates) => executeWithOfflineFallback(
          async () => { await apiClient.updateDocument(id, updates); },
          () => enqueueOfflineUpdate('document', id, updates as unknown as Record<string, unknown>),
          id,
        ),
        deleteDocument: async (id) => executeWithOfflineFallback(
          async () => { await apiClient.deleteDocument(id); },
          () => enqueueOfflineDelete('document', id),
          id,
        ),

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
        addBudget: async (budget) => executeWithOfflineFallback(
          async () => { await apiClient.createBudget(budget); },
          () => enqueueOfflineCreate('budget', budget as unknown as Record<string, unknown>),
        ),
        updateBudget: async (id, updates) => executeWithOfflineFallback(
          async () => { await apiClient.updateBudget(id, updates); },
          () => enqueueOfflineUpdate('budget', id, updates as unknown as Record<string, unknown>), id,
        ),
        deleteBudget: async (id) => executeWithOfflineFallback(
          async () => { await apiClient.deleteBudget(id); },
          () => enqueueOfflineDelete('budget', id), id,
        ),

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
          state.pendingSyncQueue = [];
        }),
        resetAll: () => set((state) => {
          Object.assign(state, initialState);
        }),
      };
    }),
    {
      name: 'mototrack-storage',
      version: 3,
      partialize: (state) => ({
        bikes: state.bikes,
        fuelEntries: state.fuelEntries,
        rides: state.rides,
        expenses: state.expenses,
        maintenanceRecords: state.maintenanceRecords,
        reminders: state.reminders,
        documents: state.documents,
        notifications: state.notifications,
        budgets: state.budgets,
        healthChecks: state.healthChecks,
        settings: state.settings,
        activeBikeId: state.activeBikeId,
        isDemoData: state.isDemoData,
        lastSyncedAt: state.lastSyncedAt,
        pendingSyncQueue: state.pendingSyncQueue,
      }),
    }
  )
);
