import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import {
  Fuel, Route, Wallet, Wrench, FileText, TrendingUp,
  Gauge, IndianRupee, Clock, Bike, ArrowUpRight, Upload, X, Paperclip,
} from 'lucide-react';
import { format } from 'date-fns';

import { useStore } from '../store/useStore';
import { QuickFuelForm } from '../components/QuickFuelForm';
import bikeHero from '../assets/download (2).jpg';
import {
  MetricCard, Button, Modal, Badge, EmptyState,
  FormField, Input, Select, ReminderStatusBadge, SectionHeader,
} from '../components/ui';
import {
  formatCurrency, formatDate, formatNumber,
  filterThisMonth, sumExpenses, totalDistance,
  getAverageMileage, costPerKm, calculateMileage,
  getReminderStatus, getBikePerformance, expenseCategoryLabel,
  maintenanceCategoryLabel, rideTypeLabel,
} from '../utils/calculations';
import { readDocumentFile, getDocumentFileKind } from '../utils/documentFiles';
import type { ExpenseCategory, MaintenanceCategory, RideType, DocumentType } from '../types';

// ─────────────────────────────────────────────────────────
// Zod Schemas
// ─────────────────────────────────────────────────────────
const today = () => format(new Date(), 'yyyy-MM-dd');

const rideSchema = z.object({
  date: z.string().min(1, 'Date required'),
  startOdometer: z.coerce.number().nonnegative(),
  endOdometer: z.coerce.number().positive('Must be > 0'),
  distance: z.coerce.number(),
  rideType: z.string().min(1, 'Select ride type'),
  purpose: z.string().optional(),
  notes: z.string().optional(),
}).refine(d => d.endOdometer > d.startOdometer, {
  message: 'End odometer must be greater than start',
  path: ['endOdometer'],
});

const expenseSchema = z.object({
  date: z.string().min(1, 'Date required'),
  category: z.string().min(1, 'Select category'),
  amount: z.coerce.number().positive('Must be > 0'),
  description: z.string().min(1, 'Description required'),
  vendor: z.string().optional(),
  odometer: z.coerce.number().optional(),
  notes: z.string().optional(),
});

const maintenanceSchema = z.object({
  date: z.string().min(1, 'Date required'),
  odometer: z.coerce.number().positive('Must be > 0'),
  category: z.string().min(1, 'Select category'),
  title: z.string().min(1, 'Title required'),
  cost: z.coerce.number().nonnegative(),
  serviceCentre: z.string().optional(),
  description: z.string().optional(),
  nextDueDate: z.string().optional(),
  nextDueOdometer: z.coerce.number().optional(),
});

const documentSchema = z.object({
  documentType: z.string().min(1, 'Select document type'),
  documentName: z.string().min(1, 'Name required'),
  issueDate: z.string().optional(),
  expiryDate: z.string().optional(),
  documentNumber: z.string().optional(),
  filePath: z.string().optional(),
  notes: z.string().optional(),
});

type RideForm = z.infer<typeof rideSchema>;
type ExpenseForm = z.infer<typeof expenseSchema>;
type MaintenanceForm = z.infer<typeof maintenanceSchema>;
type DocumentForm = z.infer<typeof documentSchema>;

type ModalType = 'fuel' | 'ride' | 'expense' | 'maintenance' | 'document' | null;

// ─────────────────────────────────────────────────────────
// Modal sub-forms
// ─────────────────────────────────────────────────────────
const expenseCategoryOptions = Object.entries(expenseCategoryLabel).map(([v, l]) => ({ value: v, label: l }));
const maintenanceCategoryOptions = Object.entries(maintenanceCategoryLabel).map(([v, l]) => ({ value: v, label: l }));
const rideTypeOptions = Object.entries(rideTypeLabel).map(([v, l]) => ({ value: v, label: l }));
const documentTypeOptions: { value: string; label: string }[] = [
  { value: 'insurance', label: 'Insurance' },
  { value: 'puc', label: 'PUC' },
  { value: 'rc', label: 'RC (Registration)' },
  { value: 'driving_licence', label: 'Driving Licence' },
  { value: 'other', label: 'Other' },
];

