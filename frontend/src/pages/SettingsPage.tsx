import React, { useState, useMemo, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Settings, Bike, Bell, Wallet, Fuel, Database, Download, Trash2,
  RotateCcw, Save, Upload
} from 'lucide-react';
import { useStore } from '../store/useStore';
import {
  Button, ConfirmDialog, FormField, Input, Select, Badge
} from '../components/ui';
import { formatCurrency, filterThisMonth, sumExpenses } from '../utils/calculations';
import type { FuelType, ExpenseCategory } from '../types';

const bikeSchema = z.object({
  name: z.string().min(2, 'Bike name is required'),
  manufacturer: z.string().min(2, 'Manufacturer is required'),
  model: z.string().min(1, 'Model is required'),
  variant: z.string().optional(),
  registrationNumber: z.string().min(4, 'Registration number is required'),
  registrationDate: z.string().optional(),
  purchaseDate: z.string().optional(),
  purchasePrice: z.coerce.number().min(0).optional(),
  engineCapacity: z.coerce.number().min(0).optional(),
  fuelType: z.enum(['Petrol', 'Diesel', 'Electric', 'CNG', 'Hybrid']),
  initialOdometer: z.coerce.number().min(0),
  currentOdometer: z.coerce.number().min(0),
  engineNumber: z.string().optional(),
  chassisNumber: z.string().optional(),
  notes: z.string().optional(),
});

type BikeFormData = z.infer<typeof bikeSchema>;

