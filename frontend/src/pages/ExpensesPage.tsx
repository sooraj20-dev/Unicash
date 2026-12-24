import React, { useState, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { clsx } from 'clsx';
import toast from 'react-hot-toast';
import {
  Plus, Pencil, Trash2, Search, TrendingUp, Wallet,
  Fuel, Wrench, Calendar, ArrowUpDown, Receipt,
} from 'lucide-react';
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { format } from 'date-fns';

import { useStore } from '../store/useStore';
import {
  MetricCard, Button, Modal, ConfirmDialog, FormField, Input, Select,
  EmptyState, Badge, SectionHeader,
} from '../components/ui';
import {
  formatCurrency, formatDate, formatNumber, filterThisMonth, filterThisYear,
  sumExpenses, costPerKm, getMonthlyStats, expenseCategoryLabel,
} from '../utils/calculations';
import type { Expense, ExpenseCategory } from '../types';
import { categorizeExpense } from '../utils/aiInsights';

// ─────────────────────────────────────────────────────────
// Zod schema
// ─────────────────────────────────────────────────────────
const expenseSchema = z.object({
  date: z.string().optional(),
  category: z.string().min(1, 'Category is required') as z.ZodType<ExpenseCategory>,
  amount: z.coerce.number().positive('Amount must be > 0'),
  description: z.string().min(1, 'Description is required'),
  vendor: z.string().optional(),
  odometer: z.coerce.number().positive().optional().or(z.literal('')),
  notes: z.string().optional(),
});

type ExpenseFormData = z.infer<typeof expenseSchema>;

// ─────────────────────────────────────────────────────────
// Category config (colours)
// ─────────────────────────────────────────────────────────
const CATEGORY_OPTIONS: { value: ExpenseCategory; label: string }[] = [
  { value: 'fuel', label: 'Fuel' },
  { value: 'engine_oil', label: 'Engine Oil' },
  { value: 'servicing', label: 'Servicing' },
  { value: 'repairs', label: 'Repairs' },
  { value: 'spare_parts', label: 'Spare Parts' },
  { value: 'tyres', label: 'Tyres' },
  { value: 'battery', label: 'Battery' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'puc', label: 'PUC' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'parking', label: 'Parking' },
  { value: 'tolls', label: 'Tolls' },
  { value: 'washing', label: 'Washing' },
  { value: 'other', label: 'Other' },
];

const CATEGORY_BADGE_VARIANT: Record<ExpenseCategory, 'success' | 'warning' | 'danger' | 'info' | 'muted'> = {
  fuel: 'success',
  engine_oil: 'warning',
  servicing: 'info',
  repairs: 'danger',
  spare_parts: 'warning',
  tyres: 'muted',
  battery: 'warning',
  insurance: 'info',
  puc: 'muted',
  accessories: 'muted',
  parking: 'muted',
  tolls: 'muted',
  washing: 'muted',
  other: 'muted',
};

const PIE_COLORS = [
  '#D59A55', '#AAB5BF', '#E4B764', '#E27469', '#A78BFA',
  '#34D399', '#FB923C', '#38BDF8', '#E879F9', '#F472B6',
  '#94A3B8', '#FDE68A', '#6EE7B7', '#93C5FD',
];

// ─────────────────────────────────────────────────────────
// Custom Tooltip for Recharts
// ─────────────────────────────────────────────────────────
const CustomBarTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs">
      <p className="text-text-secondary mb-1 font-medium">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.fill }}>
          {p.name}: {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  );
};

const CustomPieTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs">
      <p className="text-text-primary font-medium">{payload[0].name}</p>
      <p className="text-accent-primary">{formatCurrency(payload[0].value)}</p>
      <p className="text-text-secondary">{payload[0].payload.percent?.toFixed(1)}%</p>
    </div>
  );
};

// ─────────────────────────────────────────────────────────
// Add/Edit Modal
// ─────────────────────────────────────────────────────────
interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  editing?: Expense | null;
  bikeId: string;
}

