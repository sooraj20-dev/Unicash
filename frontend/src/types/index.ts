// Core Types for Unicash

export type FuelType = 'Petrol' | 'Diesel' | 'Electric' | 'CNG' | 'Hybrid';
export type RideType = 'daily_commute' | 'personal' | 'long_trip' | 'work' | 'other';
export type ExpenseCategory =
  | 'fuel'
  | 'engine_oil'
  | 'servicing'
  | 'repairs'
  | 'spare_parts'
  | 'tyres'
  | 'battery'
  | 'insurance'
  | 'puc'
  | 'accessories'
  | 'parking'
  | 'tolls'
  | 'washing'
  | 'other';

export type MaintenanceCategory =
  | 'engine_oil'
  | 'oil_filter'
  | 'air_filter'
  | 'chain_cleaning'
  | 'chain_lubrication'
  | 'chain_adjustment'
  | 'brake_inspection'
  | 'brake_pad'
  | 'tyre_inspection'
  | 'tyre_replacement'
  | 'battery'
  | 'spark_plug'
  | 'coolant'
  | 'general_service'
  | 'suspension'
  | 'other';

export type DocumentType =
  | 'insurance'
  | 'puc'
  | 'rc'
  | 'driving_licence'
  | 'other';

export type ReminderStatus = 'upcoming' | 'due_soon' | 'overdue' | 'completed';
export type NotificationType =
  | 'maintenance_due'
  | 'maintenance_overdue'
  | 'insurance_expiry'
  | 'puc_expiry'
  | 'document_expiry'
  | 'budget_warning'
  | 'mileage_update'
  | 'service_reminder';

export type HealthStatus = 'good' | 'needs_attention' | 'not_checked';

// Bike Profile
export interface Bike {
  id: string;
  name: string;
  manufacturer: string;
  model: string;
  variant?: string;
  registrationNumber: string;
  registrationDate?: string;
  purchaseDate?: string;
  purchasePrice?: number;
  engineCapacity?: number;
  fuelType: FuelType;
  initialOdometer: number;
  currentOdometer: number;
  engineNumber?: string;
  chassisNumber?: string;
  imageUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// Fuel Entry
export interface FuelEntry {
  id: string;
  bikeId: string;
  date: string;
  odometer: number;
  litres: number;
  pricePerLitre: number;
  totalAmount: number;
  isFullTank: boolean;
  station?: string;
  calculatedMileage?: number;
  notes?: string;
  createdAt: string;
}

// Ride
export interface Ride {
  id: string;
  bikeId: string;
  date: string;
  startOdometer: number;
  endOdometer: number;
  distance: number;
  rideType: RideType;
  purpose?: string;
  startLocation?: string;
  destination?: string;
  notes?: string;
  createdAt: string;
}

// Expense
export interface Expense {
  id: string;
  bikeId: string;
  date: string;
  category: ExpenseCategory;
  amount: number;
  odometer?: number;
  description: string;
  vendor?: string;
  receiptPath?: string;
  notes?: string;
  createdAt: string;
}

// Maintenance Record
export interface MaintenanceRecord {
  id: string;
  bikeId: string;
  date: string;
  odometer: number;
  category: MaintenanceCategory;
  title: string;
  cost: number;
  description?: string;
  serviceCentre?: string;
  partsReplaced?: string;
  nextDueDate?: string;
  nextDueOdometer?: number;
  notes?: string;
  createdAt: string;
}

// Maintenance Reminder
export interface MaintenanceReminder {
  id: string;
  bikeId: string;
  title: string;
  category: MaintenanceCategory;
  dueDate?: string;
  dueOdometer?: number;
  intervalKm?: number;
  intervalMonths?: number;
  status: ReminderStatus;
  lastDoneDate?: string;
  lastDoneOdometer?: number;
  notes?: string;
  createdAt: string;
}

// Vehicle Document
export interface VehicleDocument {
  id: string;
  bikeId: string;
  documentType: DocumentType;
  documentName: string;
  issueDate?: string;
  expiryDate?: string;
  documentNumber?: string;
  filePath?: string;
  notes?: string;
  createdAt: string;
}

// Notification
export interface AppNotification {
  id: string;
  bikeId?: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedEntityId?: string;
  isRead: boolean;
  createdAt: string;
}

// Budget
export interface Budget {
  id: string;
  bikeId: string;
  month: number;
  year: number;
  category: ExpenseCategory | 'total';
  amount: number;
  createdAt: string;
}

// Bike Health Check
export interface HealthCheckItem {
  id: string;
  bikeId: string;
  item: string;
  status: HealthStatus;
  checkDate: string;
  notes?: string;
}

// Settings
export interface AppSettings {
  currency: string;
  currencySymbol: string;
  distanceUnit: 'km' | 'miles';
  fuelUnit: 'litres' | 'gallons';
  dateFormat: string;
  theme: 'dark' | 'light';
  defaultBikeId?: string;
  defaultFuelPrice?: number;
  allowBackdatedEntries: boolean;
  reminderDays: number[];
  budgetWarningPercent: number;
}

// Analytics
export interface MonthlyStats {
  month: string;
  expenses: number;
  fuel: number;
  maintenance: number;
  distance: number;
  mileage: number;
  costPerKm: number;
}

export interface DashboardMetrics {
  totalExpensesThisMonth: number;
  totalDistanceThisMonth: number;
  averageMileage: number;
  costPerKm: number;
  fuelExpensesThisMonth: number;
  maintenanceExpensesThisMonth: number;
  lastFuelEntry?: FuelEntry;
  lastRide?: Ride;
  currentOdometer: number;
}