export const SettingsPage: React.FC = () => {
  const {
    settings, updateSettings,
    bikes, activeBikeId, updateBike,
    budgets, addBudget, updateBudget,
    expenses, isDemoData,
    clearDemoData, resetAll,
  } = useStore();

  const activeBike = bikes.find((b) => b.id === activeBikeId);

  const [clearDemoOpen, setClearDemoOpen] = useState(false);
  const [resetAllOpen, setResetAllOpen] = useState(false);
  const [petrolPrice, setPetrolPrice] = useState(String(settings.defaultFuelPrice ?? 105.5));

  useEffect(() => {
    setPetrolPrice(String(settings.defaultFuelPrice ?? 105.5));
  }, [settings.defaultFuelPrice]);

  const savePetrolPrice = () => {
    const value = Number(petrolPrice);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error('Enter a petrol price greater than zero');
      return;
    }
    updateSettings({ defaultFuelPrice: value });
    toast.success('Local petrol price updated');
  };

  // Bike Profile Form
  const { register, handleSubmit, reset, formState: { errors } } = useForm<BikeFormData>({
    resolver: zodResolver(bikeSchema) as any,
    defaultValues: activeBike
      ? {
          name: activeBike.name,
          manufacturer: activeBike.manufacturer,
          model: activeBike.model,
          variant: activeBike.variant || '',
          registrationNumber: activeBike.registrationNumber,
          registrationDate: activeBike.registrationDate || '',
          purchaseDate: activeBike.purchaseDate || '',
          purchasePrice: activeBike.purchasePrice || 0,
          engineCapacity: activeBike.engineCapacity || 0,
          fuelType: activeBike.fuelType,
          initialOdometer: activeBike.initialOdometer,
          currentOdometer: activeBike.currentOdometer,
          engineNumber: activeBike.engineNumber || '',
          chassisNumber: activeBike.chassisNumber || '',
          notes: activeBike.notes || '',
        }
      : undefined,
  });

  useEffect(() => {
    if (activeBike) {
      reset({
        name: activeBike.name,
        manufacturer: activeBike.manufacturer,
        model: activeBike.model,
        variant: activeBike.variant || '',
        registrationNumber: activeBike.registrationNumber,
        registrationDate: activeBike.registrationDate || '',
        purchaseDate: activeBike.purchaseDate || '',
        purchasePrice: activeBike.purchasePrice || 0,
        engineCapacity: activeBike.engineCapacity || 0,
        fuelType: activeBike.fuelType,
        initialOdometer: activeBike.initialOdometer,
        currentOdometer: activeBike.currentOdometer,
        engineNumber: activeBike.engineNumber || '',
        chassisNumber: activeBike.chassisNumber || '',
        notes: activeBike.notes || '',
      });
    }
  }, [activeBike, reset]);

  const onSaveBike = async (data: BikeFormData) => {
    if (!activeBike) return;
    try {
      await updateBike(activeBike.id, { ...data, fuelType: data.fuelType as FuelType });
    } catch (error) {
      console.error(error);
      toast.error('Could not update motorcycle. Check the backend connection.');
      return;
    }
    toast.success('Bike profile updated');
  };

  // Monthly Budget Calculations
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const monthlyExpenses = useMemo(
    () => filterThisMonth(expenses.filter((e) => e.bikeId === activeBikeId)),
    [expenses, activeBikeId]
  );

  const spendingByGroup = useMemo(() => {
    const total = sumExpenses(monthlyExpenses);
    const fuel = sumExpenses(monthlyExpenses.filter((e) => e.category === 'fuel'));
    const maintenance = sumExpenses(
      monthlyExpenses.filter((e) =>
        ['servicing', 'repairs', 'spare_parts', 'engine_oil', 'tyres', 'battery'].includes(e.category)
      )
    );
    const other = Math.max(0, total - fuel - maintenance);
    return { total, fuel, servicing: maintenance, other };
  }, [monthlyExpenses]);

  const getBudgetAmount = (category: ExpenseCategory | 'total') => {
    const found = budgets.find(
      (b) => b.bikeId === activeBikeId && b.month === currentMonth && b.year === currentYear && b.category === category
    );
    return found?.amount ?? 0;
  };

  const [budgetInputs, setBudgetInputs] = useState({
    total: getBudgetAmount('total'),
    fuel: getBudgetAmount('fuel'),
    servicing: getBudgetAmount('servicing'),
    other: getBudgetAmount('other'),
  });

  const handleSaveBudgets = () => {
    const categories: Array<ExpenseCategory | 'total'> = ['total', 'fuel', 'servicing', 'other'];
    categories.forEach((cat) => {
      const amount = Number(budgetInputs[cat as keyof typeof budgetInputs]) || 0;
      const existing = budgets.find(
        (b) => b.bikeId === activeBikeId && b.month === currentMonth && b.year === currentYear && b.category === cat
      );
      if (existing) {
        updateBudget(existing.id, { amount });
      } else if (activeBikeId) {
        addBudget({
          bikeId: activeBikeId,
          month: currentMonth,
          year: currentYear,
          category: cat,
          amount,
        });
      }
    });
    toast.success('Monthly budgets updated');
  };

  const toggleReminderDay = (day: number) => {
    const current = settings.reminderDays || [30, 15, 7, 1];
    const next = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day].sort((a, b) => b - a);
    updateSettings({ reminderDays: next });
    toast.success('Reminder schedule updated');
  };

  const handleExportAll = () => {
    const raw = localStorage.getItem('mototrack-storage');
    const data = raw ? JSON.parse(raw) : {};
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unicash-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Backup exported');
  };

  const handleImportAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !parsed.state) {
          toast.error('Invalid Unicash backup file');
          return;
        }
        localStorage.setItem('mototrack-storage', JSON.stringify(parsed));
        toast.success('Backup imported — reloading...');
        setTimeout(() => window.location.reload(), 600);
      } catch {
        toast.error('Failed to parse backup JSON');
      }
    };
    reader.readAsText(file);
  };

  const budgetCategories: Array<{ key: 'total' | 'fuel' | 'servicing' | 'other'; label: string }> = [
    { key: 'total', label: 'Total Monthly Budget' },
    { key: 'fuel', label: 'Fuel Budget' },
    { key: 'servicing', label: 'Maintenance Budget' },
    { key: 'other', label: 'Other Expenses Budget' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="text-sm text-text-secondary">Configure units, bike profile, budgets, reminders, and backups</p>
      </div>

      {/* 1. General Settings */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Settings size={18} className="text-accent-primary" />
          <h2 className="font-semibold text-text-primary">General Preferences</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <FormField label="Currency">
            <Select
              value={settings.currency}
              onChange={(e) => {
                const sym = e.target.value === 'INR' ? '₹' : e.target.value === 'USD' ? '$' : '€';
                updateSettings({ currency: e.target.value, currencySymbol: sym });
                toast.success('Currency updated');
              }}
              options={[
                { value: 'INR', label: 'INR (₹)' },
                { value: 'USD', label: 'USD ($)' },
                { value: 'EUR', label: 'EUR (€)' },
              ]}
            />
          </FormField>

          <FormField label="Distance Unit">
            <Select
              value={settings.distanceUnit}
              onChange={(e) => {
                updateSettings({ distanceUnit: e.target.value as 'km' | 'miles' });
                toast.success('Distance unit updated');
              }}
              options={[
                { value: 'km', label: 'Kilometres (km)' },
                { value: 'miles', label: 'Miles (mi)' },
              ]}
            />
          </FormField>

          <FormField label="Fuel Unit">
            <Select
              value={settings.fuelUnit}
              onChange={(e) => {
                updateSettings({ fuelUnit: e.target.value as 'litres' | 'gallons' });
                toast.success('Fuel unit updated');
              }}
              options={[
                { value: 'litres', label: 'Litres (L)' },
                { value: 'gallons', label: 'Gallons (gal)' },
              ]}
            />
          </FormField>

          <FormField label="Date Format">
            <Select
              value={settings.dateFormat}
              onChange={(e) => {
                updateSettings({ dateFormat: e.target.value });
                toast.success('Date format updated');
              }}
              options={[
                { value: 'dd/MM/yyyy', label: 'DD/MM/YYYY (Indian)' },
                { value: 'MM/dd/yyyy', label: 'MM/DD/YYYY' },
                { value: 'yyyy-MM-dd', label: 'YYYY-MM-DD' },
              ]}
            />
          </FormField>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
          <input
            type="checkbox"
            className="mt-1 accent-[var(--color-accent-primary)]"
            checked={settings.allowBackdatedEntries ?? true}
            onChange={(e) => {
              updateSettings({ allowBackdatedEntries: e.target.checked });
              toast.success(e.target.checked ? 'Backdated entries enabled' : 'Backdated entries disabled');
            }}
          />
          <span>
            <span className="block text-sm font-medium text-text-primary">Allow backdated logs</span>
            <span className="mt-0.5 block text-xs text-text-secondary">Allow past dates when adding fuel, maintenance, and expense records.</span>
          </span>
        </label>
      </div>

      <div className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl border border-accent-primary/20 bg-accent-primary/10 p-2.5 text-accent-primary"><Fuel size={18} /></div>
          <div>
            <h2 className="font-semibold text-text-primary">Local petrol price</h2>
            <p className="mt-1 max-w-xl text-xs text-text-secondary">Set your local price per litre. Quick fuel entry will use this rate for new fill-ups.</p>
          </div>
        </div>
        <div className="flex w-full items-end gap-3 sm:max-w-sm">
          <div className="flex-1">
            <FormField label="Petrol per litre">
              <Input
                type="number"
                min="0.01"
                step="0.01"
                prefix={settings.currencySymbol}
                value={petrolPrice}
                onChange={(event) => setPetrolPrice(event.target.value)}
              />
            </FormField>
          </div>
          <Button onClick={savePetrolPrice} icon={<Save size={14} />}>Save</Button>
        </div>
      </div>

      {/* 2. Monthly Budget */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Wallet size={18} className="text-accent-secondary" />
            <h2 className="font-semibold text-text-primary">Monthly Budget ({now.toLocaleString('en-IN', { month: 'long', year: 'numeric' })})</h2>
          </div>
          <Button size="sm" onClick={handleSaveBudgets} icon={<Save size={14} />}>
            Save Budgets
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgetCategories.map(({ key, label }) => {
            const budgetVal = budgetInputs[key];
            const spent = spendingByGroup[key];
            const pct = budgetVal > 0 ? Math.min(100, Math.round((spent / budgetVal) * 100)) : 0;
            const isOver = budgetVal > 0 && spent >= budgetVal;
            const isWarn = budgetVal > 0 && pct >= settings.budgetWarningPercent && !isOver;

            return (
              <div key={key} className="bg-bg-elevated rounded-xl p-4 border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-text-primary">{label}</span>
                  {isOver ? (
                    <Badge variant="danger">Exceeded ({pct}%)</Badge>
                  ) : isWarn ? (
                    <Badge variant="warning">Near Limit ({pct}%)</Badge>
                  ) : (
                    <Badge variant="success">{pct}% used</Badge>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <Input
                    type="number"
                    prefix={settings.currencySymbol}
                    value={budgetInputs[key]}
                    onChange={(e) =>
                      setBudgetInputs((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                    }
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-text-secondary mb-1">
                    <span>Spent: {formatCurrency(spent, settings.currencySymbol)}</span>
                    <span>Remaining: {formatCurrency(Math.max(0, budgetVal - spent), settings.currencySymbol)}</span>
                  </div>
                  <div className="w-full h-2 bg-bg-secondary rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        isOver ? 'bg-danger' : isWarn ? 'bg-warn' : 'bg-accent-primary'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Notification & Reminder Preferences */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Bell size={18} className="text-warn" />
          <h2 className="font-semibold text-text-primary">Reminder &amp; Alert Thresholds</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="form-label">Document Expiry Alert Days</label>
            <div className="flex flex-wrap gap-2 mt-2">
              {[30, 15, 7, 1].map((day) => {
                const active = (settings.reminderDays || []).includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleReminderDay(day)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-accent-primary/10 border-accent-primary text-accent-primary'
                        : 'bg-bg-elevated border-border text-text-secondary'
                    }`}
                  >
                    {day} {day === 1 ? 'day' : 'days'} before
                  </button>
                );
              })}
            </div>
          </div>

          <FormField label="Budget Warning Threshold">
            <Select
              value={String(settings.budgetWarningPercent)}
              onChange={(e) => {
                updateSettings({ budgetWarningPercent: Number(e.target.value) });
                toast.success('Budget warning threshold updated');
              }}
              options={[
                { value: '50', label: '50% of budget' },
                { value: '75', label: '75% of budget' },
                { value: '80', label: '80% of budget (Recommended)' },
                { value: '90', label: '90% of budget' },
              ]}
            />
          </FormField>
        </div>
      </div>

      {/* 4. Active Bike Profile */}
      {activeBike && (
        <div className="card space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Bike size={18} className="text-accent-primary" />
            <h2 className="font-semibold text-text-primary">Active Motorcycle Profile</h2>
          </div>

          <form onSubmit={handleSubmit(onSaveBike)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <FormField label="Bike Name" required error={errors.name?.message}>
                <Input {...register('name')} />
              </FormField>
              <FormField label="Manufacturer" required error={errors.manufacturer?.message}>
                <Input {...register('manufacturer')} />
              </FormField>
              <FormField label="Model" required error={errors.model?.message}>
                <Input {...register('model')} />
              </FormField>
              <FormField label="Variant">
                <Input {...register('variant')} />
              </FormField>
              <FormField label="Registration Number" required error={errors.registrationNumber?.message}>
                <Input {...register('registrationNumber')} />
              </FormField>
              <FormField label="Fuel Type">
                <Select
                  {...register('fuelType')}
                  options={[
                    { value: 'Petrol', label: 'Petrol' },
                    { value: 'Electric', label: 'Electric' },
                    { value: 'Diesel', label: 'Diesel' },
                    { value: 'CNG', label: 'CNG' },
                    { value: 'Hybrid', label: 'Hybrid' },
                  ]}
                />
              </FormField>
              <FormField label="Engine Capacity (CC)">
                <Input type="number" suffix="CC" {...register('engineCapacity')} />
              </FormField>
              <FormField label="Current Odometer" required error={errors.currentOdometer?.message}>
                <Input type="number" suffix="km" {...register('currentOdometer')} />
              </FormField>
              <FormField label="Purchase Price">
                <Input type="number" prefix={settings.currencySymbol} {...register('purchasePrice')} />
              </FormField>
            </div>
            <div className="flex justify-end">
              <Button type="submit" icon={<Save size={16} />}>
                Update Bike Profile
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* 5. Data Management */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Database size={18} className="text-danger" />
          <h2 className="font-semibold text-text-primary">Data Management &amp; Backup</h2>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={handleExportAll} icon={<Download size={16} />}>
            Export Backup (JSON)
          </Button>

          <label className="btn-secondary flex items-center gap-2 cursor-pointer">
            <Upload size={16} />
            <span>Import Backup</span>
            <input type="file" accept=".json" onChange={handleImportAll} className="hidden" />
          </label>

          {isDemoData && (
            <Button
              variant="secondary"
              onClick={() => setClearDemoOpen(true)}
              icon={<Trash2 size={16} />}
            >
              Clear Demo Data
            </Button>
          )}

          <Button
            variant="danger"
            onClick={() => setResetAllOpen(true)}
            icon={<RotateCcw size={16} />}
          >
            Reset All Data
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={clearDemoOpen}
        onClose={() => setClearDemoOpen(false)}
        onConfirm={() => {
          clearDemoData();
          toast.success('Demo data cleared');
        }}
        title="Clear Demo Data"
        message="This will remove all sample demo records while keeping any entries you added yourself."
        confirmLabel="Clear Demo Data"
      />

      <ConfirmDialog
        open={resetAllOpen}
        onClose={() => setResetAllOpen(false)}
        onConfirm={() => {
          resetAll();
          toast.success('Application reset to initial state');
        }}
        title="Reset All Data"
        message="This will delete ALL your custom data and restore the default demo state. This cannot be undone."
        confirmLabel="Reset Everything"
      />
    </div>
  );
};

export default SettingsPage;
