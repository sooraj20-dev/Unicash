import React, { useState, useMemo } from 'react';
import { useStore } from '../store/useStore';
import {
  MetricCard, Button, Modal, ConfirmDialog, FormField, Input, Select,
  EmptyState, Badge,
} from '../components/ui';
import {
  formatDate, formatNumber,
  filterToday, filterThisWeek, filterThisMonth, filterThisYear,
  totalDistance, rideTypeLabel,
} from '../utils/calculations';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  Navigation, Calendar, MapPin, Pencil, Trash2, Plus, Search, TrendingUp, Route, Bike,
} from 'lucide-react';
import type { Ride, RideType } from '../types';

// ─── Schema ──────────────────────────────────────────────
const rideSchema = z.object({
  date: z.string().min(1, 'Date is required'),
  startOdometer: z.coerce.number().nonnegative(),
  endOdometer: z.coerce.number().nonnegative(),
  rideType: z.enum(['daily_commute', 'personal', 'long_trip', 'work', 'other']),
  purpose: z.string().optional(),
  startLocation: z.string().optional(),
  destination: z.string().optional(),
  notes: z.string().optional(),
}).refine((d) => d.endOdometer >= d.startOdometer, {
  message: 'End odometer must be ≥ start odometer',
  path: ['endOdometer'],
});

type RideFormValues = z.infer<typeof rideSchema>;

// ─── Ride type badge variant ──────────────────────────────
function rideTypeBadgeVariant(type: RideType) {
  const map: Record<RideType, 'info' | 'success' | 'warning' | 'danger' | 'muted'> = {
    daily_commute: 'info',
    personal: 'success',
    long_trip: 'warning',
    work: 'muted',
    other: 'muted',
  };
  return map[type] ?? 'muted';
}

// ─── Ride Form Modal ─────────────────────────────────────
interface RideModalProps {
  open: boolean;
  onClose: () => void;
  editRide?: Ride | null;
  bikeId: string;
}

