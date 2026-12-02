// REST API Client for the Unicash FastAPI Backend
// Uses VITE_API_BASE_URL (default: http://localhost:8080/api)
// Persistent vehicle records are loaded from and written to the FastAPI/MongoDB backend.

import type {
  Bike, FuelEntry, Ride, Expense, MaintenanceRecord, MaintenanceReminder,
  VehicleDocument, AppNotification, Budget, HealthCheckItem,
} from '../types';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
const API_BASE_URL = configuredApiBaseUrl || (import.meta.env.DEV ? 'http://localhost:8080/api' : '');

class ApiClient {
  private getToken(): string | null {
    return localStorage.getItem('mototrack-auth-token');
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    if (!API_BASE_URL) {
      throw new Error('VITE_API_BASE_URL is not configured. Set it to your deployed backend URL ending in /api.');
    }
    const token = this.getToken();
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => 'Unknown error');
      throw new Error(`API ${res.status}: ${errorText}`);
    }

    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  }

  // Bikes
  getBikes = () => this.request<Bike[]>('/bikes');
  getBike = (id: string) => this.request<Bike>(`/bikes/${id}`);
  createBike = (data: Omit<Bike, 'id' | 'createdAt' | 'updatedAt'>) =>
    this.request<Bike>('/bikes', { method: 'POST', body: JSON.stringify(data) });
  updateBike = (id: string, data: Partial<Bike>) =>
    this.request<Bike>(`/bikes/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  deleteBike = (id: string) =>
    this.request<void>(`/bikes/${id}`, { method: 'DELETE' });

  // Fuel
  getFuelEntries = (bikeId?: string) =>
    this.request<FuelEntry[]>(bikeId ? `/fuel?bikeId=${bikeId}` : '/fuel');
  createFuelEntry = (data: Omit<FuelEntry, 'id' | 'createdAt'>) =>
    this.request<FuelEntry>('/fuel', { method: 'POST', body: JSON.stringify(data) });
  updateFuelEntry = (id: string, data: Partial<FuelEntry>) =>
    this.request<FuelEntry>(`/fuel/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  deleteFuelEntry = (id: string) =>
    this.request<void>(`/fuel/${id}`, { method: 'DELETE' });

  // Rides
  getRides = (bikeId?: string) =>
    this.request<Ride[]>(bikeId ? `/rides?bikeId=${bikeId}` : '/rides');
  createRide = (data: Omit<Ride, 'id' | 'createdAt'>) =>
    this.request<Ride>('/rides', { method: 'POST', body: JSON.stringify(data) });
  updateRide = (id: string, data: Partial<Ride>) =>
    this.request<Ride>(`/rides/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  deleteRide = (id: string) =>
    this.request<void>(`/rides/${id}`, { method: 'DELETE' });

  // Expenses
  getExpenses = (bikeId?: string) =>
    this.request<Expense[]>(bikeId ? `/expenses?bikeId=${bikeId}` : '/expenses');
  createExpense = (data: Omit<Expense, 'id' | 'createdAt'>) =>
    this.request<Expense>('/expenses', { method: 'POST', body: JSON.stringify(data) });
  updateExpense = (id: string, data: Partial<Expense>) =>
    this.request<Expense>(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  deleteExpense = (id: string) =>
    this.request<void>(`/expenses/${id}`, { method: 'DELETE' });

  // Maintenance
  getMaintenance = (bikeId?: string) =>
    this.request<MaintenanceRecord[]>(bikeId ? `/maintenance?bikeId=${bikeId}` : '/maintenance');
  createMaintenance = (data: Omit<MaintenanceRecord, 'id' | 'createdAt'>) =>
    this.request<MaintenanceRecord>('/maintenance', { method: 'POST', body: JSON.stringify(data) });
  updateMaintenance = (id: string, data: Partial<MaintenanceRecord>) =>
    this.request<MaintenanceRecord>(`/maintenance/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  deleteMaintenance = (id: string) =>
    this.request<void>(`/maintenance/${id}`, { method: 'DELETE' });

  // Reminders
  getReminders = (bikeId?: string) =>
    this.request<MaintenanceReminder[]>(bikeId ? `/reminders?bikeId=${bikeId}` : '/reminders');
  createReminder = (data: Omit<MaintenanceReminder, 'id' | 'createdAt'>) =>
    this.request<MaintenanceReminder>('/reminders', { method: 'POST', body: JSON.stringify(data) });
  updateReminder = (id: string, data: Partial<MaintenanceReminder>) =>
    this.request<MaintenanceReminder>(`/reminders/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  deleteReminder = (id: string) =>
    this.request<void>(`/reminders/${id}`, { method: 'DELETE' });

  // Documents
  getDocuments = (bikeId?: string) =>
    this.request<VehicleDocument[]>(bikeId ? `/documents?bikeId=${bikeId}` : '/documents');
  createDocument = (data: Omit<VehicleDocument, 'id' | 'createdAt'>) =>
    this.request<VehicleDocument>('/documents', { method: 'POST', body: JSON.stringify(data) });
  updateDocument = (id: string, data: Partial<VehicleDocument>) =>
    this.request<VehicleDocument>(`/documents/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  deleteDocument = (id: string) =>
    this.request<void>(`/documents/${id}`, { method: 'DELETE' });

  // Notifications
  getNotifications = () => this.request<AppNotification[]>('/notifications');
  markNotificationRead = (id: string) =>
    this.request<void>(`/notifications/${id}/read`, { method: 'PUT' });
  markAllNotificationsRead = () =>
    this.request<void>('/notifications/read-all', { method: 'PUT' });
  deleteNotification = (id: string) =>
    this.request<void>(`/notifications/${id}`, { method: 'DELETE' });

  // Budgets
  getBudgets = (bikeId?: string) =>
    this.request<Budget[]>(bikeId ? `/budget?bikeId=${bikeId}` : '/budget');
  createBudget = (data: Omit<Budget, 'id' | 'createdAt'>) =>
    this.request<Budget>('/budget', { method: 'POST', body: JSON.stringify(data) });
  updateBudget = (id: string, data: Partial<Budget>) =>
    this.request<Budget>(`/budget/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  deleteBudget = (id: string) =>
    this.request<void>(`/budget/${id}`, { method: 'DELETE' });

  // Health Checks
  getHealthChecks = (bikeId: string) =>
    this.request<HealthCheckItem[]>(`/bikes/${bikeId}/health`);
}

export const apiClient = new ApiClient();
