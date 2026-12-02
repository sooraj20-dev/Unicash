import React, { useState, useMemo } from 'react';
import { useStore } from '../store/useStore';
import {
  MetricCard, Button, Modal, ConfirmDialog, FormField, Input, Select,
  EmptyState, Badge, ReminderStatusBadge,
} from '../components/ui';
import {
  formatCurrency, formatDate, formatNumber,
  filterThisMonth, getReminderStatus, maintenanceCategoryLabel,
} from '../utils/calculations';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  Wrench, Calendar, AlertTriangle, CheckCircle, Plus, Pencil, Trash2,
  Clock, DollarSign, Bell, ChevronRight,
} from 'lucide-react';
import type { MaintenanceRecord, MaintenanceReminder, MaintenanceCategory } from '../types';

// ─── Category options ─────────────────────────────────────
const categoryOptions = Object.entries(maintenanceCategoryLabel).map(([v, l]) => ({ value: v, label: l }));

// ─── Maintenance Record Schema ───────────────────────────
const recordSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  category: z.string().min(1, 'Category is required'),
  date: z.string().min(1, 'Date is required'),
  odometer: z.coerce.number().nonnegative(),
  cost: z.coerce.number().nonnegative().default(0),
  serviceCentre: z.string().optional(),
  description: z.string().optional(),
  partsReplaced: z.string().optional(),
  nextDueDate: z.string().optional(),
  nextDueOdometer: z.coerce.number().nonnegative().optional().or(z.literal('')),
  notes: z.string().optional(),
});

type RecordFormValues = z.infer<typeof recordSchema>;

// ─── Reminder Schema ─────────────────────────────────────
const reminderSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  category: z.string().min(1, 'Category is required'),
  dueDate: z.string().optional(),
  dueOdometer: z.coerce.number().nonnegative().optional().or(z.literal('')),
  intervalKm: z.coerce.number().nonnegative().optional().or(z.literal('')),
  intervalMonths: z.coerce.number().nonnegative().optional().or(z.literal('')),
  notes: z.string().optional(),
});

type ReminderFormValues = z.infer<typeof reminderSchema>;

// ─── Maintenance Record Modal ────────────────────────────
interface RecordModalProps {
  open: boolean;
  onClose: () => void;
  editRecord?: MaintenanceRecord | null;
  bikeId: string;
}