const RideModal: React.FC<RideModalProps> = ({ open, onClose, editRide, bikeId }) => {
  const { addRide, updateRide } = useStore();

  const {
    register, handleSubmit, watch, reset,
    formState: { errors, isSubmitting },
  } = useForm<RideFormValues>({
    resolver: zodResolver(rideSchema) as any,
    defaultValues: editRide
      ? {
          date: editRide.date,
          startOdometer: editRide.startOdometer,
          endOdometer: editRide.endOdometer,
          rideType: editRide.rideType,
          purpose: editRide.purpose ?? '',
          startLocation: editRide.startLocation ?? '',
          destination: editRide.destination ?? '',
          notes: editRide.notes ?? '',
        }
      : {
          date: format(new Date(), 'yyyy-MM-dd'),
          startOdometer: 0,
          endOdometer: 0,
          rideType: 'daily_commute',
          purpose: '',
          startLocation: '',
          destination: '',
          notes: '',
        },
  });

  const startOdo = watch('startOdometer');
  const endOdo = watch('endOdometer');
  const distance = Math.max(0, (Number(endOdo) || 0) - (Number(startOdo) || 0));

  React.useEffect(() => {
    if (open) {
      reset(
        editRide
          ? {
              date: editRide.date,
              startOdometer: editRide.startOdometer,
              endOdometer: editRide.endOdometer,
              rideType: editRide.rideType,
              purpose: editRide.purpose ?? '',
              startLocation: editRide.startLocation ?? '',
              destination: editRide.destination ?? '',
              notes: editRide.notes ?? '',
            }
          : {
              date: format(new Date(), 'yyyy-MM-dd'),
              startOdometer: 0,
              endOdometer: 0,
              rideType: 'daily_commute',
              purpose: '',
              startLocation: '',
              destination: '',
              notes: '',
            }
      );
    }
  }, [open, editRide, reset]);

  const onSubmit = (data: RideFormValues) => {
    const payload = {
      bikeId,
      date: data.date,
      startOdometer: data.startOdometer,
      endOdometer: data.endOdometer,
      distance: data.endOdometer - data.startOdometer,
      rideType: data.rideType as RideType,
      purpose: data.purpose || undefined,
      startLocation: data.startLocation || undefined,
      destination: data.destination || undefined,
      notes: data.notes || undefined,
    };

    if (editRide) {
      updateRide(editRide.id, payload);
      toast.success('Ride updated');
    } else {
      addRide(payload);
      toast.success('Ride logged');
    }
    onClose();
  };

  const rideTypeOptions = Object.entries(rideTypeLabel).map(([v, l]) => ({ value: v, label: l }));

  return (
    <Modal open={open} onClose={onClose} title={editRide ? 'Edit Ride' : 'Log Ride'} size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Date" required error={errors.date?.message}>
            <Input type="date" {...register('date')} />
          </FormField>
          <FormField label="Ride Type" required error={errors.rideType?.message}>
            <Select options={rideTypeOptions} {...register('rideType')} />
          </FormField>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <FormField label="Start Odometer (km)" required error={errors.startOdometer?.message}>
            <Input type="number" suffix="km" {...register('startOdometer')} />
          </FormField>
          <FormField label="End Odometer (km)" required error={errors.endOdometer?.message}>
            <Input type="number" suffix="km" {...register('endOdometer')} />
          </FormField>
          <FormField label="Distance" hint="Auto-calculated">
            <div className="form-input bg-bg-secondary text-accent-primary font-semibold cursor-not-allowed">
              {formatNumber(distance)} km
            </div>
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Start Location" error={errors.startLocation?.message}>
            <Input type="text" placeholder="e.g. Home" {...register('startLocation')} />
          </FormField>
          <FormField label="Destination" error={errors.destination?.message}>
            <Input type="text" placeholder="e.g. Office" {...register('destination')} />
          </FormField>
        </div>

        <FormField label="Purpose" error={errors.purpose?.message}>
          <Input type="text" placeholder="e.g. Work commute, grocery run..." {...register('purpose')} />
        </FormField>

        <FormField label="Notes" error={errors.notes?.message}>
          <textarea className="form-input resize-none" rows={3} placeholder="Any additional notes..." {...register('notes')} />
        </FormField>

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting} icon={<Plus size={16} />}>
            {editRide ? 'Update Ride' : 'Log Ride'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ─── Main Page ───────────────────────────────────────────
const RidesPage: React.FC = () => {
  const { rides, activeBikeId } = useStore();
  const { deleteRide } = useStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editRide, setEditRide] = useState<Ride | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');

  const bikeRides = useMemo(
    () => [...rides.filter((r) => r.bikeId === activeBikeId)].sort((a, b) => b.date.localeCompare(a.date)),
    [rides, activeBikeId]
  );

  // Dashboard metrics
  const todayRides = filterToday(bikeRides);
  const weekRides = filterThisWeek(bikeRides);
  const monthRides = filterThisMonth(bikeRides);
  const yearRides = filterThisYear(bikeRides);

  const kmToday = totalDistance(todayRides);
  const kmWeek = totalDistance(weekRides);
  const kmMonth = totalDistance(monthRides);
  const kmYear = totalDistance(yearRides);
  const longestRide = bikeRides.reduce((max, r) => Math.max(max, r.distance), 0);
  const daysWithRides = new Set(yearRides.map((r) => r.date)).size;
  const avgDaily = daysWithRides > 0 ? yearRides.reduce((s, r) => s + r.distance, 0) / daysWithRides : 0;

  // Filtered list
  const filtered = useMemo(() => {
    let list = bikeRides;
    if (filterType) list = list.filter((r) => r.rideType === filterType);
    if (filterMonth) list = list.filter((r) => r.date.slice(5, 7) === filterMonth);
    if (filterYear) list = list.filter((r) => r.date.slice(0, 4) === filterYear);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (r) =>
          r.purpose?.toLowerCase().includes(q) ||
          r.startLocation?.toLowerCase().includes(q) ||
          r.destination?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [bikeRides, filterType, filterMonth, filterYear, search]);

  const availableYears = useMemo(() => {
    const years = [...new Set(bikeRides.map((r) => r.date.slice(0, 4)))].sort((a, b) => b.localeCompare(a));
    return years;
  }, [bikeRides]);

  const monthOptions = [
    { value: '01', label: 'January' }, { value: '02', label: 'February' },
    { value: '03', label: 'March' }, { value: '04', label: 'April' },
    { value: '05', label: 'May' }, { value: '06', label: 'June' },
    { value: '07', label: 'July' }, { value: '08', label: 'August' },
    { value: '09', label: 'September' }, { value: '10', label: 'October' },
    { value: '11', label: 'November' }, { value: '12', label: 'December' },
  ];

  const handleEdit = (ride: Ride) => {
    setEditRide(ride);
    setModalOpen(true);
  };

  const handleDelete = () => {
    if (deleteId) {
      deleteRide(deleteId);
      toast.success('Ride deleted');
      setDeleteId(null);
    }
  };

  const handleAdd = () => {
    setEditRide(null);
    setModalOpen(true);
  };

  return (
    <div className="page-container">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">Rides</h1>
          <p className="text-text-secondary text-sm mt-0.5">{bikeRides.length} rides logged</p>
        </div>
        <Button onClick={handleAdd} icon={<Plus size={16} />}>Log Ride</Button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        <MetricCard label="Today" value={`${formatNumber(kmToday)} km`} icon={<Navigation size={16} />} color="green" />
        <MetricCard label="This Week" value={`${formatNumber(kmWeek)} km`} icon={<Calendar size={16} />} color="blue" />
        <MetricCard label="This Month" value={`${formatNumber(kmMonth)} km`} icon={<Route size={16} />} color="blue" />
        <MetricCard label="This Year" value={`${formatNumber(kmYear)} km`} icon={<TrendingUp size={16} />} color="green" />
        <MetricCard label="Avg Daily" value={`${formatNumber(avgDaily)} km`} icon={<Bike size={16} />} color="default" sub="on riding days" />
        <MetricCard label="Longest Ride" value={`${formatNumber(longestRide)} km`} icon={<MapPin size={16} />} color="yellow" />
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
            <input
              className="form-input pl-9 w-full"
              placeholder="Search purpose, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="form-input min-w-[140px]"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="">All Types</option>
            {Object.entries(rideTypeLabel).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <select
            className="form-input min-w-[130px]"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
          >
            <option value="">All Months</option>
            {monthOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <select
            className="form-input min-w-[100px]"
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
          >
            <option value="">All Years</option>
            {availableYears.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          {(search || filterType || filterMonth || filterYear) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setSearch(''); setFilterType(''); setFilterMonth(''); setFilterYear(''); }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden p-0">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Navigation size={48} />}
            title="No rides found"
            description={bikeRides.length === 0 ? "Start logging your rides to track your distance." : "No rides match your filters."}
            action={bikeRides.length === 0 ? <Button onClick={handleAdd} icon={<Plus size={16} />}>Log First Ride</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="table-header">Date</th>
                  <th className="table-header">Start Odo</th>
                  <th className="table-header">End Odo</th>
                  <th className="table-header">Distance</th>
                  <th className="table-header">Type</th>
                  <th className="table-header">Purpose / Route</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ride) => (
                  <tr key={ride.id} className="table-row">
                    <td className="table-cell font-medium text-text-primary">{formatDate(ride.date)}</td>
                    <td className="table-cell text-text-secondary">{formatNumber(ride.startOdometer, 0)} km</td>
                    <td className="table-cell text-text-secondary">{formatNumber(ride.endOdometer, 0)} km</td>
                    <td className="table-cell">
                      <span className="font-semibold text-accent-primary">{formatNumber(ride.distance)} km</span>
                    </td>
                    <td className="table-cell">
                      <Badge variant={rideTypeBadgeVariant(ride.rideType)}>{rideTypeLabel[ride.rideType]}</Badge>
                    </td>
                    <td className="table-cell">
                      <div className="text-text-primary">{ride.purpose || '—'}</div>
                      {(ride.startLocation || ride.destination) && (
                        <div className="text-xs text-text-secondary mt-0.5">
                          {[ride.startLocation, ride.destination].filter(Boolean).join(' → ')}
                        </div>
                      )}
                    </td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          className="p-1.5 rounded-lg hover:bg-bg-elevated text-text-secondary hover:text-accent-secondary transition-colors"
                          onClick={() => handleEdit(ride)}
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="p-1.5 rounded-lg hover:bg-bg-elevated text-text-secondary hover:text-danger transition-colors"
                          onClick={() => setDeleteId(ride.id)}
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-text-secondary">
              <span>{filtered.length} of {bikeRides.length} rides</span>
              <span>Total: <strong className="text-accent-primary">{formatNumber(filtered.reduce((s, r) => s + r.distance, 0))} km</strong></span>
            </div>
          </div>
        )}
      </div>

      <RideModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditRide(null); }}
        editRide={editRide}
        bikeId={activeBikeId}
      />

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Ride"
        message="Are you sure you want to delete this ride? This action cannot be undone."
        confirmLabel="Delete"
        confirmVariant="danger"
      />
    </div>
  );
};

export default RidesPage;