// ── Log Ride Form ──────────────────────────────────────────
function LogRideForm({ bikeId, onDone }: { bikeId: string; onDone: () => void }) {
  const addRide = useStore(s => s.addRide);
  const bike = useStore(s => s.bikes.find(b => b.id === bikeId));
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<RideForm>({
    resolver: zodResolver(rideSchema) as any,
    defaultValues: { date: today(), startOdometer: bike?.currentOdometer ?? 0, rideType: 'daily_commute' },
  });

  const startOdo = watch('startOdometer');
  const endOdo = watch('endOdometer');
  useEffect(() => {
    if (endOdo > startOdo) setValue('distance', endOdo - startOdo);
  }, [startOdo, endOdo, setValue]);

  const onSubmit = (data: RideForm) => {
    addRide({ ...data, bikeId, rideType: data.rideType as RideType, distance: data.endOdometer - data.startOdometer });
    toast.success('Ride logged!');
    onDone();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Date" required error={errors.date?.message}>
          <Input type="date" {...register('date')} />
        </FormField>
        <FormField label="Ride Type" required error={errors.rideType?.message}>
          <Select options={rideTypeOptions} {...register('rideType')} />
        </FormField>
        <FormField label="Start Odometer (km)" required error={errors.startOdometer?.message}>
          <Input type="number" step="0.1" {...register('startOdometer')} />
        </FormField>
        <FormField label="End Odometer (km)" required error={errors.endOdometer?.message}>
          <Input type="number" step="0.1" {...register('endOdometer')} />
        </FormField>
      </div>
      <FormField label="Distance (auto-calculated)" error={errors.distance?.message}>
        <Input type="number" readOnly className="opacity-70 cursor-not-allowed" {...register('distance')} suffix="km" />
      </FormField>
      <FormField label="Purpose" error={errors.purpose?.message}>
        <Input type="text" placeholder="Optional" {...register('purpose')} />
      </FormField>
      <FormField label="Notes" error={errors.notes?.message}>
        <Input type="text" placeholder="Optional" {...register('notes')} />
      </FormField>
      <div className="flex gap-3 justify-end pt-2">
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" loading={isSubmitting} icon={<Route size={15} />}>Log Ride</Button>
      </div>
    </form>
  );
}

// ── Add Expense Form ───────────────────────────────────────
function AddExpenseForm({ bikeId, onDone }: { bikeId: string; onDone: () => void }) {
  const addExpense = useStore(s => s.addExpense);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ExpenseForm>({
    resolver: zodResolver(expenseSchema) as any,
    defaultValues: { date: today(), category: 'fuel' },
  });

  const onSubmit = async (data: ExpenseForm) => {
    try { await addExpense({ ...data, bikeId, category: data.category as ExpenseCategory, odometer: data.odometer || undefined }); }
    catch (error) { console.error(error); toast.error('Could not save expense. Check the backend connection.'); return; }
    toast.success('Expense added!');
    onDone();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Date" required error={errors.date?.message}>
          <Input type="date" {...register('date')} />
        </FormField>
        <FormField label="Category" required error={errors.category?.message}>
          <Select options={expenseCategoryOptions} {...register('category')} />
        </FormField>
        <FormField label="Amount" required error={errors.amount?.message}>
          <Input type="number" step="0.01" prefix="₹" {...register('amount')} />
        </FormField>
        <FormField label="Odometer (km)" error={errors.odometer?.message}>
          <Input type="number" step="0.1" placeholder="Optional" {...register('odometer')} />
        </FormField>
      </div>
      <FormField label="Description" required error={errors.description?.message}>
        <Input type="text" {...register('description')} />
      </FormField>
      <FormField label="Vendor" error={errors.vendor?.message}>
        <Input type="text" placeholder="Optional" {...register('vendor')} />
      </FormField>
      <FormField label="Notes" error={errors.notes?.message}>
        <Input type="text" placeholder="Optional" {...register('notes')} />
      </FormField>
      <div className="flex gap-3 justify-end pt-2">
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" loading={isSubmitting} icon={<Wallet size={15} />}>Add Expense</Button>
      </div>
    </form>
  );
}