const ExpenseModal: React.FC<ExpenseModalProps> = ({ open, onClose, editing, bikeId }) => {
  const { addExpense, updateExpense, settings } = useStore();

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema) as any,
    defaultValues: editing
      ? {
          date: editing.date,
          category: editing.category,
          amount: editing.amount,
          description: editing.description,
          vendor: editing.vendor ?? '',
          odometer: editing.odometer ?? '',
          notes: editing.notes ?? '',
        }
      : {
          date: format(new Date(), 'yyyy-MM-dd'),
          category: 'fuel',
          amount: undefined,
          description: '',
          vendor: '',
          odometer: '',
          notes: '',
        },
  });
  const categorySuggestion = categorizeExpense(`${watch('description') || ''}`, watch('vendor') || '');

  // Reset form when modal opens/editing changes
  React.useEffect(() => {
    if (open) {
      reset(
        editing
          ? {
              date: editing.date,
              category: editing.category,
              amount: editing.amount,
              description: editing.description,
              vendor: editing.vendor ?? '',
              odometer: editing.odometer ?? '',
              notes: editing.notes ?? '',
            }
          : {
              date: format(new Date(), 'yyyy-MM-dd'),
              category: 'fuel',
              amount: undefined,
              description: '',
              vendor: '',
              odometer: '',
              notes: '',
            }
      );
    }
  }, [open, editing, reset]);

  const onSubmit = async (data: ExpenseFormData) => {
    const payload: Omit<Expense, 'id' | 'createdAt'> = {
      bikeId,
      date: data.date || format(new Date(), 'yyyy-MM-dd'),
      category: data.category as ExpenseCategory,
      amount: data.amount,
      description: data.description,
      vendor: data.vendor || undefined,
      odometer: data.odometer ? Number(data.odometer) : undefined,
      notes: data.notes || undefined,
    };

    if (editing) {
      try { await updateExpense(editing.id, payload); } catch (error) { console.error(error); toast.error('Could not save expense. Check the backend connection.'); return; }
      toast.success('Expense updated');
    } else {
      try { await addExpense(payload); } catch (error) { console.error(error); toast.error('Could not save expense. Check the backend connection.'); return; }
      toast.success('Expense added');
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Expense' : 'Add Expense'} size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Date (optional)">
            <Input type="date" max={!editing && settings.allowBackdatedEntries === false ? format(new Date(), 'yyyy-MM-dd') : undefined} {...register('date')} />
          </FormField>

          <FormField label="Category" required error={errors.category?.message}>
            <Controller
              name="category"
              control={control}
              render={({ field }) => (
                <Select
                  options={CATEGORY_OPTIONS}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Amount" required error={errors.amount?.message}>
            <Input type="number" step="0.01" min="0" prefix="₹" placeholder="0.00" {...register('amount')} />
          </FormField>

          <FormField label="Odometer (km)" error={errors.odometer?.message}>
            <Input type="number" min="0" suffix="km" placeholder="Optional" {...register('odometer')} />
          </FormField>
        </div>

        <FormField label="Description" required error={errors.description?.message}>
          <Input type="text" placeholder="e.g. Fuel fill-up at HP Petrol Bunk" {...register('description')} />
            {categorySuggestion.confidence >= 0.8 && <button type="button" className="mt-1 text-xs text-accent-primary" onClick={() => setValue('category', categorySuggestion.category, { shouldDirty: true })}>Suggested: {expenseCategoryLabel[categorySuggestion.category]} ({Math.round(categorySuggestion.confidence * 100)}% confidence) · apply</button>}
        </FormField>

        <FormField label="Vendor / Shop" error={errors.vendor?.message}>
          <Input type="text" placeholder="e.g. HP Petrol Station, Ramesh Motors" {...register('vendor')} />
        </FormField>

        <FormField label="Notes" error={errors.notes?.message}>
          <textarea
            className="form-input min-h-[80px] resize-none"
            placeholder="Additional notes…"
            {...register('notes')}
          />
        </FormField>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting} icon={<Plus size={16} />}>
            {editing ? 'Save Changes' : 'Add Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ─────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────
const ExpensesPage: React.FC = () => {
  const { expenses, rides, fuelEntries, activeBikeId } = useStore();
  const { deleteExpense } = useStore();

  // Filter for active bike
  const bikeExpenses = useMemo(
    () => expenses.filter((e) => e.bikeId === activeBikeId),
    [expenses, activeBikeId]
  );
  const bikeRides = useMemo(
    () => rides.filter((r) => r.bikeId === activeBikeId),
    [rides, activeBikeId]
  );

  // ── Modals ──
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  // ── Filters ──
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [sortField, setSortField] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const now = new Date();
  const thisMonth = filterThisMonth(bikeExpenses);
  const thisYear = filterThisYear(bikeExpenses);

  // ── Metrics ──
  const totalThisMonth = sumExpenses(thisMonth);
  const totalThisYear = sumExpenses(thisYear);
  const lifetimeTotal = sumExpenses(bikeExpenses);
  const months = bikeExpenses.length > 0
    ? Math.max(
        1,
        Math.ceil(
          (now.getTime() - new Date(bikeExpenses[0]?.date ?? now).getTime()) /
            (1000 * 60 * 60 * 24 * 30)
        )
      )
    : 1;
  const avgMonthly = lifetimeTotal / months;
  const fuelThisMonth = sumExpenses(thisMonth.filter((e) => e.category === 'fuel'));
  const maintThisMonth = sumExpenses(
    thisMonth.filter((e) => ['servicing', 'repairs', 'spare_parts', 'engine_oil'].includes(e.category))
  );
  const cpk = costPerKm(bikeExpenses, bikeRides);

  // ── Monthly chart data (last 6 months) ──
  const monthlyStats = useMemo(
    () => getMonthlyStats(bikeExpenses, bikeRides, fuelEntries.filter((f) => f.bikeId === activeBikeId), 6),
    [bikeExpenses, bikeRides, fuelEntries, activeBikeId]
  );

  // ── Category pie data ──
  const categoryPieData = useMemo(() => {
    const totals: Record<string, number> = {};
    thisMonth.forEach((e) => {
      totals[e.category] = (totals[e.category] || 0) + e.amount;
    });
    const totalAmt = Object.values(totals).reduce((a, b) => a + b, 0);
    return Object.entries(totals)
      .map(([cat, val]) => ({
        name: expenseCategoryLabel[cat] || cat,
        value: val,
        percent: totalAmt > 0 ? (val / totalAmt) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [thisMonth]);

  // ── Year options ──
  const yearOptions = useMemo(() => {
    const years = [...new Set(bikeExpenses.map((e) => new Date(e.date).getFullYear()))].sort(
      (a, b) => b - a
    );
    return years.map((y) => ({ value: String(y), label: String(y) }));
  }, [bikeExpenses]);

  const monthOptions = [
    { value: '1', label: 'January' }, { value: '2', label: 'February' },
    { value: '3', label: 'March' }, { value: '4', label: 'April' },
    { value: '5', label: 'May' }, { value: '6', label: 'June' },
    { value: '7', label: 'July' }, { value: '8', label: 'August' },
    { value: '9', label: 'September' }, { value: '10', label: 'October' },
    { value: '11', label: 'November' }, { value: '12', label: 'December' },
  ];

  // ── Filtered + sorted list ──
  const filteredExpenses = useMemo(() => {
    let list = [...bikeExpenses];

    if (filterCategory) list = list.filter((e) => e.category === filterCategory);
    if (filterYear) list = list.filter((e) => new Date(e.date).getFullYear() === Number(filterYear));
    if (filterMonth) list = list.filter((e) => new Date(e.date).getMonth() + 1 === Number(filterMonth));
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (e) =>
          e.description.toLowerCase().includes(q) ||
          (e.vendor?.toLowerCase().includes(q) ?? false)
      );
    }

    list.sort((a, b) => {
      if (sortField === 'date') {
        return sortDir === 'desc'
          ? b.date.localeCompare(a.date)
          : a.date.localeCompare(b.date);
      }
      return sortDir === 'desc' ? b.amount - a.amount : a.amount - b.amount;
    });

    return list;
  }, [bikeExpenses, filterCategory, filterYear, filterMonth, search, sortField, sortDir]);

  const toggleSort = (field: 'date' | 'amount') => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortField(field); setSortDir('desc'); }
  };

  const openAdd = () => { setEditingExpense(null); setModalOpen(true); };
  const openEdit = (exp: Expense) => { setEditingExpense(exp); setModalOpen(true); };
  const confirmDelete = (exp: Expense) => setDeleteTarget(exp);
  const handleDelete = async () => {
    if (!deleteTarget) return;
    try { await deleteExpense(deleteTarget.id); } catch (error) { console.error(error); toast.error('Could not delete expense. Check the backend connection.'); return; }
    toast.success('Expense deleted');
    setDeleteTarget(null);
  };

  const clearFilters = () => {
    setSearch(''); setFilterCategory(''); setFilterMonth(''); setFilterYear('');
  };
  const hasFilters = !!(search || filterCategory || filterMonth || filterYear);

  return (
    <div className="page-container">
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">Expenses</h1>
          <p className="text-sm text-text-secondary">Track every rupee spent on your bike</p>
        </div>
        <Button onClick={openAdd} icon={<Plus size={16} />}>
          Add Expense
        </Button>
      </div>

      {/* ── Metric Cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-6">
        <MetricCard
          label="This Month"
          value={formatCurrency(totalThisMonth)}
          icon={<Wallet size={16} />}
          color="green"
          className="col-span-1"
        />
        <MetricCard
          label="This Year"
          value={formatCurrency(totalThisYear)}
          icon={<Calendar size={16} />}
          color="blue"
        />
        <MetricCard
          label="Lifetime Total"
          value={formatCurrency(lifetimeTotal)}
          icon={<TrendingUp size={16} />}
          color="default"
        />
        <MetricCard
          label="Avg Monthly"
          value={formatCurrency(Math.round(avgMonthly))}
          icon={<ArrowUpDown size={16} />}
          color="default"
        />
        <MetricCard
          label="Fuel (Month)"
          value={formatCurrency(fuelThisMonth)}
          icon={<Fuel size={16} />}
          color="yellow"
        />
        <MetricCard
          label="Maintenance (Month)"
          value={formatCurrency(maintThisMonth)}
          icon={<Wrench size={16} />}
          color="yellow"
        />
        <MetricCard
          label="Cost/km"
          value={cpk > 0 ? `₹${formatNumber(cpk, 2)}` : '—'}
          sub="₹ per km"
          icon={<Receipt size={16} />}
          color="default"
        />
      </div>

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 mb-6">
        {/* Bar chart */}
        <div className="card lg:col-span-3">
          <SectionHeader title="Monthly Spending (Last 6 Months)" />
          {monthlyStats.every((m) => m.expenses === 0) ? (
            <EmptyState
              icon={<TrendingUp size={40} />}
              title="No expense data"
              description="Add expenses to see monthly trends"
            />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyStats} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#323743" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                <Tooltip content={<CustomBarTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#9CA3AF' }} />
                <Bar dataKey="fuel" name="Fuel" fill="#D59A55" radius={[3, 3, 0, 0]} />
                <Bar dataKey="maintenance" name="Maintenance" fill="#AAB5BF" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Pie chart */}
        <div className="card lg:col-span-2">
          <SectionHeader title="This Month by Category" />
          {categoryPieData.length === 0 ? (
            <EmptyState
              icon={<Receipt size={40} />}
              title="No expenses this month"
              description="Add an expense to see the breakdown"
            />
          ) : (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie
                    data={categoryPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={72}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {categoryPieData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomPieTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-2 space-y-1 max-h-32 overflow-y-auto">
                {categoryPieData.slice(0, 6).map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="text-text-secondary truncate max-w-[100px]">{item.name}</span>
                    </div>
                    <span className="text-text-primary font-medium">{formatCurrency(item.value)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Expense History ── */}
      <div className="card">
        <SectionHeader
          title="Expense History"
          action={
            <div className="flex items-center gap-2">
              {hasFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
              <span className="text-xs text-text-secondary">
                {filteredExpenses.length} records
              </span>
            </div>
          }
        />

        {/* Filters */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
          <div className="relative md:col-span-2">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
            <input
              className="form-input pl-8 text-sm"
              placeholder="Search description or vendor…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="form-input text-sm"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="">All Categories</option>
            {CATEGORY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <select
            className="form-input text-sm"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
          >
            <option value="">All Months</option>
            {monthOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <select
            className="form-input text-sm"
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
          >
            <option value="">All Years</option>
            {yearOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* Table */}
        {filteredExpenses.length === 0 ? (
          <EmptyState
            icon={<Receipt size={48} />}
            title="No expenses found"
            description={
              hasFilters
                ? 'Try adjusting your filters'
                : 'Click "Add Expense" to record your first expense'
            }
            action={
              !hasFilters ? (
                <Button onClick={openAdd} icon={<Plus size={14} />} size="sm">Add Expense</Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto -mx-6">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-6 py-3 text-left">
                    <button
                      className="flex items-center gap-1 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
                      onClick={() => toggleSort('date')}
                    >
                      Date
                      <ArrowUpDown size={12} className={clsx(sortField === 'date' && 'text-accent-primary')} />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary">Category</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary">Description</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary hidden md:table-cell">Vendor</th>
                  <th className="px-4 py-3 text-right hidden lg:table-cell">
                    <button
                      className="flex items-center gap-1 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors ml-auto"
                      onClick={() => toggleSort('amount')}
                    >
                      Amount
                      <ArrowUpDown size={12} className={clsx(sortField === 'amount' && 'text-accent-primary')} />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-text-secondary hidden lg:table-cell">Odometer</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-text-secondary">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-bg-elevated transition-colors group">
                    <td className="px-6 py-3 text-sm text-text-secondary whitespace-nowrap">
                      {formatDate(exp.date)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={CATEGORY_BADGE_VARIANT[exp.category]}>
                        {expenseCategoryLabel[exp.category]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-sm text-text-primary max-w-[200px] truncate">
                      {exp.description}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary hidden md:table-cell">
                      {exp.vendor || <span className="text-text-secondary opacity-40">—</span>}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-primary font-semibold text-right hidden lg:table-cell">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary text-right hidden lg:table-cell">
                      {exp.odometer ? `${formatNumber(exp.odometer, 0)} km` : '—'}
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button
                          className="p-1.5 rounded-lg hover:bg-bg-panel text-text-secondary hover:text-accent-secondary transition-colors"
                          onClick={() => openEdit(exp)}
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="p-1.5 rounded-lg hover:bg-bg-panel text-text-secondary hover:text-danger transition-colors"
                          onClick={() => confirmDelete(exp)}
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

            {/* Total row */}
            <div className="border-t border-border px-6 py-3 flex justify-between items-center">
              <span className="text-sm text-text-secondary">
                Total ({filteredExpenses.length} records)
              </span>
              <span className="text-base font-bold text-accent-primary">
                {formatCurrency(sumExpenses(filteredExpenses))}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      <ExpenseModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editingExpense}
        bikeId={activeBikeId}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Expense"
        message={`Delete "${deleteTarget?.description}" (${deleteTarget ? formatCurrency(deleteTarget.amount) : ''})? This cannot be undone.`}
        confirmLabel="Delete"
        confirmVariant="danger"
      />
    </div>
  );
};

export default ExpensesPage;