const RecordModal: React.FC<RecordModalProps> = ({ open, onClose, editRecord, bikeId }) => {
  const { addMaintenanceRecord, updateMaintenanceRecord, settings } = useStore();

  const defaultValues: RecordFormValues = editRecord
    ? {
        title: editRecord.title,
        category: editRecord.category,
        date: editRecord.date,
        odometer: editRecord.odometer,
        cost: editRecord.cost,
        serviceCentre: editRecord.serviceCentre ?? '',
        description: editRecord.description ?? '',
        partsReplaced: editRecord.partsReplaced ?? '',
        nextDueDate: editRecord.nextDueDate ?? '',
        nextDueOdometer: editRecord.nextDueOdometer ?? ('' as any),
        notes: editRecord.notes ?? '',
      }
    : {
        title: '',
        category: 'general_service',
        date: format(new Date(), 'yyyy-MM-dd'),
        odometer: 0,
        cost: 0,
        serviceCentre: '',
        description: '',
        partsReplaced: '',
        nextDueDate: '',
        nextDueOdometer: '' as any,
        notes: '',
      };

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<RecordFormValues>({
    resolver: zodResolver(recordSchema) as any,
    defaultValues,
  });

  React.useEffect(() => {
    if (open) reset(defaultValues);
  }, [open, editRecord]);

  const onSubmit = async (data: RecordFormValues) => {
    const payload: Omit<MaintenanceRecord, 'id' | 'createdAt'> = {
      bikeId,
      title: data.title,
      category: data.category as MaintenanceCategory,
      date: data.date,
      odometer: data.odometer,
      cost: data.cost ?? 0,
      serviceCentre: data.serviceCentre || undefined,
      description: data.description || undefined,
      partsReplaced: data.partsReplaced || undefined,
      nextDueDate: data.nextDueDate || undefined,
      nextDueOdometer: data.nextDueOdometer ? Number(data.nextDueOdometer) : undefined,
      notes: data.notes || undefined,
    };

    if (editRecord) {
      try { await updateMaintenanceRecord(editRecord.id, payload); } catch (error) { console.error(error); toast.error('Could not save maintenance record. Check the backend connection.'); return; }
      toast.success('Record updated');
    } else {
      try { await addMaintenanceRecord(payload); } catch (error) { console.error(error); toast.error('Could not save maintenance record. Check the backend connection.'); return; }
      toast.success('Maintenance record added');
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editRecord ? 'Edit Record' : 'Add Maintenance Record'} size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Title" required error={errors.title?.message}>
            <Input type="text" placeholder="e.g. Engine Oil Change" {...register('title')} />
          </FormField>
          <FormField label="Category" required error={errors.category?.message}>
            <Select options={categoryOptions} {...register('category')} />
          </FormField>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <FormField label="Date" required error={errors.date?.message}>
            <Input type="date" max={!editRecord && settings.allowBackdatedEntries === false ? format(new Date(), 'yyyy-MM-dd') : undefined} {...register('date')} />
          </FormField>
          <FormField label="Odometer (km)" required error={errors.odometer?.message}>
            <Input type="number" suffix="km" {...register('odometer')} />
          </FormField>
          <FormField label="Cost" error={errors.cost?.message}>
            <Input type="number" prefix="₹" {...register('cost')} />
          </FormField>
        </div>
        <FormField label="Service Centre" error={errors.serviceCentre?.message}>
          <Input type="text" placeholder="e.g. Honda Service Centre" {...register('serviceCentre')} />
        </FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Description" error={errors.description?.message}>
            <textarea className="form-input resize-none" rows={2} placeholder="What was done..." {...register('description')} />
          </FormField>
          <FormField label="Parts Replaced" error={errors.partsReplaced?.message}>
            <textarea className="form-input resize-none" rows={2} placeholder="e.g. Oil filter, spark plug..." {...register('partsReplaced')} />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Next Due Date" error={errors.nextDueDate?.message}>
            <Input type="date" {...register('nextDueDate')} />
          </FormField>
          <FormField label="Next Due Odometer (km)" error={errors.nextDueOdometer?.message}>
            <Input type="number" suffix="km" {...register('nextDueOdometer')} />
          </FormField>
        </div>
        <FormField label="Notes" error={errors.notes?.message}>
          <textarea className="form-input resize-none" rows={2} {...register('notes')} />
        </FormField>
        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting} icon={<Plus size={16} />}>
            {editRecord ? 'Update' : 'Add Record'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ─── Reminder Modal ───────────────────────────────────────
interface ReminderModalProps {
  open: boolean;
  onClose: () => void;
  editReminder?: MaintenanceReminder | null;
  bikeId: string;
}

const ReminderModal: React.FC<ReminderModalProps> = ({ open, onClose, editReminder, bikeId }) => {
  const { addReminder, updateReminder } = useStore();

  const defaultValues: ReminderFormValues = editReminder
    ? {
        title: editReminder.title,
        category: editReminder.category,
        dueDate: editReminder.dueDate ?? '',
        dueOdometer: editReminder.dueOdometer ?? ('' as any),
        intervalKm: editReminder.intervalKm ?? ('' as any),
        intervalMonths: editReminder.intervalMonths ?? ('' as any),
        notes: editReminder.notes ?? '',
      }
    : {
        title: '',
        category: 'engine_oil',
        dueDate: '',
        dueOdometer: '' as any,
        intervalKm: '' as any,
        intervalMonths: '' as any,
        notes: '',
      };

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderSchema) as any,
    defaultValues,
  });

  React.useEffect(() => {
    if (open) reset(defaultValues);
  }, [open, editReminder]);

  const onSubmit = (data: ReminderFormValues) => {
    const payload: Omit<MaintenanceReminder, 'id' | 'createdAt'> = {
      bikeId,
      title: data.title,
      category: data.category as MaintenanceCategory,
      status: editReminder?.status ?? 'upcoming',
      dueDate: data.dueDate || undefined,
      dueOdometer: data.dueOdometer ? Number(data.dueOdometer) : undefined,
      intervalKm: data.intervalKm ? Number(data.intervalKm) : undefined,
      intervalMonths: data.intervalMonths ? Number(data.intervalMonths) : undefined,
      notes: data.notes || undefined,
    };

    if (editReminder) {
      updateReminder(editReminder.id, payload);
      toast.success('Reminder updated');
    } else {
      addReminder(payload);
      toast.success('Reminder added');
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editReminder ? 'Edit Reminder' : 'Add Reminder'} size="md">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Title" required error={errors.title?.message}>
            <Input type="text" placeholder="e.g. Oil Change Reminder" {...register('title')} />
          </FormField>
          <FormField label="Category" required error={errors.category?.message}>
            <Select options={categoryOptions} {...register('category')} />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Due Date" error={errors.dueDate?.message}>
            <Input type="date" {...register('dueDate')} />
          </FormField>
          <FormField label="Due Odometer (km)" error={errors.dueOdometer?.message}>
            <Input type="number" suffix="km" placeholder="e.g. 15000" {...register('dueOdometer')} />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Interval (km)" error={errors.intervalKm?.message} hint="Repeat every N km">
            <Input type="number" suffix="km" placeholder="e.g. 3000" {...register('intervalKm')} />
          </FormField>
          <FormField label="Interval (months)" error={errors.intervalMonths?.message} hint="Repeat every N months">
            <Input type="number" placeholder="e.g. 3" {...register('intervalMonths')} />
          </FormField>
        </div>
        <FormField label="Notes" error={errors.notes?.message}>
          <textarea className="form-input resize-none" rows={2} {...register('notes')} />
        </FormField>
        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting} icon={<Bell size={16} />}>
            {editReminder ? 'Update' : 'Add Reminder'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ─── Main Page ───────────────────────────────────────────
const MaintenancePage: React.FC = () => {
  const { maintenanceRecords, reminders, activeBikeId, bikes, updateReminder, deleteMaintenanceRecord, deleteReminder } = useStore();

  const [tab, setTab] = useState<'history' | 'reminders'>('history');
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<MaintenanceRecord | null>(null);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [editReminder, setEditReminder] = useState<MaintenanceReminder | null>(null);
  const [deleteRecordId, setDeleteRecordId] = useState<string | null>(null);
  const [deleteReminderId, setDeleteReminderId] = useState<string | null>(null);

  const activeBike = bikes.find((b) => b.id === activeBikeId);
  const currentOdometer = activeBike?.currentOdometer ?? 0;

  const bikeRecords = useMemo(
    () => [...maintenanceRecords.filter((r) => r.bikeId === activeBikeId)].sort((a, b) => b.date.localeCompare(a.date)),
    [maintenanceRecords, activeBikeId]
  );

  const bikeReminders = useMemo(
    () => [...reminders.filter((r) => r.bikeId === activeBikeId)].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [reminders, activeBikeId]
  );

  // Dashboard metrics
  const monthRecords = filterThisMonth(bikeRecords);
  const monthCost = monthRecords.reduce((s, r) => s + r.cost, 0);
  const lastRecord = bikeRecords[0];
  const nextDueRecords = bikeRecords.filter((r) => r.nextDueDate || r.nextDueOdometer);
  const nextDue = nextDueRecords[0];

  const liveReminders = bikeReminders.map((r) => ({
    ...r,
    liveStatus: getReminderStatus(r, currentOdometer),
  }));

  const upcomingCount = liveReminders.filter((r) => r.liveStatus === 'upcoming' || r.liveStatus === 'due_soon').length;
  const overdueCount = liveReminders.filter((r) => r.liveStatus === 'overdue').length;

  const handleMarkCompleted = (reminder: MaintenanceReminder) => {
    updateReminder(reminder.id, {
      status: 'completed',
      lastDoneDate: format(new Date(), 'yyyy-MM-dd'),
      lastDoneOdometer: currentOdometer,
    });
    toast.success('Marked as completed');
  };

  return (
    <div className="page-container">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">Maintenance</h1>
          <p className="text-text-secondary text-sm mt-0.5">Track service history and reminders</p>
        </div>
        <Button
          onClick={() => {
            if (tab === 'history') { setEditRecord(null); setRecordModalOpen(true); }
            else { setEditReminder(null); setReminderModalOpen(true); }
          }}
          icon={<Plus size={16} />}
        >
          {tab === 'history' ? 'Add Record' : 'Add Reminder'}
        </Button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        <MetricCard label="Cost This Month" value={formatCurrency(monthCost)} icon={<DollarSign size={16} />} color="yellow" />
        <MetricCard
          label="Last Service"
          value={lastRecord ? formatDate(lastRecord.date) : '—'}
          sub={lastRecord ? maintenanceCategoryLabel[lastRecord.category] : undefined}
          icon={<Calendar size={16} />}
          color="blue"
        />
        <MetricCard
          label="Last Service Odo"
          value={lastRecord ? `${formatNumber(lastRecord.odometer, 0)} km` : '—'}
          icon={<Wrench size={16} />}
          color="default"
        />
        <MetricCard
          label="Next Due"
          value={nextDue?.nextDueDate ? formatDate(nextDue.nextDueDate) : nextDue?.nextDueOdometer ? `${formatNumber(nextDue.nextDueOdometer, 0)} km` : '—'}
          icon={<ChevronRight size={16} />}
          color="green"
        />
        <MetricCard label="Upcoming" value={upcomingCount} icon={<Bell size={16} />} color="blue" sub="reminders" />
        <MetricCard label="Overdue" value={overdueCount} icon={<AlertTriangle size={16} />} color={overdueCount > 0 ? 'red' : 'default'} sub="items" />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-bg-secondary rounded-xl mb-4 w-fit">
        {(['history', 'reminders'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t
                ? 'bg-bg-panel text-text-primary shadow'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {t === 'history' ? 'Service History' : `Reminders ${overdueCount > 0 ? `(${overdueCount} overdue)` : ''}`}
          </button>
        ))}
      </div>

      {/* Service History Tab */}
      {tab === 'history' && (
        <div className="card overflow-hidden p-0">
          {bikeRecords.length === 0 ? (
            <EmptyState
              icon={<Wrench size={48} />}
              title="No maintenance records"
              description="Start tracking your bike's service history."
              action={<Button onClick={() => setRecordModalOpen(true)} icon={<Plus size={16} />}>Add First Record</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="table-header">Date</th>
                    <th className="table-header">Category</th>
                    <th className="table-header">Title</th>
                    <th className="table-header">Odometer</th>
                    <th className="table-header">Cost</th>
                    <th className="table-header">Service Centre</th>
                    <th className="table-header">Next Due</th>
                    <th className="table-header text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bikeRecords.map((rec) => (
                    <tr key={rec.id} className="table-row">
                      <td className="table-cell font-medium text-text-primary">{formatDate(rec.date)}</td>
                      <td className="table-cell">
                        <Badge variant="info">{maintenanceCategoryLabel[rec.category]}</Badge>
                      </td>
                      <td className="table-cell text-text-primary">
                        <div>{rec.title}</div>
                        {rec.description && <div className="text-xs text-text-secondary mt-0.5">{rec.description}</div>}
                      </td>
                      <td className="table-cell text-text-secondary">{formatNumber(rec.odometer, 0)} km</td>
                      <td className="table-cell">
                        <span className={rec.cost > 0 ? 'text-warn font-medium' : 'text-text-secondary'}>
                          {rec.cost > 0 ? formatCurrency(rec.cost) : '—'}
                        </span>
                      </td>
                      <td className="table-cell text-text-secondary">{rec.serviceCentre || '—'}</td>
                      <td className="table-cell text-text-secondary">
                        {rec.nextDueDate ? formatDate(rec.nextDueDate) : ''}
                        {rec.nextDueOdometer ? (
                          <div className="text-xs">{formatNumber(rec.nextDueOdometer, 0)} km</div>
                        ) : null}
                        {!rec.nextDueDate && !rec.nextDueOdometer ? '—' : ''}
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            className="p-1.5 rounded-lg hover:bg-bg-elevated text-text-secondary hover:text-accent-secondary transition-colors"
                            onClick={() => { setEditRecord(rec); setRecordModalOpen(true); }}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            className="p-1.5 rounded-lg hover:bg-bg-elevated text-text-secondary hover:text-danger transition-colors"
                            onClick={() => setDeleteRecordId(rec.id)}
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
        </div>
      )}

      {/* Reminders Tab */}
      {tab === 'reminders' && (
        <div className="space-y-3">
          {bikeReminders.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<Bell size={48} />}
                title="No reminders set"
                description="Set up service reminders to stay on top of your bike's maintenance."
                action={<Button onClick={() => setReminderModalOpen(true)} icon={<Plus size={16} />}>Add Reminder</Button>}
              />
            </div>
          ) : (
            liveReminders.map((rem) => (
              <div
                key={rem.id}
                className={`card flex items-start justify-between gap-4 ${
                  rem.liveStatus === 'overdue' ? 'border-danger border' :
                  rem.liveStatus === 'due_soon' ? 'border-warn border' : ''
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className={`mt-0.5 p-2 rounded-lg flex-shrink-0 ${
                    rem.liveStatus === 'overdue' ? 'bg-danger/10 text-danger' :
                    rem.liveStatus === 'due_soon' ? 'bg-warn/10 text-warn' :
                    rem.liveStatus === 'completed' ? 'bg-accent-primary/10 text-accent-primary' :
                    'bg-accent-secondary/10 text-accent-secondary'
                  }`}>
                    {rem.liveStatus === 'completed' ? <CheckCircle size={16} /> :
                     rem.liveStatus === 'overdue' ? <AlertTriangle size={16} /> :
                     <Clock size={16} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-text-primary">{rem.title}</span>
                      <Badge variant="muted">{maintenanceCategoryLabel[rem.category]}</Badge>
                      <ReminderStatusBadge status={rem.liveStatus} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-text-secondary">
                      {rem.dueDate && (
                        <span className="flex items-center gap-1">
                          <Calendar size={12} /> Due: {formatDate(rem.dueDate)}
                        </span>
                      )}
                      {rem.dueOdometer && (
                        <span className="flex items-center gap-1">
                          <Wrench size={12} /> Due at: {formatNumber(rem.dueOdometer, 0)} km
                        </span>
                      )}
                      {rem.intervalKm && <span>Every {formatNumber(rem.intervalKm, 0)} km</span>}
                      {rem.intervalMonths && <span>Every {rem.intervalMonths} months</span>}
                      {rem.lastDoneDate && <span>Last done: {formatDate(rem.lastDoneDate)}</span>}
                    </div>
                    {rem.notes && <p className="text-xs text-text-secondary mt-1">{rem.notes}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {rem.status !== 'completed' && (
                    <Button size="sm" variant="secondary" onClick={() => handleMarkCompleted(rem)} icon={<CheckCircle size={13} />}>
                      Done
                    </Button>
                  )}
                  <button
                    className="p-1.5 rounded-lg hover:bg-bg-elevated text-text-secondary hover:text-accent-secondary transition-colors"
                    onClick={() => { setEditReminder(rem); setReminderModalOpen(true); }}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    className="p-1.5 rounded-lg hover:bg-bg-elevated text-text-secondary hover:text-danger transition-colors"
                    onClick={() => setDeleteReminderId(rem.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modals */}
      <RecordModal
        open={recordModalOpen}
        onClose={() => { setRecordModalOpen(false); setEditRecord(null); }}
        editRecord={editRecord}
        bikeId={activeBikeId}
      />
      <ReminderModal
        open={reminderModalOpen}
        onClose={() => { setReminderModalOpen(false); setEditReminder(null); }}
        editReminder={editReminder}
        bikeId={activeBikeId}
      />
      <ConfirmDialog
        open={!!deleteRecordId}
        onClose={() => setDeleteRecordId(null)}
        onConfirm={async () => {
          try {
            await deleteMaintenanceRecord(deleteRecordId!);
            toast.success('Record deleted');
            setDeleteRecordId(null);
          } catch (error) {
            console.error(error);
            toast.error('Could not delete maintenance record. Check the backend connection.');
          }
        }}
        title="Delete Record"
        message="Are you sure you want to delete this maintenance record? This action cannot be undone."
        confirmLabel="Delete"
      />
      <ConfirmDialog
        open={!!deleteReminderId}
        onClose={() => setDeleteReminderId(null)}
        onConfirm={() => { deleteReminder(deleteReminderId!); toast.success('Reminder deleted'); setDeleteReminderId(null); }}
        title="Delete Reminder"
        message="Are you sure you want to delete this reminder?"
        confirmLabel="Delete"
      />
    </div>
  );
};

export default MaintenancePage;
