import React, { useState, useMemo } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Fuel, ChevronDown, ChevronUp, Gauge, Sparkles, Check } from 'lucide-react';
import { useStore } from '../store/useStore';
import { Button, Badge, FormField, Input } from './ui';
import {
  formatCurrency, formatDate, formatNumber,
  calculateMileage, getAverageMileage, getBikePerformance, getLastFuelPrice,
} from '../utils/calculations';

interface QuickFuelFormProps {
  bikeId: string;
  onDone?: () => void;
  compact?: boolean;
}

export const QuickFuelForm: React.FC<QuickFuelFormProps> = ({ bikeId, onDone, compact = false }) => {
  const { fuelEntries, bikes, settings, addFuelEntry } = useStore();

  const bike = bikes.find((b) => b.id === bikeId);
  const bikeFuel = useMemo(
    () => fuelEntries.filter((f) => f.bikeId === bikeId),
    [fuelEntries, bikeId]
  );

  const defaultRate = useMemo(
    () => settings.defaultFuelPrice ?? getLastFuelPrice(bikeFuel, 105.5),
    [bikeFuel, settings.defaultFuelPrice]
  );

  const lastFuelOdo = useMemo(
    () => (bikeFuel.length > 0 ? Math.max(...bikeFuel.map((f) => f.odometer)) : bike?.currentOdometer ?? 0),
    [bikeFuel, bike]
  );

  const [amountStr, setAmountStr] = useState('');
  const [odometerStr, setOdometerStr] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Auto-filled defaults (editable only if user expands)
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [pricePerLitreStr, setPricePerLitreStr] = useState(() => String(defaultRate));
  const [isFullTank, setIsFullTank] = useState(true);
  const [station, setStation] = useState('');

  const amount = parseFloat(amountStr);
  const odometer = parseFloat(odometerStr);
  const pricePerLitre = parseFloat(pricePerLitreStr) || defaultRate;

  const litres = amount > 0 && pricePerLitre > 0
    ? Math.round((amount / pricePerLitre) * 100) / 100
    : 0;

  const distanceCovered = odometer > lastFuelOdo ? odometer - lastFuelOdo : 0;

  const currentEntriesWithMileage = useMemo(() => calculateMileage(bikeFuel), [bikeFuel]);
  const currentAvgMileage = useMemo(
    () => getAverageMileage(currentEntriesWithMileage),
    [currentEntriesWithMileage]
  );

  // Live preview of mileage & bike performance
  const estimatedMileage = useMemo(() => {
    if (!isFullTank || distanceCovered <= 0 || litres <= 0) return 0;
    return Math.round((distanceCovered / litres) * 100) / 100;
  }, [isFullTank, distanceCovered, litres]);

  const projectedAvgMileage = useMemo(() => {
    if (estimatedMileage <= 0) return currentAvgMileage;
    const prevCount = currentEntriesWithMileage.filter((e) => (e.calculatedMileage ?? 0) > 0).length;
    if (prevCount === 0) return estimatedMileage;
    return Math.round(((currentAvgMileage * prevCount + estimatedMileage) / (prevCount + 1)) * 100) / 100;
  }, [estimatedMileage, currentAvgMileage, currentEntriesWithMileage]);

  const performance = useMemo(
    () => getBikePerformance(estimatedMileage, currentAvgMileage),
    [estimatedMileage, currentAvgMileage]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!amount || amount <= 0) {
      toast.error('Please enter the fuel fill amount');
      return;
    }
    if (!odometer || odometer <= 0) {
      toast.error('Please enter your current km reading');
      return;
    }
    if (odometer < (bike?.initialOdometer ?? 0)) {
      toast.error(`Odometer cannot be less than ${bike?.initialOdometer} km`);
      return;
    }

    try {
      await addFuelEntry({
      bikeId,
      date,
      odometer,
      litres,
      pricePerLitre,
      totalAmount: Math.round(amount * 100) / 100,
      isFullTank,
      station: station.trim() || undefined,
      calculatedMileage: estimatedMileage > 0 ? estimatedMileage : undefined,
      notes: 'Quick fuel fill',
      });
    } catch (error) {
      console.error(error);
      toast.error('Could not save fuel entry. Check the backend connection.');
      return;
    }

    toast.success(
      estimatedMileage > 0
        ? `Saved ${litres}L · ${distanceCovered} km @ ${estimatedMileage} km/L`
        : `Saved ${formatCurrency(amount, settings.currencySymbol)} (${litres}L) at ${odometer.toLocaleString('en-IN')} km`
    );

    setAmountStr('');
    setOdometerStr('');
    if (onDone) onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Only 2 inputs required */}
      <div className={compact ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
        <FormField
          label="Fuel Fill Amount"
          required
          hint={litres > 0 ? `≈ ${litres} L @ ${formatCurrency(pricePerLitre, settings.currencySymbol)}/L` : `Rate: ${formatCurrency(pricePerLitre, settings.currencySymbol)}/L`}
        >
          <Input
            type="number"
            step="0.01"
            prefix={settings.currencySymbol}
            placeholder="e.g. 500"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            autoFocus={!compact}
          />
        </FormField>

        <FormField
          label="Current KM (Odometer)"
          required
          hint={`Last fill: ${lastFuelOdo.toLocaleString('en-IN')} km`}
        >
          <Input
            type="number"
            step="1"
            suffix="km"
            placeholder={`> ${lastFuelOdo}`}
            value={odometerStr}
            onChange={(e) => setOdometerStr(e.target.value)}
          />
        </FormField>
      </div>

      {compact && (
        <Button type="submit" className="w-full" icon={<Fuel size={15} />}>
          Save Fuel Fill
        </Button>
      )}

      {/* Auto-calculated live preview */}
      {(litres > 0 || distanceCovered > 0) && (
        <div className="rounded-xl bg-bg-elevated border border-border p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide flex items-center gap-1.5">
              <Sparkles size={13} className="text-accent-primary" />
              Auto-Calculated Summary
            </span>
            <Badge variant={performance.variant}>{performance.label}</Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-text-secondary block">Date</span>
              <span className="text-text-primary font-medium">{formatDate(date)}</span>
            </div>
            <div>
              <span className="text-text-secondary block">Fuel Added</span>
              <span className="text-accent-secondary font-semibold">{litres > 0 ? `${litres} L` : '—'}</span>
            </div>
            <div>
              <span className="text-text-secondary block">KM on Last Fill</span>
              <span className="text-text-primary font-semibold">
                {distanceCovered > 0 ? `+${formatNumber(distanceCovered, 0)} km` : '—'}
              </span>
            </div>
            <div>
              <span className="text-text-secondary block">Mileage / Avg</span>
              <span className="text-accent-primary font-semibold">
                {estimatedMileage > 0
                  ? `${estimatedMileage} km/L`
                  : currentAvgMileage > 0
                  ? `Avg ${formatNumber(currentAvgMileage, 1)} km/L`
                  : '—'}
              </span>
            </div>
          </div>

          {estimatedMileage > 0 && (
            <div className="text-[11px] text-text-secondary flex items-center justify-between pt-1 border-t border-border/60">
              <span>{performance.summary}</span>
              <span>New Avg: {formatNumber(projectedAvgMileage, 1)} km/L</span>
            </div>
          )}
        </div>
      )}

      {/* Optional advanced toggle */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1 transition-colors"
        >
          {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          {showAdvanced ? 'Hide optional details' : 'Adjust fuel rate, date or station (optional)'}
        </button>

        {!compact && (
          <span className="text-[11px] text-text-secondary flex items-center gap-1">
            <Gauge size={12} /> Auto-updates odometer &amp; expenses
          </span>
        )}
      </div>

      {showAdvanced && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-bg-secondary border border-border">
          <FormField label="Date">
            <Input type="date" max={settings.allowBackdatedEntries === false ? format(new Date(), 'yyyy-MM-dd') : undefined} value={date} onChange={(e) => setDate(e.target.value)} />
          </FormField>
          <FormField label="Fuel Price / Litre">
            <Input
              type="number"
              step="0.01"
              prefix={settings.currencySymbol}
              value={pricePerLitreStr}
              onChange={(e) => setPricePerLitreStr(e.target.value)}
            />
          </FormField>
          <FormField label="Station">
            <Input
              type="text"
              placeholder="Optional"
              value={station}
              onChange={(e) => setStation(e.target.value)}
            />
          </FormField>
          <label className="sm:col-span-3 flex items-center gap-2 text-xs text-text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={isFullTank}
              onChange={(e) => setIsFullTank(e.target.checked)}
              className="w-4 h-4 accent-accent-primary rounded"
            />
            Full tank fill-up (used for accurate mileage calculation)
          </label>
        </div>
      )}

      {!compact && (
        <div className="flex gap-3 justify-end pt-2">
          {onDone && (
            <Button type="button" variant="secondary" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button type="submit" icon={<Check size={15} />}>
            Save Fuel Fill
          </Button>
        </div>
      )}
    </form>
  );
};
