import React, { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import {
  Fuel, TrendingUp, IndianRupee, Gauge, Droplets, Route,
  Plus, Pencil, Trash2, X, ChevronDown,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

import { useStore } from '../store/useStore';
import { QuickFuelForm } from '../components/QuickFuelForm';
import {
  MetricCard, Button, Modal, ConfirmDialog, FormField,
  Input, EmptyState, Badge, SectionHeader,
} from '../components/ui';
import {
  formatCurrency, formatDate, formatNumber,
  calculateMileage, getAverageMileage, getBikePerformance,
  filterThisMonth, getMonthlyStats,
  filterByMonth,
} from '../utils/calculations';
import type { FuelEntry } from '../types';

// ─────────────────────────────────────────────────────────
// Zod schema
// ─────────────────────────────────────────────────────────
const fuelSchema = z.object({
  date: z.string().optional(),
  odometer: z
    .number()
    .min(0, 'Odometer must be ≥ 0'),
  litres: z
    .number()
    .positive('Litres must be > 0'),
  pricePerLitre: z
    .number()
    .positive('Price must be > 0'),
  totalAmount: z
    .number()
    .min(0, 'Amount must be ≥ 0'),
  isFullTank: z.boolean(),
  station: z.string().optional(),
  notes: z.string().optional(),
});

type FuelFormData = z.infer<typeof fuelSchema>;

// ─────────────────────────────────────────────────────────
// Month / Year options
// ─────────────────────────────────────────────────────────
const MONTHS = [
  { value: '1', label: 'January' }, { value: '2', label: 'February' },
  { value: '3', label: 'March' },   { value: '4', label: 'April' },
  { value: '5', label: 'May' },     { value: '6', label: 'June' },
  { value: '7', label: 'July' },    { value: '8', label: 'August' },
  { value: '9', label: 'September' },{ value: '10', label: 'October' },
  { value: '11', label: 'November' },{ value: '12', label: 'December' },
];

function getYearOptions(): { value: string; label: string }[] {
  const currentYear = new Date().getFullYear();
  return Array.from({ length: 5 }, (_, i) => {
    const y = currentYear - i;
    return { value: String(y), label: String(y) };
  });
}

// ─────────────────────────────────────────────────────────
// Custom Tooltip for charts
// ─────────────────────────────────────────────────────────
const MileageTip: React.FC<{ active?: boolean; payload?: any[]; label?: string }> = ({
  active, payload, label,
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs shadow-lg">
      <p className="text-text-secondary mb-1">{label}</p>
      <p className="text-accent-primary font-semibold">{payload[0].value} km/L</p>
    </div>
  );
};

const ExpenseTip: React.FC<{ active?: boolean; payload?: any[]; label?: string }> = ({
  active, payload, label,
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs shadow-lg">
      <p className="text-text-secondary mb-1">{label}</p>
      <p className="text-accent-secondary font-semibold">{formatCurrency(payload[0].value)}</p>
    </div>
  );
};

// ─────────────────────────────────────────────────────────
// Add / Edit Fuel Modal
// ─────────────────────────────────────────────────────────
interface FuelModalProps {
  open: boolean;
  onClose: () => void;
  bikeId: string;
  editEntry?: FuelEntry | null;
}

const FuelModal: React.FC<FuelModalProps> = ({ open, onClose, bikeId, editEntry }) => {
  const { addFuelEntry, updateFuelEntry, settings } = useStore();
  const isEdit = !!editEntry;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FuelFormData>({
    resolver: zodResolver(fuelSchema),
    defaultValues: {
      date: format(new Date(), 'yyyy-MM-dd'),
      isFullTank: true,
      litres: undefined,
      pricePerLitre: settings.defaultFuelPrice ?? undefined,
      totalAmount: undefined,
      odometer: undefined,
      station: '',
      notes: '',
    },
  });

  // Populate form when editing
  React.useEffect(() => {
    if (open && editEntry) {
      reset({
        date: editEntry.date,
        odometer: editEntry.odometer,
        litres: editEntry.litres,
        pricePerLitre: editEntry.pricePerLitre,
        totalAmount: editEntry.totalAmount,
        isFullTank: editEntry.isFullTank,
        station: editEntry.station ?? '',
        notes: editEntry.notes ?? '',
      });
    } else if (open && !editEntry) {
      reset({
        date: format(new Date(), 'yyyy-MM-dd'),
        isFullTank: true,
        litres: undefined,
        pricePerLitre: settings.defaultFuelPrice ?? undefined,
        totalAmount: undefined,
        odometer: undefined,
        station: '',
        notes: '',
      });
    }
  }, [open, editEntry, reset, settings.defaultFuelPrice]);

  // Auto-calculate totalAmount
  const litresVal = watch('litres');
  const priceVal = watch('pricePerLitre');
  React.useEffect(() => {
    if (litresVal && priceVal && litresVal > 0 && priceVal > 0) {
      setValue('totalAmount', Math.round(litresVal * priceVal * 100) / 100, {
        shouldValidate: false,
      });
    }
  }, [litresVal, priceVal, setValue]);

  const onSubmit = async (data: FuelFormData) => {
    const payload = {
      bikeId,
      date: data.date || format(new Date(), 'yyyy-MM-dd'),
      odometer: data.odometer,
      litres: data.litres,
      pricePerLitre: data.pricePerLitre,
      totalAmount: data.totalAmount,
      isFullTank: data.isFullTank,
      station: data.station || undefined,
      notes: data.notes || undefined,
      calculatedMileage: undefined,
    };

    if (isEdit && editEntry) {
      try { await updateFuelEntry(editEntry.id, payload); } catch (error) { console.error(error); toast.error('Could not save fuel entry. Check the backend connection.'); return; }
      toast.success('Fuel entry updated ✓');
    } else {
      try { await addFuelEntry(payload); } catch (error) { console.error(error); toast.error('Could not save fuel entry. Check the backend connection.'); return; }
      toast.success('Fuel entry added ✓');
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit Fuel Entry' : 'Log Fuel Fill-up'} size="md">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Row 1: Date + Odometer */}
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Date (optional)">
            <Input type="date" max={!isEdit && settings.allowBackdatedEntries === false ? format(new Date(), 'yyyy-MM-dd') : undefined} {...register('date')} />
          </FormField>
          <FormField label="Odometer (km)" required error={errors.odometer?.message}>
            <Input
              type="number"
              suffix="km"
              placeholder="e.g. 12500"
              {...register('odometer', { valueAsNumber: true })}
            />
          </FormField>
        </div>

        {/* Row 2: Litres + Price/L */}
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Litres Filled" required error={errors.litres?.message}>
            <Input
              type="number"
              step="0.01"
              suffix="L"
              placeholder="e.g. 8.5"
              {...register('litres', { valueAsNumber: true })}
            />
          </FormField>
          <FormField label="Price per Litre" required error={errors.pricePerLitre?.message}>
            <Input
              type="number"
              step="0.01"
              prefix="₹"
              placeholder="e.g. 103.5"
              {...register('pricePerLitre', { valueAsNumber: true })}
            />
          </FormField>
        </div>

        {/* Row 3: Total Amount */}
        <FormField
          label="Total Amount"
          required
          error={errors.totalAmount?.message}
          hint="Auto-calculated from litres × price. You can override."
        >
          <Input
            type="number"
            step="0.01"
            prefix="₹"
            placeholder="e.g. 879.75"
            {...register('totalAmount', { valueAsNumber: true })}
          />
        </FormField>

        {/* Full Tank toggle */}
        <div className="flex items-center gap-3 p-3 bg-bg-elevated rounded-lg border border-border">
          <input
            id="isFullTank"
            type="checkbox"
            className="w-4 h-4 accent-accent-primary rounded"
            {...register('isFullTank')}
          />
          <label htmlFor="isFullTank" className="text-sm text-text-primary cursor-pointer select-none">
            Full tank fill-up{' '}
            <span className="text-text-secondary text-xs">(used for mileage calculation)</span>
          </label>
        </div>

        {/* Station */}
        <FormField label="Fuel Station" error={errors.station?.message}>
          <Input
            type="text"
            placeholder="e.g. Indian Oil, HP, Shell…"
            {...register('station')}
          />
        </FormField>

        {/* Notes */}
        <FormField label="Notes" error={errors.notes?.message}>
          <textarea
            className="form-input min-h-[72px] resize-none"
            placeholder="Any notes…"
            {...register('notes')}
          />
        </FormField>

        {/* Actions */}
        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={isSubmitting} icon={<Plus size={15} />}>
            {isEdit ? 'Save Changes' : 'Add Entry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ─────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────
const FuelPage: React.FC = () => {
  const { fuelEntries, expenses, activeBikeId } = useStore();
  const { deleteFuelEntry } = useStore();

  // Modal / dialog state
  const [modalOpen, setModalOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<FuelEntry | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Filter state
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [filterYear, setFilterYear] = useState<string>('');

  // Bike's fuel entries only
  const bikeFuelEntries = useMemo(
    () => fuelEntries.filter((e) => e.bikeId === activeBikeId),
    [fuelEntries, activeBikeId],
  );

  // Computed entries with mileage & km covered
  const entriesWithMileage = useMemo(() => {
    const withM = calculateMileage(bikeFuelEntries);
    return withM.map((entry, idx) => ({
      ...entry,
      kmCovered: idx > 0 ? Math.max(0, entry.odometer - withM[idx - 1].odometer) : 0,
    }));
  }, [bikeFuelEntries]);

  // ── Dashboard metrics ──────────────────────────────────
  const avgMileage = useMemo(() => getAverageMileage(entriesWithMileage), [entriesWithMileage]);

  const latestMileage = useMemo(() => {
    const withM = entriesWithMileage.filter((e) => e.calculatedMileage != null && e.calculatedMileage > 0);
    return withM.length > 0 ? withM[withM.length - 1].calculatedMileage! : 0;
  }, [entriesWithMileage]);

  const bikePerformance = useMemo(
    () => getBikePerformance(latestMileage, avgMileage),
    [latestMileage, avgMileage],
  );

  const thisMonthFuel = useMemo(
    () => filterThisMonth(bikeFuelEntries),
    [bikeFuelEntries],
  );

  const fuelSpendingThisMonth = useMemo(
    () => thisMonthFuel.reduce((sum, e) => sum + e.totalAmount, 0),
    [thisMonthFuel],
  );

  const totalLitres = useMemo(
    () => bikeFuelEntries.reduce((sum, e) => sum + e.litres, 0),
    [bikeFuelEntries],
  );

  const avgFuelPrice = useMemo(() => {
    if (bikeFuelEntries.length === 0) return 0;
    return bikeFuelEntries.reduce((sum, e) => sum + e.pricePerLitre, 0) / bikeFuelEntries.length;
  }, [bikeFuelEntries]);

  const totalDistanceTravelled = useMemo(() => {
    if (bikeFuelEntries.length < 2) return 0;
    const sorted = [...bikeFuelEntries].sort((a, b) => a.odometer - b.odometer);
    return sorted[sorted.length - 1].odometer - sorted[0].odometer;
  }, [bikeFuelEntries]);

  // ── Chart data ─────────────────────────────────────────
  const mileageTrendData = useMemo(() => {
    return entriesWithMileage
      .filter((e) => e.calculatedMileage != null && e.calculatedMileage > 0)
      .map((e) => ({
        date: formatDate(e.date),
        mileage: e.calculatedMileage,
      }));
  }, [entriesWithMileage]);

  const monthlyExpenseData = useMemo(() => {
    const bikeExpenses = expenses.filter((e) => e.bikeId === activeBikeId && e.category === 'fuel');
    return getMonthlyStats(bikeExpenses, [], bikeFuelEntries, 6).map((s) => ({
      month: s.month,
      fuel: s.fuel,
    }));
  }, [expenses, bikeFuelEntries, activeBikeId]);

  // ── Filtered table entries ─────────────────────────────
  const filteredEntries = useMemo(() => {
    let entries = [...entriesWithMileage].sort(
      (a, b) => (a.date < b.date ? 1 : -1), // newest first
    );
    if (filterMonth && filterYear) {
      entries = filterByMonth(entries, Number(filterMonth), Number(filterYear));
    } else if (filterYear) {
      entries = entries.filter((e) => e.date.startsWith(filterYear));
    } else if (filterMonth) {
      entries = entries.filter((e) => {
        const m = new Date(e.date).getMonth() + 1;
        return String(m) === filterMonth;
      });
    }
    return entries;
  }, [entriesWithMileage, filterMonth, filterYear]);

  const hasFilters = filterMonth !== '' || filterYear !== '';

  const clearFilters = () => {
    setFilterMonth('');
    setFilterYear('');
  };

  const openAdd = () => {
    setEditEntry(null);
    setModalOpen(true);
  };

  const openEdit = (entry: FuelEntry) => {
    setEditEntry(entry);
    setModalOpen(true);
  };

  const handleDelete = async () => {
    if (deleteId) {
      try { await deleteFuelEntry(deleteId); } catch (error) { console.error(error); toast.error('Could not delete fuel entry. Check the backend connection.'); return; }
      toast.success('Fuel entry deleted');
      setDeleteId(null);
    }
  };

  return (
    <div className="page-container space-y-8">
      {/* ── Page Header ───────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="page-title flex items-center gap-2">
              <Fuel size={22} className="text-accent-primary" />
              Fuel &amp; Mileage
            </h1>
            <Badge variant={bikePerformance.variant}>
              Performance: {bikePerformance.label}
            </Badge>
          </div>
          <p className="text-sm text-text-secondary mt-1">
            {bikePerformance.summary}
          </p>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={openAdd}>
          Log Fill-up
        </Button>
      </div>

      {/* ── Quick 2-Field Fuel Fill ───────────────────── */}
      <div className="card border-accent-primary/30">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-text-primary">Quick Fuel Entry</h2>
          <p className="text-xs text-text-secondary">Enter only fill amount &amp; current km — date, litres, mileage &amp; performance are auto-calculated</p>
        </div>
        <QuickFuelForm bikeId={activeBikeId} compact />
      </div>

      {/* ── Metric Cards ─────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricCard
          label="Avg Mileage"
          value={avgMileage > 0 ? `${formatNumber(avgMileage)} km/L` : '—'}
          icon={<Gauge size={15} />}
          color="green"
          sub="All-time average"
        />
        <MetricCard
          label="Latest Mileage"
          value={latestMileage > 0 ? `${formatNumber(latestMileage)} km/L` : '—'}
          icon={<TrendingUp size={15} />}
          color="blue"
          sub="Last full tank"
        />
        <MetricCard
          label="Fuel This Month"
          value={formatCurrency(fuelSpendingThisMonth)}
          icon={<IndianRupee size={15} />}
          color="yellow"
          sub={`${thisMonthFuel.length} fill-ups`}
        />
        <MetricCard
          label="Total Litres"
          value={`${formatNumber(totalLitres, 1)} L`}
          icon={<Droplets size={15} />}
          color="blue"
          sub="All time"
        />
        <MetricCard
          label="Avg Fuel Price"
          value={avgFuelPrice > 0 ? `${formatCurrency(avgFuelPrice)}/L` : '—'}
          icon={<IndianRupee size={15} />}
          color="default"
          sub="Per litre average"
        />
        <MetricCard
          label="Total Distance"
          value={totalDistanceTravelled > 0 ? `${formatNumber(totalDistanceTravelled, 0)} km` : '—'}
          icon={<Route size={15} />}
          color="green"
          sub="From fuel logs"
        />
      </div>

      {/* ── Charts ───────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Mileage Trend */}
        <div className="card">
          <SectionHeader title="Mileage Trend (km/L)" className="mb-5" />
          {mileageTrendData.length < 2 ? (
            <div className="flex flex-col items-center justify-center h-48 text-text-secondary">
              <TrendingUp size={32} className="opacity-30 mb-2" />
              <p className="text-sm">Not enough data yet — log full tank fill-ups to see mileage trends.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={mileageTrendData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="mileageGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D59A55" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#D59A55" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#323743" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  axisLine={false}
                  tickLine={false}
                  unit=" km/L"
                  width={60}
                />
                <Tooltip content={<MileageTip />} />
                <Area
                  type="monotone"
                  dataKey="mileage"
                  stroke="#D59A55"
                  strokeWidth={2}
                  fill="url(#mileageGrad)"
                  dot={{ r: 3, fill: '#D59A55', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#D59A55' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Monthly Fuel Expense */}
        <div className="card">
          <SectionHeader title="Monthly Fuel Expense (₹)" className="mb-5" />
          {monthlyExpenseData.every((d) => d.fuel === 0) ? (
            <div className="flex flex-col items-center justify-center h-48 text-text-secondary">
              <Fuel size={32} className="opacity-30 mb-2" />
              <p className="text-sm">No expense data to display for the last 6 months.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyExpenseData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#323743" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  axisLine={false}
                  tickLine={false}
                  width={55}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip content={<ExpenseTip />} />
                <Bar
                  dataKey="fuel"
                  fill="#AAB5BF"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Fuel History ─────────────────────────────── */}
      <div className="card">
        {/* Header + Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <h2 className="section-title">Fuel History</h2>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Month filter */}
            <div className="relative">
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="form-input text-sm py-1.5 pr-8 appearance-none"
              >
                <option value="">All Months</option>
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
              <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
            </div>
            {/* Year filter */}
            <div className="relative">
              <select
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className="form-input text-sm py-1.5 pr-8 appearance-none"
              >
                <option value="">All Years</option>
                {getYearOptions().map((y) => (
                  <option key={y.value} value={y.value}>{y.label}</option>
                ))}
              </select>
              <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
            </div>
            {/* Clear filters */}
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                icon={<X size={13} />}
                onClick={clearFilters}
              >
                Clear
              </Button>
            )}
            <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={openAdd}>
              Add
            </Button>
          </div>
        </div>

        {/* Table */}
        {filteredEntries.length === 0 ? (
          <EmptyState
            icon={<Fuel size={40} />}
            title={hasFilters ? 'No entries for selected period' : 'No fuel entries yet'}
            description={
              hasFilters
                ? 'Try adjusting or clearing your filters.'
                : 'Start logging your fill-ups to track mileage and spending.'
            }
            action={
              !hasFilters ? (
                <Button variant="primary" icon={<Plus size={15} />} onClick={openAdd}>
                  Log First Fill-up
                </Button>
              ) : (
                <Button variant="ghost" size="sm" icon={<X size={13} />} onClick={clearFilters}>
                  Clear Filters
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {['Date', 'Odometer', 'KM Covered', 'Litres', '₹/L', 'Amount', 'Mileage', 'Tank', 'Actions'].map(
                    (h) => (
                      <th
                        key={h}
                        className="text-left text-xs font-medium text-text-secondary pb-3 px-2 whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-bg-elevated/50 transition-colors group"
                  >
                    <td className="py-3 px-2 text-text-primary whitespace-nowrap">
                      {formatDate(entry.date)}
                    </td>
                    <td className="py-3 px-2 text-text-primary tabular-nums">
                      {entry.odometer.toLocaleString('en-IN')} km
                    </td>
                    <td className="py-3 px-2 text-accent-secondary tabular-nums whitespace-nowrap">
                      {entry.kmCovered > 0 ? `+${entry.kmCovered.toLocaleString('en-IN')} km` : '—'}
                    </td>
                    <td className="py-3 px-2 text-text-primary tabular-nums">
                      {formatNumber(entry.litres, 2)} L
                    </td>
                    <td className="py-3 px-2 text-text-secondary tabular-nums">
                      {formatCurrency(entry.pricePerLitre)}
                    </td>
                    <td className="py-3 px-2 text-text-primary font-medium tabular-nums">
                      {formatCurrency(entry.totalAmount)}
                    </td>
                    <td className="py-3 px-2 tabular-nums">
                      {entry.calculatedMileage != null && entry.calculatedMileage > 0 ? (
                        <span className="text-accent-primary font-semibold">
                          {formatNumber(entry.calculatedMileage, 1)} km/L
                        </span>
                      ) : (
                        <span className="text-text-secondary">—</span>
                      )}
                    </td>
                    <td className="py-3 px-2">
                      {entry.isFullTank ? (
                        <Badge variant="success">Full</Badge>
                      ) : (
                        <Badge variant="warning">Partial</Badge>
                      )}
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => openEdit(entry)}
                          className="p-1.5 rounded-lg hover:bg-bg-panel text-text-secondary hover:text-accent-secondary transition-colors"
                          title="Edit entry"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => setDeleteId(entry.id)}
                          className="p-1.5 rounded-lg hover:bg-bg-panel text-text-secondary hover:text-danger transition-colors"
                          title="Delete entry"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer summary */}
        {filteredEntries.length > 0 && (
          <div className="flex flex-wrap gap-4 mt-5 pt-4 border-t border-border text-xs text-text-secondary">
            <span>
              <span className="font-medium text-text-primary">{filteredEntries.length}</span> entries
            </span>
            <span>
              Total:{' '}
              <span className="font-medium text-text-primary">
                {formatCurrency(filteredEntries.reduce((s, e) => s + e.totalAmount, 0))}
              </span>
            </span>
            <span>
              Litres:{' '}
              <span className="font-medium text-text-primary">
                {formatNumber(filteredEntries.reduce((s, e) => s + e.litres, 0), 1)} L
              </span>
            </span>
            {getAverageMileage(filteredEntries) > 0 && (
              <span>
                Avg Mileage:{' '}
                <span className="font-medium text-accent-primary">
                  {formatNumber(getAverageMileage(filteredEntries), 1)} km/L
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* ── Add / Edit Modal ─────────────────────────── */}
      {editEntry ? (
        <FuelModal
          open={modalOpen}
          onClose={() => { setModalOpen(false); setEditEntry(null); }}
          bikeId={activeBikeId}
          editEntry={editEntry}
        />
      ) : (
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Quick Fuel Fill"
          size="md"
        >
          <QuickFuelForm
            bikeId={activeBikeId}
            onDone={() => setModalOpen(false)}
          />
        </Modal>
      )}

      {/* ── Delete Confirm ───────────────────────────── */}
      <ConfirmDialog
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Fuel Entry"
        message="Are you sure you want to delete this fuel entry? This action cannot be undone and will also remove the associated expense record."
        confirmLabel="Delete"
        confirmVariant="danger"
      />
    </div>
  );
};

export default FuelPage;
