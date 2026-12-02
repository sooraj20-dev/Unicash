import {
  startOfMonth, endOfMonth, startOfYear, endOfYear, startOfWeek, endOfWeek,
  isWithinInterval, parseISO, format, differenceInDays
} from 'date-fns';
import type { FuelEntry, Expense, Ride, MaintenanceReminder, ReminderStatus } from '../types';

// ─────────────────────────────────────────────────────────
// Date helpers
// ─────────────────────────────────────────────────────────
export const formatDate = (dateStr: string): string => {
  try {
    return format(parseISO(dateStr), 'dd/MM/yyyy');
  } catch {
    return dateStr;
  }
};

export const formatCurrency = (amount: number, symbol = '₹'): string => {
  return `${symbol}${amount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
};

export const formatNumber = (n: number, decimals = 1): string => {
  return n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: decimals });
};

// ─────────────────────────────────────────────────────────
// Mileage calculation
// ─────────────────────────────────────────────────────────
export const calculateMileage = (entries: FuelEntry[]): FuelEntry[] => {
  const sorted = [...entries].sort((a, b) => a.odometer - b.odometer);
  const result: FuelEntry[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const entry = { ...sorted[i] };
    if (i > 0 && entry.isFullTank) {
      // Find the previous full-tank entry
      let prevFullIdx = -1;
      for (let j = i - 1; j >= 0; j--) {
        if (sorted[j].isFullTank) { prevFullIdx = j; break; }
      }
      if (prevFullIdx !== -1) {
        const dist = entry.odometer - sorted[prevFullIdx].odometer;
        // Sum all fuel between prevFull (exclusive) and current (inclusive)
        let totalFuel = 0;
        for (let k = prevFullIdx + 1; k <= i; k++) {
          totalFuel += sorted[k].litres;
        }
        if (totalFuel > 0) {
          entry.calculatedMileage = Math.round((dist / totalFuel) * 100) / 100;
        }
      }
    }
    result.push(entry);
  }

  return result;
};

export const getAverageMileage = (entries: FuelEntry[]): number => {
  const withMileage = entries.filter((e) => e.calculatedMileage != null && e.calculatedMileage > 0);
  if (withMileage.length === 0) return 0;
  return withMileage.reduce((sum, e) => sum + (e.calculatedMileage || 0), 0) / withMileage.length;
};

export interface BikePerformance {
  label: string;
  variant: 'success' | 'info' | 'warning' | 'danger' | 'muted';
  deltaPercent: number;
  summary: string;
}

export const getBikePerformance = (latestMileage: number, averageMileage: number): BikePerformance => {
  if (!latestMileage || !averageMileage) {
    return {
      label: 'Baseline',
      variant: 'muted',
      deltaPercent: 0,
      summary: 'Log 2+ fill-ups to track performance',
    };
  }
  const deltaPercent = Math.round(((latestMileage - averageMileage) / averageMileage) * 1000) / 10;
  if (deltaPercent >= 5) {
    return {
      label: 'Excellent',
      variant: 'success',
      deltaPercent,
      summary: `+${deltaPercent}% above your average`,
    };
  }
  if (deltaPercent >= -5) {
    return {
      label: 'Optimal',
      variant: 'info',
      deltaPercent,
      summary: 'Running within normal efficiency',
    };
  }
  if (deltaPercent >= -15) {
    return {
      label: 'Slight Drop',
      variant: 'warning',
      deltaPercent,
      summary: `${deltaPercent}% below average — check tyre pressure`,
    };
  }
  return {
    label: 'Needs Check',
    variant: 'danger',
    deltaPercent,
    summary: `${deltaPercent}% drop — inspect chain, air filter & tune-up`,
  };
};

export const getLastFuelPrice = (entries: FuelEntry[], fallback = 105.5): number => {
  if (!entries.length) return fallback;
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : -1));
  return sorted[0].pricePerLitre || fallback;
};

export const getDistanceSinceLastFill = (entries: FuelEntry[], currentOdometer: number): number => {
  if (!entries.length) return 0;
  const maxOdo = Math.max(...entries.map((e) => e.odometer));
  return currentOdometer > maxOdo ? currentOdometer - maxOdo : 0;
};

// ─────────────────────────────────────────────────────────
// Date range filtering
// ─────────────────────────────────────────────────────────
export const filterByMonth = <T extends { date: string }>(items: T[], month: number, year: number): T[] => {
  const start = startOfMonth(new Date(year, month - 1));
  const end = endOfMonth(new Date(year, month - 1));
  return items.filter((item) => {
    const d = parseISO(item.date);
    return isWithinInterval(d, { start, end });
  });
};

export const filterByYear = <T extends { date: string }>(items: T[], year: number): T[] => {
  const start = startOfYear(new Date(year, 0));
  const end = endOfYear(new Date(year, 0));
  return items.filter((item) => {
    const d = parseISO(item.date);
    return isWithinInterval(d, { start, end });
  });
};

export const filterByDateRange = <T extends { date: string }>(items: T[], startDate: string, endDate: string): T[] => {
  const start = parseISO(startDate);
  const end = parseISO(endDate);
  return items.filter((item) => {
    const d = parseISO(item.date);
    return isWithinInterval(d, { start, end });
  });
};

export const filterThisMonth = <T extends { date: string }>(items: T[]): T[] => {
  const now = new Date();
  return filterByMonth(items, now.getMonth() + 1, now.getFullYear());
};

export const filterThisYear = <T extends { date: string }>(items: T[]): T[] => {
  return filterByYear(items, new Date().getFullYear());
};

export const filterThisWeek = <T extends { date: string }>(items: T[]): T[] => {
  const now = new Date();
  const start = startOfWeek(now, { weekStartsOn: 1 });
  const end = endOfWeek(now, { weekStartsOn: 1 });
  return items.filter((item) => {
    const d = parseISO(item.date);
    return isWithinInterval(d, { start, end });
  });
};

export const filterToday = <T extends { date: string }>(items: T[]): T[] => {
  const today = format(new Date(), 'yyyy-MM-dd');
  return items.filter((item) => item.date === today);
};

// ─────────────────────────────────────────────────────────
// Expense calculations
// ─────────────────────────────────────────────────────────
export const sumExpenses = (expenses: Expense[]): number =>
  expenses.reduce((sum, e) => sum + e.amount, 0);

export const expensesByCategory = (expenses: Expense[]): Record<string, number> => {
  return expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {} as Record<string, number>);
};

// ─────────────────────────────────────────────────────────
// Distance calculations
// ─────────────────────────────────────────────────────────
export const totalDistance = (rides: Ride[]): number =>
  rides.reduce((sum, r) => sum + r.distance, 0);

// ─────────────────────────────────────────────────────────
// Cost per km
// ─────────────────────────────────────────────────────────
export const costPerKm = (expenses: Expense[], rides: Ride[]): number => {
  const total = sumExpenses(expenses);
  const dist = totalDistance(rides);
  if (dist === 0) return 0;
  return Math.round((total / dist) * 100) / 100;
};

// ─────────────────────────────────────────────────────────
// Monthly stats for charts
// ─────────────────────────────────────────────────────────
export const getMonthlyStats = (
  expenses: Expense[],
  rides: Ride[],
  fuelEntries: FuelEntry[],
  months = 6
) => {
  const stats = [];
  const now = new Date();

  for (let i = months - 1; i >= 0; i--) {
    const month = now.getMonth() - i;
    const year = now.getFullYear() + Math.floor(month / 12);
    const normalizedMonth = ((month % 12) + 12) % 12 + 1;

    const monthExpenses = filterByMonth(expenses, normalizedMonth, year);
    const monthRides = filterByMonth(rides, normalizedMonth, year);
    const monthFuel = filterByMonth(fuelEntries, normalizedMonth, year);

    const totalExp = sumExpenses(monthExpenses);
    const fuelExp = sumExpenses(monthExpenses.filter((e) => e.category === 'fuel'));
    const maintExp = sumExpenses(monthExpenses.filter((e) => ['servicing', 'repairs', 'spare_parts', 'engine_oil'].includes(e.category)));
    const dist = totalDistance(monthRides);
    const mileage = getAverageMileage(calculateMileage(monthFuel));

    stats.push({
      month: format(new Date(year, normalizedMonth - 1), 'MMM yy'),
      expenses: totalExp,
      fuel: fuelExp,
      maintenance: maintExp,
      distance: dist,
      mileage: Math.round(mileage * 10) / 10,
      costPerKm: dist > 0 ? Math.round((totalExp / dist) * 100) / 100 : 0,
    });
  }

  return stats;
};

// ─────────────────────────────────────────────────────────
// Reminder status
// ─────────────────────────────────────────────────────────
export const getReminderStatus = (reminder: MaintenanceReminder, currentOdometer: number): ReminderStatus => {
  if (reminder.status === 'completed') return 'completed';

  const now = new Date();
  let dueSoon = false;
  let overdue = false;

  if (reminder.dueDate) {
    const dueDate = parseISO(reminder.dueDate);
    const daysUntil = differenceInDays(dueDate, now);
    if (daysUntil < 0) overdue = true;
    else if (daysUntil <= 7) dueSoon = true;
  }

  if (reminder.dueOdometer) {
    const kmUntil = reminder.dueOdometer - currentOdometer;
    if (kmUntil < 0) overdue = true;
    else if (kmUntil <= 100) dueSoon = true;
  }

  if (overdue) return 'overdue';
  if (dueSoon) return 'due_soon';
  return 'upcoming';
};

// ─────────────────────────────────────────────────────────
// Document expiry status
// ─────────────────────────────────────────────────────────
export const getDocumentStatus = (expiryDate?: string): 'expired' | 'expiring_soon' | 'valid' | 'unknown' => {
  if (!expiryDate) return 'unknown';
  const expiry = parseISO(expiryDate);
  const now = new Date();
  const daysUntil = differenceInDays(expiry, now);
  if (daysUntil < 0) return 'expired';
  if (daysUntil <= 30) return 'expiring_soon';
  return 'valid';
};

export const daysUntilExpiry = (expiryDate?: string): number | null => {
  if (!expiryDate) return null;
  return differenceInDays(parseISO(expiryDate), new Date());
};

// ─────────────────────────────────────────────────────────
// Expense category labels
// ─────────────────────────────────────────────────────────
export const expenseCategoryLabel: Record<string, string> = {
  fuel: 'Fuel',
  engine_oil: 'Engine Oil',
  servicing: 'Servicing',
  repairs: 'Repairs',
  spare_parts: 'Spare Parts',
  tyres: 'Tyres',
  battery: 'Battery',
  insurance: 'Insurance',
  puc: 'PUC',
  accessories: 'Accessories',
  parking: 'Parking',
  tolls: 'Tolls',
  washing: 'Washing',
  other: 'Other',
};

export const maintenanceCategoryLabel: Record<string, string> = {
  engine_oil: 'Engine Oil',
  oil_filter: 'Oil Filter',
  air_filter: 'Air Filter',
  chain_cleaning: 'Chain Cleaning',
  chain_lubrication: 'Chain Lubrication',
  chain_adjustment: 'Chain Adjustment',
  brake_inspection: 'Brake Inspection',
  brake_pad: 'Brake Pad',
  tyre_inspection: 'Tyre Inspection',
  tyre_replacement: 'Tyre Replacement',
  battery: 'Battery',
  spark_plug: 'Spark Plug',
  coolant: 'Coolant',
  general_service: 'General Service',
  suspension: 'Suspension',
  other: 'Other',
};

export const rideTypeLabel: Record<string, string> = {
  daily_commute: 'Daily Commute',
  personal: 'Personal',
  long_trip: 'Long Trip',
  work: 'Work',
  other: 'Other',
};

export const documentTypeLabel: Record<string, string> = {
  insurance: 'Insurance',
  puc: 'PUC',
  rc: 'RC (Registration)',
  driving_licence: 'Driving Licence',
  other: 'Other',
};
