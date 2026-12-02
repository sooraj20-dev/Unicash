import type { AppSettings } from '../types';

// ─────────────────────────────────────────────────────────
// Default Application Settings
// ─────────────────────────────────────────────────────────
export const defaultSettings: AppSettings = {
  currency: 'INR',
  currencySymbol: '₹',
  distanceUnit: 'km',
  fuelUnit: 'litres',
  dateFormat: 'dd/MM/yyyy',
  theme: 'dark',
  defaultBikeId: '',
  defaultFuelPrice: 105.5,
  allowBackdatedEntries: true,
  reminderDays: [30, 15, 7, 1],
  budgetWarningPercent: 80,
};
