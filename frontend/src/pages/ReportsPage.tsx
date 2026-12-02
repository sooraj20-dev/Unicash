import React, { useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  Download, TrendingUp, Map, Fuel, DollarSign, BarChart2,
  FileText, RefreshCw,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';

import { useStore } from '../store/useStore';
import {
  MetricCard, Button, EmptyState, SectionHeader,
} from '../components/ui';
import {
  formatCurrency, formatDate, formatNumber, sumExpenses,
  totalDistance, getAverageMileage, calculateMileage, costPerKm,
  getMonthlyStats, expenseCategoryLabel, filterByMonth, filterByYear,
  filterByDateRange,
} from '../utils/calculations';

// ─────────────────────────────────────────────────────────
// CSV export utility
// ─────────────────────────────────────────────────────────
const exportCSV = (data: object[], filename: string) => {
  if (!data.length) {
    toast.error('No data to export');
    return;
  }
  const headers = Object.keys(data[0]);
  const csv = [
    headers.join(','),
    ...data.map((row) =>
      headers.map((h) => JSON.stringify((row as any)[h] ?? '')).join(',')
    ),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`${filename} exported`);
};

// ─────────────────────────────────────────────────────────
// Colour palette
// ─────────────────────────────────────────────────────────
const PIE_COLORS = [
  '#D59A55', '#AAB5BF', '#E4B764', '#E27469', '#A78BFA',
  '#34D399', '#FB923C', '#38BDF8', '#E879F9', '#F472B6',
  '#94A3B8', '#FDE68A', '#6EE7B7', '#93C5FD',
];

// ─────────────────────────────────────────────────────────
// Custom Tooltips
// ─────────────────────────────────────────────────────────
const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-text-secondary mb-1 font-medium">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color || p.fill }} className="flex items-center gap-1.5">
          <span className="font-medium">{p.name}:</span>
          <span>
            {typeof p.value === 'number' && p.name?.toLowerCase().includes('km')
              ? `${formatNumber(p.value)} km`
              : typeof p.value === 'number' && p.name?.toLowerCase().includes('mileage')
              ? `${formatNumber(p.value, 1)} km/l`
              : typeof p.value === 'number'
              ? formatCurrency(p.value)
              : p.value}
          </span>
        </p>
      ))}
    </div>
  );
};

const PieTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-text-primary font-semibold">{payload[0].name}</p>
      <p className="text-accent-primary">{formatCurrency(payload[0].value)}</p>
      <p className="text-text-secondary">{payload[0].payload.percent?.toFixed(1)}%</p>
    </div>
  );
};

const MileageTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-text-secondary mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {formatNumber(p.value, 1)} km/l
        </p>
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────
const ReportsPage: React.FC = () => {
  const { expenses, rides, fuelEntries, maintenanceRecords, activeBikeId } = useStore();

  // Filter for active bike
  const bikeExpenses = useMemo(() => expenses.filter((e) => e.bikeId === activeBikeId), [expenses, activeBikeId]);
  const bikeRides = useMemo(() => rides.filter((r) => r.bikeId === activeBikeId), [rides, activeBikeId]);
  const bikeFuel = useMemo(() => fuelEntries.filter((f) => f.bikeId === activeBikeId), [fuelEntries, activeBikeId]);
  const bikeMaint = useMemo(() => maintenanceRecords.filter((m) => m.bikeId === activeBikeId), [maintenanceRecords, activeBikeId]);

  // ── Filter state ──
  const currentYear = new Date().getFullYear();
  const [filterYear, setFilterYear] = useState<string>(String(currentYear));
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  // ── Filtered data ──
  const filteredExpenses = useMemo(() => {
    let list = [...bikeExpenses];
    if (filterCategory) list = list.filter((e) => e.category === filterCategory);
    if (filterStartDate && filterEndDate) {
      list = filterByDateRange(list, filterStartDate, filterEndDate);
    } else if (filterMonth && filterYear) {
      list = filterByMonth(list, Number(filterMonth), Number(filterYear));
    } else if (filterYear) {
      list = filterByYear(list, Number(filterYear));
    }
    return list;
  }, [bikeExpenses, filterCategory, filterYear, filterMonth, filterStartDate, filterEndDate]);

  const filteredRides = useMemo(() => {
    let list = [...bikeRides];
    if (filterStartDate && filterEndDate) return filterByDateRange(list, filterStartDate, filterEndDate);
    if (filterMonth && filterYear) return filterByMonth(list, Number(filterMonth), Number(filterYear));
    if (filterYear) return filterByYear(list, Number(filterYear));
    return list;
  }, [bikeRides, filterYear, filterMonth, filterStartDate, filterEndDate]);

  // ── Overview metrics ──
  const lifetimeTotal = sumExpenses(bikeExpenses);
  const lifetimeDistance = totalDistance(bikeRides);
  const fuelWithMileage = useMemo(() => calculateMileage(bikeFuel), [bikeFuel]);
  const avgMileage = getAverageMileage(fuelWithMileage);
  const cpk = costPerKm(bikeExpenses, bikeRides);
  const totalLitres = bikeFuel.reduce((s, f) => s + f.litres, 0);

  // ── Monthly area chart (12 months) ──
  const monthlyStats12 = useMemo(
    () => getMonthlyStats(bikeExpenses, bikeRides, bikeFuel, 12),
    [bikeExpenses, bikeRides, bikeFuel]
  );

  // ── Category pie ──
  const categoryPieData = useMemo(() => {
    const totals: Record<string, number> = {};
    filteredExpenses.forEach((e) => {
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
  }, [filteredExpenses]);

  // ── Mileage history (LineChart) ──
  const mileageHistory = useMemo(() => {
    return fuelWithMileage
      .filter((f) => f.calculatedMileage && f.calculatedMileage > 0)
      .slice(-20)
      .map((f) => ({
        date: formatDate(f.date),
        mileage: Math.round((f.calculatedMileage || 0) * 10) / 10,
      }));
  }, [fuelWithMileage]);

  // ── Distance by month (BarChart) ──
  const distanceByMonth = useMemo(
    () => monthlyStats12.map((m) => ({ month: m.month, distance: m.distance })),
    [monthlyStats12]
  );

  // ── Year / month options ──
  const yearOptions = useMemo(() => {
    const years = [
      ...new Set([
        ...bikeExpenses.map((e) => new Date(e.date).getFullYear()),
        currentYear,
      ]),
    ].sort((a, b) => b - a);
    return years.map((y) => ({ value: String(y), label: String(y) }));
  }, [bikeExpenses, currentYear]);

  const monthOptions = [
    { value: '1', label: 'January' }, { value: '2', label: 'February' },
    { value: '3', label: 'March' }, { value: '4', label: 'April' },
    { value: '5', label: 'May' }, { value: '6', label: 'June' },
    { value: '7', label: 'July' }, { value: '8', label: 'August' },
    { value: '9', label: 'September' }, { value: '10', label: 'October' },
    { value: '11', label: 'November' }, { value: '12', label: 'December' },
  ];

  const categoryOptions = Object.entries(expenseCategoryLabel).map(([value, label]) => ({ value, label }));

  const clearFilters = () => {
    setFilterYear(String(currentYear));
    setFilterMonth('');
    setFilterStartDate('');
    setFilterEndDate('');
    setFilterCategory('');
  };

  // ── CSV Exports ──
  const handleExportExpenses = () => {
    const data = filteredExpenses.map((e) => ({
      Date: e.date,
      Category: expenseCategoryLabel[e.category] || e.category,
      Description: e.description,
      Vendor: e.vendor || '',
      Amount_INR: e.amount,
      Odometer_km: e.odometer || '',
      Notes: e.notes || '',
    }));
    exportCSV(data, `expenses_${filterYear || 'all'}.csv`);
  };

  const handleExportFuel = () => {
    const data = bikeFuel.map((f) => ({
      Date: f.date,
      Odometer_km: f.odometer,
      Litres: f.litres,
      Price_per_litre: f.pricePerLitre,
      Total_Amount_INR: f.totalAmount,
      Full_Tank: f.isFullTank ? 'Yes' : 'No',
      Station: f.station || '',
      Mileage_km_l: f.calculatedMileage || '',
      Notes: f.notes || '',
    }));
    exportCSV(data, 'fuel_records.csv');
  };

  const handleExportRides = () => {
    const data = bikeRides.map((r) => ({
      Date: r.date,
      Start_Odometer_km: r.startOdometer,
      End_Odometer_km: r.endOdometer,
      Distance_km: r.distance,
      Type: r.rideType,
      Purpose: r.purpose || '',
      Start_Location: r.startLocation || '',
      Destination: r.destination || '',
      Notes: r.notes || '',
    }));
    exportCSV(data, 'ride_history.csv');
  };

  const handleExportMaintenance = () => {
    const data = bikeMaint.map((m) => ({
      Date: m.date,
      Category: m.category,
      Title: m.title,
      Cost_INR: m.cost,
      Odometer_km: m.odometer,
      Service_Centre: m.serviceCentre || '',
      Parts_Replaced: m.partsReplaced || '',
      Next_Due_Date: m.nextDueDate || '',
      Next_Due_Odometer: m.nextDueOdometer || '',
      Notes: m.notes || '',
    }));
    exportCSV(data, 'maintenance_records.csv');
  };

  return (
    <div className="page-container">
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <p className="text-sm text-text-secondary">Insights and data export for your bike</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={clearFilters} icon={<RefreshCw size={14} />}>
            Reset Filters
          </Button>
        </div>
      </div>

      {/* ── Overview Metrics ── */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <MetricCard
          label="Lifetime Expenses"
          value={formatCurrency(lifetimeTotal)}
          icon={<DollarSign size={16} />}
          color="green"
        />
        <MetricCard
          label="Total Distance"
          value={`${formatNumber(lifetimeDistance, 0)} km`}
          icon={<Map size={16} />}
          color="blue"
        />
        <MetricCard
          label="Avg Mileage"
          value={avgMileage > 0 ? `${formatNumber(avgMileage, 1)} km/l` : '—'}
          sub="lifetime average"
          icon={<TrendingUp size={16} />}
          color="green"
        />
        <MetricCard
          label="Cost per km"
          value={cpk > 0 ? `₹${formatNumber(cpk, 2)}` : '—'}
          sub="₹ per km"
          icon={<BarChart2 size={16} />}
          color="yellow"
        />
        <MetricCard
          label="Total Fuel"
          value={`${formatNumber(totalLitres, 1)} L`}
          sub="lifetime litres"
          icon={<Fuel size={16} />}
          color="default"
        />
      </div>

      {/* ── Filter Controls ── */}
      <div className="card mb-6">
        <SectionHeader title="Filters" action={
          <span className="text-xs text-text-secondary">
            {filteredExpenses.length} expense records · {filteredRides.length} rides
          </span>
        } />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div>
            <label className="form-label">Year</label>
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
          <div>
            <label className="form-label">Month</label>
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
          </div>
          <div>
            <label className="form-label">From Date</label>
            <input
              type="date"
              className="form-input text-sm"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input
              type="date"
              className="form-input text-sm"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">Category</label>
            <select
              className="form-input text-sm"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="">All Categories</option>
              {categoryOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary for filtered data */}
        {(filterYear || filterMonth || filterStartDate) && (
          <div className="mt-4 pt-4 border-t border-border grid grid-cols-3 md:grid-cols-5 gap-4">
            <div className="text-center">
              <p className="text-xs text-text-secondary">Total Expenses</p>
              <p className="text-base font-bold text-accent-primary">{formatCurrency(sumExpenses(filteredExpenses))}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-text-secondary">Total Distance</p>
              <p className="text-base font-bold text-accent-secondary">{formatNumber(totalDistance(filteredRides), 0)} km</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-text-secondary">Fuel Cost</p>
              <p className="text-base font-bold text-warn">
                {formatCurrency(sumExpenses(filteredExpenses.filter((e) => e.category === 'fuel')))}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-text-secondary">Maintenance Cost</p>
              <p className="text-base font-bold text-text-primary">
                {formatCurrency(
                  sumExpenses(
                    filteredExpenses.filter((e) =>
                      ['servicing', 'repairs', 'spare_parts', 'engine_oil'].includes(e.category)
                    )
                  )
                )}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-text-secondary">Avg per Ride</p>
              <p className="text-base font-bold text-text-primary">
                {filteredRides.length > 0
                  ? formatCurrency(Math.round(totalDistance(filteredRides) / filteredRides.length))
                  : '—'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ── Charts Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">

        {/* 1. Monthly Spending AreaChart */}
        <div className="card lg:col-span-2">
          <SectionHeader title="Monthly Spending (Last 12 Months)" />
          {monthlyStats12.every((m) => m.expenses === 0) ? (
            <EmptyState
              icon={<TrendingUp size={40} />}
              title="No spending data"
              description="Start adding expenses to see trends"
            />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={monthlyStats12} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="fuelGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D59A55" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#D59A55" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="maintGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#AAB5BF" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#AAB5BF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="otherGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FBBF24" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#FBBF24" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#323743" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#9CA3AF' }} />
                <Area type="monotone" dataKey="fuel" name="Fuel" stroke="#D59A55" fill="url(#fuelGrad)" strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="maintenance" name="Maintenance" stroke="#AAB5BF" fill="url(#maintGrad)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 2. Category Breakdown PieChart */}
        <div className="card">
          <SectionHeader title="Expense by Category" />
          {categoryPieData.length === 0 ? (
            <EmptyState
              icon={<BarChart2 size={40} />}
              title="No expense data"
              description="Adjust filters or add expenses"
            />
          ) : (
            <div className="flex flex-col md:flex-row items-center gap-4">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={categoryPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {categoryPieData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<PieTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="w-full md:w-auto space-y-1.5 min-w-[160px]">
                {categoryPieData.slice(0, 8).map((item, idx) => (
                  <div key={item.name} className="flex items-center gap-2 text-xs">
                    <span
                      className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    <span className="text-text-secondary truncate max-w-[100px]">{item.name}</span>
                    <span className="ml-auto text-text-primary font-medium">{item.percent.toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3. Mileage History LineChart */}
        <div className="card">
          <SectionHeader title="Mileage History (km/l)" />
          {mileageHistory.length < 2 ? (
            <EmptyState
              icon={<Fuel size={40} />}
              title="Not enough fuel data"
              description="Need at least 2 full-tank fill-ups to calculate mileage"
            />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={mileageHistory} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#323743" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#9CA3AF', fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} tickFormatter={(v) => `${v}`} unit=" km/l" />
                <Tooltip content={<MileageTooltip />} />
                <Line
                  type="monotone"
                  dataKey="mileage"
                  name="Mileage"
                  stroke="#D59A55"
                  strokeWidth={2}
                  dot={{ fill: '#D59A55', r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 4. Distance by Month BarChart */}
        <div className="card">
          <SectionHeader title="Distance by Month (km)" />
          {distanceByMonth.every((m) => m.distance === 0) ? (
            <EmptyState
              icon={<Map size={40} />}
              title="No ride data"
              description="Log rides to see monthly distance"
            />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={distanceByMonth} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#323743" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}`} unit=" km" />
                <Tooltip
                  content={({ active, payload, label }: any) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div className="bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs shadow-xl">
                        <p className="text-text-secondary mb-1">{label}</p>
                        <p className="text-accent-secondary">Distance: {formatNumber(payload[0].value, 0)} km</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="distance" name="Distance" fill="#AAB5BF" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Export Section ── */}
      <div className="card">
        <SectionHeader title="Export Data" />
        <p className="text-sm text-text-secondary mb-5">
          Download your data as CSV files for use in spreadsheets or other tools.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <button
            onClick={handleExportExpenses}
            className="flex flex-col items-center gap-3 p-5 rounded-xl border border-border bg-bg-elevated hover:border-accent-primary hover:bg-bg-panel transition-all group text-left"
          >
            <div className="p-3 rounded-xl bg-bg-panel group-hover:bg-accent-primary group-hover:bg-opacity-20 transition-colors">
              <DollarSign size={22} className="text-accent-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-primary">Expenses</p>
              <p className="text-xs text-text-secondary mt-0.5">{filteredExpenses.length} records</p>
            </div>
            <div className="mt-auto flex items-center gap-1 text-xs text-accent-primary font-medium">
              <Download size={12} /> Export CSV
            </div>
          </button>

          <button
            onClick={handleExportFuel}
            className="flex flex-col items-center gap-3 p-5 rounded-xl border border-border bg-bg-elevated hover:border-accent-primary hover:bg-bg-panel transition-all group text-left"
          >
            <div className="p-3 rounded-xl bg-bg-panel group-hover:bg-accent-primary group-hover:bg-opacity-20 transition-colors">
              <Fuel size={22} className="text-warn" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-primary">Fuel Records</p>
              <p className="text-xs text-text-secondary mt-0.5">{bikeFuel.length} fill-ups</p>
            </div>
            <div className="mt-auto flex items-center gap-1 text-xs text-accent-primary font-medium">
              <Download size={12} /> Export CSV
            </div>
          </button>

          <button
            onClick={handleExportRides}
            className="flex flex-col items-center gap-3 p-5 rounded-xl border border-border bg-bg-elevated hover:border-accent-primary hover:bg-bg-panel transition-all group text-left"
          >
            <div className="p-3 rounded-xl bg-bg-panel group-hover:bg-accent-primary group-hover:bg-opacity-20 transition-colors">
              <Map size={22} className="text-accent-secondary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-primary">Ride History</p>
              <p className="text-xs text-text-secondary mt-0.5">{bikeRides.length} rides</p>
            </div>
            <div className="mt-auto flex items-center gap-1 text-xs text-accent-primary font-medium">
              <Download size={12} /> Export CSV
            </div>
          </button>

          <button
            onClick={handleExportMaintenance}
            className="flex flex-col items-center gap-3 p-5 rounded-xl border border-border bg-bg-elevated hover:border-accent-primary hover:bg-bg-panel transition-all group text-left"
          >
            <div className="p-3 rounded-xl bg-bg-panel group-hover:bg-accent-primary group-hover:bg-opacity-20 transition-colors">
              <FileText size={22} className="text-danger" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-primary">Maintenance</p>
              <p className="text-xs text-text-secondary mt-0.5">{bikeMaint.length} records</p>
            </div>
            <div className="mt-auto flex items-center gap-1 text-xs text-accent-primary font-medium">
              <Download size={12} /> Export CSV
            </div>
          </button>
        </div>
      </div>

      {/* ── Expense Table (filtered) ── */}
      {filteredExpenses.length > 0 && (
        <div className="card mt-4">
          <SectionHeader
            title="Expense Detail"
            action={
              <span className="text-xs text-text-secondary">
                Total: <span className="text-accent-primary font-semibold">{formatCurrency(sumExpenses(filteredExpenses))}</span>
              </span>
            }
          />
          <div className="overflow-x-auto -mx-6">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-6 py-3 text-left text-xs font-medium text-text-secondary">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary">Category</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary">Description</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-text-secondary hidden md:table-cell">Vendor</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-text-secondary">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredExpenses
                  .slice()
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 50)
                  .map((exp) => (
                    <tr key={exp.id} className="hover:bg-bg-elevated transition-colors">
                      <td className="px-6 py-3 text-xs text-text-secondary whitespace-nowrap">{formatDate(exp.date)}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-text-secondary">
                          {expenseCategoryLabel[exp.category]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-text-primary max-w-[200px] truncate">{exp.description}</td>
                      <td className="px-4 py-3 text-sm text-text-secondary hidden md:table-cell">{exp.vendor || '—'}</td>
                      <td className="px-6 py-3 text-sm font-semibold text-text-primary text-right">{formatCurrency(exp.amount)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {filteredExpenses.length > 50 && (
              <div className="px-6 py-3 text-xs text-text-secondary text-center border-t border-border">
                Showing 50 of {filteredExpenses.length} records. Export CSV to see all.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsPage;