// ── Log Maintenance Form ───────────────────────────────────
function LogMaintenanceForm({ bikeId, onDone }: { bikeId: string; onDone: () => void }) {
  const addMaintenanceRecord = useStore(s => s.addMaintenanceRecord);
  const bike = useStore(s => s.bikes.find(b => b.id === bikeId));
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<MaintenanceForm>({
    resolver: zodResolver(maintenanceSchema) as any,
    defaultValues: { date: today(), odometer: bike?.currentOdometer ?? 0, category: 'general_service' },
  });

  const onSubmit = async (data: MaintenanceForm) => {
    try { await addMaintenanceRecord({
      ...data,
      bikeId,
      category: data.category as MaintenanceCategory,
      nextDueDate: data.nextDueDate || undefined,
      nextDueOdometer: data.nextDueOdometer || undefined,
    }); } catch (error) { console.error(error); toast.error('Could not save maintenance record. Check the backend connection.'); return; }
    toast.success('Maintenance logged!');
    onDone();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Date" required error={errors.date?.message}>
          <Input type="date" {...register('date')} />
        </FormField>
        <FormField label="Category" required error={errors.category?.message}>
          <Select options={maintenanceCategoryOptions} {...register('category')} />
        </FormField>
        <FormField label="Odometer (km)" required error={errors.odometer?.message}>
          <Input type="number" step="0.1" {...register('odometer')} />
        </FormField>
        <FormField label="Cost" required error={errors.cost?.message}>
          <Input type="number" step="0.01" prefix="₹" {...register('cost')} />
        </FormField>
      </div>
      <FormField label="Title" required error={errors.title?.message}>
        <Input type="text" {...register('title')} />
      </FormField>
      <FormField label="Service Centre" error={errors.serviceCentre?.message}>
        <Input type="text" placeholder="Optional" {...register('serviceCentre')} />
      </FormField>
      <FormField label="Description" error={errors.description?.message}>
        <Input type="text" placeholder="Optional" {...register('description')} />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Next Due Date" error={errors.nextDueDate?.message}>
          <Input type="date" {...register('nextDueDate')} />
        </FormField>
        <FormField label="Next Due Odometer" error={errors.nextDueOdometer?.message}>
          <Input type="number" step="0.1" placeholder="km" {...register('nextDueOdometer')} />
        </FormField>
      </div>
      <div className="flex gap-3 justify-end pt-2">
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" loading={isSubmitting} icon={<Wrench size={15} />}>Log Maintenance</Button>
      </div>
    </form>
  );
}

// ── Add Document Form ──────────────────────────────────────
function AddDocumentForm({ bikeId, onDone }: { bikeId: string; onDone: () => void }) {
  const addDocument = useStore(s => s.addDocument);
  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<DocumentForm>({
    resolver: zodResolver(documentSchema),
    defaultValues: { documentType: 'insurance', issueDate: today(), filePath: '' },
  });

  const attachedFilePath = watch('filePath');
  const attachedFileKind = getDocumentFileKind(attachedFilePath);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readDocumentFile(file);
      setValue('filePath', dataUrl, { shouldDirty: true });
      toast.success(`Attached ${file.name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not attach file');
    }
  };

  const onSubmit = async (data: DocumentForm) => {
    try {
      await addDocument({ ...data, bikeId, documentType: data.documentType as DocumentType });
      toast.success('Document saved!');
      onDone();
    } catch (error) {
      console.error('Failed to save document', error);
      toast.error('Could not save document. Check that the backend is running.');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Document Type" required error={errors.documentType?.message}>
          <Select options={documentTypeOptions} {...register('documentType')} />
        </FormField>
        <FormField label="Document Name" required error={errors.documentName?.message}>
          <Input type="text" placeholder="e.g. RC / PUC / Insurance" {...register('documentName')} />
        </FormField>
        <FormField label="Issue Date" error={errors.issueDate?.message}>
          <Input type="date" {...register('issueDate')} />
        </FormField>
        <FormField label="Expiry Date" error={errors.expiryDate?.message}>
          <Input type="date" {...register('expiryDate')} />
        </FormField>
      </div>
      <FormField label="Document Number" error={errors.documentNumber?.message}>
        <Input type="text" placeholder="Optional" {...register('documentNumber')} />
      </FormField>
      <FormField label="Digital Copy (PDF / Image, max 5MB)">
        <div className="space-y-2">
          <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-bg-elevated border border-border cursor-pointer hover:border-accent-primary transition-colors text-xs text-text-secondary">
            <Upload size={14} />
            <span>{attachedFilePath ? 'Replace attached file' : 'Choose PDF or image to attach'}</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          {attachedFilePath && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-bg-elevated border border-border text-xs">
              <div className="flex items-center gap-2 text-text-primary">
                <Paperclip size={13} className="text-accent-primary" />
                <span>{attachedFileKind === 'pdf' ? 'PDF attached' : attachedFileKind === 'image' ? 'Image attached' : 'File attached'}</span>
              </div>
              <button
                type="button"
                onClick={() => setValue('filePath', '', { shouldDirty: true })}
                className="text-text-secondary hover:text-danger"
                title="Remove attachment"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>
      </FormField>
      <FormField label="Notes" error={errors.notes?.message}>
        <Input type="text" placeholder="Optional" {...register('notes')} />
      </FormField>
      <div className="flex gap-3 justify-end pt-2">
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" loading={isSubmitting} icon={<FileText size={15} />}>Save Document</Button>
      </div>
    </form>
  );
}

// ─────────────────────────────────────────────────────────
// Main Dashboard
// ─────────────────────────────────────────────────────────
export default function Dashboard() {
  const navigate = useNavigate();
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const closeModal = () => setActiveModal(null);

  const {
    bikes, activeBikeId, fuelEntries, rides, expenses,
    maintenanceRecords, reminders,
  } = useStore();

  const bike = bikes.find(b => b.id === activeBikeId) ?? bikes[0];

  // Filter to active bike
  const bikeFuel = fuelEntries.filter(f => f.bikeId === bike?.id);
  const bikeRides = rides.filter(r => r.bikeId === bike?.id);
  const bikeExpenses = expenses.filter(e => e.bikeId === bike?.id);
  const bikeReminders = reminders.filter(r => r.bikeId === bike?.id);

  // This month
  const monthRides = filterThisMonth(bikeRides);
  const monthExpenses = filterThisMonth(bikeExpenses);

  // Metrics
  const totalExpensesMonth = sumExpenses(monthExpenses);
  const totalDistanceMonth = totalDistance(monthRides);
  const fuelWithMileage = calculateMileage(bikeFuel);
  const avgMileage = getAverageMileage(fuelWithMileage);
  const latestMileageEntry = fuelWithMileage.filter(f => (f.calculatedMileage ?? 0) > 0).slice(-1)[0];
  const bikePerformance = getBikePerformance(latestMileageEntry?.calculatedMileage ?? 0, avgMileage);
  const cpkm = costPerKm(monthExpenses, monthRides);
  const fuelExpMonth = sumExpenses(monthExpenses.filter(e => e.category === 'fuel'));
  const maintExpMonth = sumExpenses(monthExpenses.filter(e => ['servicing', 'repairs', 'spare_parts', 'engine_oil'].includes(e.category)));

  // Recent activity — last 5 items sorted by createdAt desc
  type ActivityItem = {
    id: string; type: string; label: string; sub: string; date: string; icon: React.ReactNode;
  };
  const recentActivity: ActivityItem[] = [
    ...bikeFuel.slice(-10).map(f => ({
      id: f.id, type: 'fuel', date: f.date,
      label: `Fuel — ${formatNumber(f.litres)}L @ ₹${f.pricePerLitre}/L`,
      sub: formatCurrency(f.totalAmount),
      icon: <Fuel size={14} className="text-accent-primary" />,
    })),
    ...bikeRides.slice(-10).map(r => ({
      id: r.id, type: 'ride', date: r.date,
      label: `Ride — ${rideTypeLabel[r.rideType] ?? r.rideType}`,
      sub: `${formatNumber(r.distance)} km`,
      icon: <Route size={14} className="text-accent-secondary" />,
    })),
    ...bikeExpenses.filter(e => e.category !== 'fuel').slice(-10).map(e => ({
      id: e.id, type: 'expense', date: e.date,
      label: `${expenseCategoryLabel[e.category] ?? e.category} — ${e.description}`,
      sub: formatCurrency(e.amount),
      icon: <Wallet size={14} className="text-warn" />,
    })),
    ...maintenanceRecords.filter(m => m.bikeId === bike?.id).slice(-10).map(m => ({
      id: m.id, type: 'maintenance', date: m.date,
      label: `${maintenanceCategoryLabel[m.category] ?? m.category} — ${m.title}`,
      sub: formatCurrency(m.cost),
      icon: <Wrench size={14} className="text-danger" />,
    })),
  ]
    .sort((a, b) => (a.date > b.date ? -1 : 1))
    .slice(0, 5);

  // Reminders with live status
  const sortedReminders = bikeReminders
    .map(r => ({ ...r, liveStatus: getReminderStatus(r, bike?.currentOdometer ?? 0) }))
    .filter(r => r.liveStatus !== 'completed')
    .sort((a, b) => {
      const order: Record<string, number> = { overdue: 0, due_soon: 1, upcoming: 2, completed: 3 };
      return (order[a.liveStatus] ?? 3) - (order[b.liveStatus] ?? 3);
    })
    .slice(0, 5);

  if (!bike) {
    return (
      <div className="page-container">
        <EmptyState
          icon={<Bike size={48} />}
          title="Welcome to Unicash"
          description="Your digital garage is empty. Add your motorcycle to start tracking fuel, mileage, rides, maintenance, and expenses."
          action={
            <Button onClick={() => navigate('/bike-profile')} icon={<Bike size={16} />}>
              Add Your Motorcycle
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="page-container space-y-6">
      {/* ── Hero Garage Cockpit ───────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Motorcycle Hero Stage */}
        <div className="xl:col-span-7 min-h-[300px] sm:min-h-[390px] relative overflow-hidden rounded-[28px] border border-border bg-[#08090a] shadow-2xl shadow-black/30 group">
          <img
            src={bike.imageUrl || bikeHero}
            alt={`${bike.name} motorcycle`}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-90 transition-transform duration-700 group-hover:scale-[1.025]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#090a0c]/90 via-[#090a0c]/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090a0c]/85 via-transparent to-[#090a0c]/15" />
          <div className="absolute inset-x-5 top-5 flex items-center justify-between sm:inset-x-7 sm:top-7">
            <span className="rounded-full border border-white/10 bg-black/35 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/75 backdrop-blur-md">
              Your garage
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/documents')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-[11px] font-medium text-white/85 backdrop-blur-md transition hover:border-accent-primary/60 hover:text-accent-primary"
              >
                <FileText size={12} /> Digital Docs
              </button>
              <button
                type="button"
                onClick={() => navigate('/bike-profile')}
                aria-label="Open bike profile"
                className="rounded-full border border-white/15 bg-black/35 p-2.5 text-white/80 backdrop-blur-md transition hover:border-accent-primary/60 hover:text-accent-primary"
              >
                <ArrowUpRight size={17} />
              </button>
            </div>
          </div>
          <div className="absolute bottom-6 left-5 max-w-[70%] sm:bottom-8 sm:left-7">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-accent-primary">{bike.manufacturer} · {bike.engineCapacity || 150} cc</p>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{bike.name}</h1>
            <p className="mt-1 text-sm text-white/65">{bike.manufacturer} {bike.model}{bike.variant ? ` · ${bike.variant}` : ''}</p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs font-medium text-white/80 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-primary shadow-[0_0_12px_#d59a55]" />
              {bike.registrationNumber}
            </div>
          </div>
        </div>

        {/* Right: Vehicle Telemetry & 2-Step Quick Fuel Cockpit */}
        <div className="xl:col-span-5 rounded-2xl bg-bg-panel border border-border p-5 flex flex-col justify-between gap-5">
          {/* Bike Identity Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-text-primary leading-tight truncate">
                  {bike.name}
                </h1>
                <Badge variant={bikePerformance.variant}>{bikePerformance.label}</Badge>
              </div>
              <p className="text-xs text-text-secondary mt-0.5">
                {bike.manufacturer} · {bike.model}{bike.variant ? ` (${bike.variant})` : ''}
                {bike.engineCapacity ? ` · ${bike.engineCapacity} CC` : ''}
              </p>
              <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-0.5 rounded-md bg-bg-elevated border border-border text-[11px] font-mono tracking-wider text-text-primary">
                {bike.registrationNumber}
              </div>
            </div>

            <div className="text-right flex-shrink-0">
              <div className="text-2xl font-extrabold text-accent-primary tabular-nums tracking-tight">
                {formatNumber(bike.currentOdometer, 0)}
              </div>
              <div className="text-[11px] text-text-secondary uppercase tracking-wider">km odometer</div>
            </div>
          </div>

          {/* Live Efficiency Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-bg-elevated/80 border border-border/80 px-3 py-2.5">
              <div className="text-[10px] text-text-secondary uppercase tracking-wider">Avg Mileage</div>
              <div className="text-sm font-bold text-accent-primary mt-0.5 tabular-nums">
                {avgMileage > 0 ? `${formatNumber(avgMileage)} km/L` : '—'}
              </div>
            </div>
            <div className="rounded-xl bg-bg-elevated/80 border border-border/80 px-3 py-2.5">
              <div className="text-[10px] text-text-secondary uppercase tracking-wider">Latest Fill</div>
              <div className="text-sm font-bold text-accent-secondary mt-0.5 tabular-nums">
                {latestMileageEntry?.calculatedMileage ? `${formatNumber(latestMileageEntry.calculatedMileage)} km/L` : '—'}
              </div>
            </div>
            <div className="rounded-xl bg-bg-elevated/80 border border-border/80 px-3 py-2.5">
              <div className="text-[10px] text-text-secondary uppercase tracking-wider">Cost / KM</div>
              <div className="text-sm font-bold text-warn mt-0.5 tabular-nums">
                {cpkm > 0 ? formatCurrency(cpkm) : '—'}
              </div>
            </div>
          </div>

          {/* Embedded 2-Field Quick Fuel Entry */}
          <div className="rounded-xl bg-bg-secondary/70 border border-accent-primary/25 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-accent-primary/15 text-accent-primary">
                  <Fuel size={14} />
                </div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-primary">
                  Quick Fuel Fill
                </h2>
              </div>
              <span className="text-[11px] text-text-secondary">Amount + KM only</span>
            </div>
            <QuickFuelForm bikeId={bike.id} compact />
          </div>
        </div>
      </div>

      {/* ── Metric Cards ──────────────────────────────────── */}
      <div>
        <SectionHeader title="This Month" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <MetricCard
            label="Total Expenses"
            value={formatCurrency(totalExpensesMonth)}
            sub="this month"
            color="red"
            icon={<IndianRupee size={14} />}
          />
          <MetricCard
            label="Total Distance"
            value={`${formatNumber(totalDistanceMonth)} km`}
            sub="this month"
            color="blue"
            icon={<Route size={14} />}
          />
          <MetricCard
            label="Avg. Mileage"
            value={avgMileage > 0 ? `${formatNumber(avgMileage)} km/L` : '—'}
            sub="all time"
            color="green"
            icon={<Gauge size={14} />}
          />
          <MetricCard
            label="Cost per KM"
            value={cpkm > 0 ? formatCurrency(cpkm) : '—'}
            sub="this month"
            color="yellow"
            icon={<TrendingUp size={14} />}
          />
          <MetricCard
            label="Fuel Expenses"
            value={formatCurrency(fuelExpMonth)}
            sub="this month"
            color="default"
            icon={<Fuel size={14} />}
          />
          <MetricCard
            label="Maintenance"
            value={formatCurrency(maintExpMonth)}
            sub="this month"
            color="default"
            icon={<Wrench size={14} />}
          />
        </div>
      </div>

      {/* ── Quick Actions ─────────────────────────────────── */}
      <div>
        <SectionHeader title="Quick Actions" />
        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
          {[
            { label: 'Add Fuel', icon: <Fuel size={18} />, modal: 'fuel' as ModalType, color: 'text-accent-primary' },
            { label: 'Log Ride', icon: <Route size={18} />, modal: 'ride' as ModalType, color: 'text-accent-secondary' },
            { label: 'Add Expense', icon: <Wallet size={18} />, modal: 'expense' as ModalType, color: 'text-warn' },
            { label: 'Log Maintenance', icon: <Wrench size={18} />, modal: 'maintenance' as ModalType, color: 'text-danger' },
            { label: 'Add Document', icon: <FileText size={18} />, modal: 'document' as ModalType, color: 'text-text-secondary' },
          ].map(({ label, icon, modal, color }) => (
            <button
              key={modal}
              onClick={() => setActiveModal(modal)}
              className="flex-shrink-0 flex flex-col items-center gap-2 bg-bg-panel border border-border rounded-xl px-5 py-4 hover:border-accent-primary/40 hover:bg-bg-elevated transition-all group min-w-[100px]"
            >
              <span className={`${color} group-hover:scale-110 transition-transform`}>{icon}</span>
              <span className="text-xs text-text-secondary whitespace-nowrap">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Reminders + Recent Activity ───────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Reminders */}
        <div className="card">
          <SectionHeader title="Upcoming Reminders" />
          {sortedReminders.length === 0 ? (
            <EmptyState
              icon={<Clock size={36} />}
              title="No active reminders"
              description="Add reminders in the Maintenance section."
            />
          ) : (
            <ul className="space-y-3">
              {sortedReminders.map(r => (
                <li key={r.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-bg-elevated border border-border">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text-primary truncate">{r.title}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {r.dueDate && (
                        <span className="text-xs text-text-secondary">{formatDate(r.dueDate)}</span>
                      )}
                      {r.dueOdometer && (
                        <span className="text-xs text-text-secondary">@ {formatNumber(r.dueOdometer, 0)} km</span>
                      )}
                    </div>
                  </div>
                  <ReminderStatusBadge status={r.liveStatus} />
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Activity */}
        <div className="card">
          <SectionHeader title="Recent Activity" />
          {recentActivity.length === 0 ? (
            <EmptyState
              icon={<Clock size={36} />}
              title="No activity yet"
              description="Use the quick actions above to get started."
            />
          ) : (
            <ul className="space-y-3">
              {recentActivity.map(item => (
                <li key={`${item.type}-${item.id}`} className="flex items-center gap-3 p-3 rounded-lg bg-bg-elevated border border-border">
                  <div className="p-2 rounded-lg bg-bg-secondary flex-shrink-0">{item.icon}</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-text-primary truncate">{item.label}</p>
                    <p className="text-xs text-text-secondary">{formatDate(item.date)}</p>
                  </div>
                  <span className="text-sm font-semibold text-text-primary flex-shrink-0">{item.sub}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ── Modals ────────────────────────────────────────── */}
      <Modal open={activeModal === 'fuel'} onClose={closeModal} title="Quick Fuel Fill">
        <QuickFuelForm bikeId={bike.id} onDone={closeModal} />
      </Modal>
      <Modal open={activeModal === 'ride'} onClose={closeModal} title="Log Ride">
        <LogRideForm bikeId={bike.id} onDone={closeModal} />
      </Modal>
      <Modal open={activeModal === 'expense'} onClose={closeModal} title="Add Expense">
        <AddExpenseForm bikeId={bike.id} onDone={closeModal} />
      </Modal>
      <Modal open={activeModal === 'maintenance'} onClose={closeModal} title="Log Maintenance">
        <LogMaintenanceForm bikeId={bike.id} onDone={closeModal} />
      </Modal>
      <Modal open={activeModal === 'document'} onClose={closeModal} title="Add Document">
        <AddDocumentForm bikeId={bike.id} onDone={closeModal} />
      </Modal>
    </div>
  );
}
