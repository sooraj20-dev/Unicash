import React, { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Bike as BikeIcon, Plus, Edit2, Trash2, CheckCircle2, AlertTriangle, ImagePlus,
  Circle, ShieldCheck
} from 'lucide-react';
import { useStore } from '../store/useStore';
import {
  Button, Modal, ConfirmDialog, FormField, Input, Select, Badge, EmptyState
} from '../components/ui';
import { formatCurrency, formatDate } from '../utils/calculations';
import type { Bike, FuelType, HealthStatus } from '../types';
import bikeSideImage from '../assets/11 Picture 2020 Honda Unicorn Price.jpg';
import bikeDetailImage from '../assets/Honda Unicorn.jpg';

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
  imageUrl: z.string().optional(),
});

type BikeFormData = z.infer<typeof bikeSchema>;

export const BikeProfilePage: React.FC = () => {
  const {
    bikes, activeBikeId, setActiveBike, addBike, updateBike, deleteBike,
    healthChecks, updateHealthCheck, addHealthCheck, settings,
  } = useStore();

  const activeBike = bikes.find((b) => b.id === activeBikeId);
  const bikeHealth = useMemo(
    () => healthChecks.filter((h) => h.bikeId === activeBikeId),
    [healthChecks, activeBikeId]
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBike, setEditingBike] = useState<Bike | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<BikeFormData>({
    resolver: zodResolver(bikeSchema) as any,
  });

  const openAdd = () => {
    setEditingBike(null);
    reset({
      name: '',
      manufacturer: '',
      model: '',
      variant: '',
      registrationNumber: '',
      registrationDate: '',
      purchaseDate: '',
      purchasePrice: 0,
      engineCapacity: 150,
      fuelType: 'Petrol',
      initialOdometer: 0,
      currentOdometer: 0,
      engineNumber: '',
      chassisNumber: '',
      notes: '',
      imageUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (bike: Bike) => {
    setEditingBike(bike);
    reset({
      name: bike.name,
      manufacturer: bike.manufacturer,
      model: bike.model,
      variant: bike.variant || '',
      registrationNumber: bike.registrationNumber,
      registrationDate: bike.registrationDate || '',
      purchaseDate: bike.purchaseDate || '',
      purchasePrice: bike.purchasePrice || 0,
      engineCapacity: bike.engineCapacity || 0,
      fuelType: bike.fuelType,
      initialOdometer: bike.initialOdometer,
      currentOdometer: bike.currentOdometer,
      engineNumber: bike.engineNumber || '',
      chassisNumber: bike.chassisNumber || '',
      notes: bike.notes || '',
      imageUrl: bike.imageUrl || '',
    });
    setModalOpen(true);
  };

  const handleBikeImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file');
      event.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Bike image must be 2 MB or smaller');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setValue('imageUrl', reader.result, { shouldDirty: true });
        toast.success('Bike image added');
      }
    };
    reader.onerror = () => toast.error('Could not read this image');
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const onSubmit = async (data: BikeFormData) => {
    if (editingBike) {
      try { await updateBike(editingBike.id, { ...data, fuelType: data.fuelType as FuelType }); }
      catch (error) { console.error(error); toast.error('Could not update motorcycle. Check the backend connection.'); return; }
      toast.success('Motorcycle updated');
    } else {
      try { await addBike({ ...data, fuelType: data.fuelType as FuelType }); }
      catch (error) { console.error(error); toast.error('Could not save motorcycle. Check the backend connection.'); return; }
      toast.success('Motorcycle added to garage');
    }
    setModalOpen(false);
  };

  const cycleHealthStatus = (id: string, current: HealthStatus) => {
    const next: HealthStatus =
      current === 'good' ? 'needs_attention' : current === 'needs_attention' ? 'not_checked' : 'good';
    updateHealthCheck(id, {
      status: next,
      checkDate: new Date().toISOString().slice(0, 10),
    });
    toast.success('Health checklist updated');
  };

  const initChecklistForBike = () => {
    if (!activeBikeId) return;
    const defaultItems = [
      'Tyres', 'Brake Condition', 'Lights', 'Indicators', 'Horn',
      'Chain', 'Battery', 'Mirrors', 'Fluid Levels', 'General Inspection'
    ];
    defaultItems.forEach((item) => {
      addHealthCheck({
        bikeId: activeBikeId,
        item,
        status: 'not_checked',
        checkDate: new Date().toISOString().slice(0, 10),
      });
    });
    toast.success('Health checklist initialized');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Garage &amp; Bike Profile</h1>
          <p className="text-sm text-text-secondary">Manage your motorcycles and inspection checklist</p>
        </div>
        <Button onClick={openAdd} icon={<Plus size={16} />}>
          Add Motorcycle
        </Button>
      </div>

      {/* Garage Bikes */}
      {bikes.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<BikeIcon size={40} />}
            title="Your garage is empty"
            description="Add your motorcycle to start tracking fuel, rides, expenses, and maintenance."
            action={<Button onClick={openAdd} icon={<Plus size={16} />}>Add Motorcycle</Button>}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bikes.map((bike, index) => {
            const isActive = bike.id === activeBikeId;
            return (
              <div
                key={bike.id}
                className={`card space-y-4 overflow-hidden transition-colors ${
                  isActive ? 'border-accent-primary/60 bg-bg-elevated/40' : ''
                }`}
              >
                <div className="relative -mx-5 -mt-5 h-36 overflow-hidden bg-[#0a0b0c] sm:h-44">
                  <img
                    src={bike.imageUrl || (index % 2 === 0 ? bikeSideImage : bikeDetailImage)}
                    alt={`${bike.name} motorcycle`}
                    className="h-full w-full object-cover object-center opacity-90 transition-transform duration-700 hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-bg-panel via-transparent to-black/10" />
                  {isActive && <span className="absolute right-3 top-3 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur">Active ride</span>}
                </div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`p-3 rounded-xl ${isActive ? 'bg-accent-primary/15 text-accent-primary' : 'bg-bg-elevated text-text-secondary'}`}>
                      <BikeIcon size={22} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-text-primary">{bike.name}</h3>
                        {isActive && <Badge variant="success">Active</Badge>}
                      </div>
                      <p className="text-xs text-text-secondary mt-0.5">
                        {bike.manufacturer} · {bike.model} {bike.variant ? `(${bike.variant})` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {!isActive && (
                      <Button size="sm" variant="secondary" onClick={() => {
                        setActiveBike(bike.id);
                        toast.success(`Switched to ${bike.name}`);
                      }}>
                        Select
                      </Button>
                    )}
                    <button
                      onClick={() => openEdit(bike)}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-accent-primary hover:bg-bg-elevated"
                      title="Edit bike"
                    >
                      <Edit2 size={15} />
                    </button>
                    <button
                      onClick={() => setDeleteId(bike.id)}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-danger hover:bg-bg-elevated"
                      title="Remove bike"
                      aria-label={`Remove ${bike.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-bg-elevated rounded-lg p-3 text-xs">
                  <div>
                    <span className="text-text-secondary block">Registration</span>
                    <span className="font-mono font-medium text-text-primary">{bike.registrationNumber}</span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Odometer</span>
                    <span className="font-medium text-accent-primary">{bike.currentOdometer.toLocaleString('en-IN')} km</span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Engine / Fuel</span>
                    <span className="text-text-primary">
                      {bike.engineCapacity ? `${bike.engineCapacity} CC · ` : ''}{bike.fuelType}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Purchase Date</span>
                    <span className="text-text-primary">{bike.purchaseDate ? formatDate(bike.purchaseDate) : '—'}</span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Purchase Price</span>
                    <span className="text-text-primary">
                      {bike.purchasePrice ? formatCurrency(bike.purchasePrice, settings.currencySymbol) : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Engine No.</span>
                    <span className="font-mono text-text-primary truncate block">{bike.engineNumber || '—'}</span>
                  </div>
                </div>

                {bike.notes && (
                  <p className="text-xs text-text-secondary">{bike.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bike Health Checklist */}
      {activeBike && (
        <div className="card space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-accent-primary" />
              <div>
                <h2 className="font-semibold text-text-primary">Bike Health Checklist</h2>
                <p className="text-xs text-text-secondary">Click any item to cycle status: Good → Needs Attention → Not Checked</p>
              </div>
            </div>
            {bikeHealth.length === 0 && (
              <Button size="sm" onClick={initChecklistForBike}>Initialize Checklist</Button>
            )}
          </div>

          {bikeHealth.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {bikeHealth.map((hc) => (
                <button
                  key={hc.id}
                  onClick={() => cycleHealthStatus(hc.id, hc.status)}
                  className="flex items-center justify-between p-3 rounded-xl bg-bg-elevated border border-border hover:border-accent-primary/50 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    {hc.status === 'good' ? (
                      <CheckCircle2 size={18} className="text-accent-primary flex-shrink-0" />
                    ) : hc.status === 'needs_attention' ? (
                      <AlertTriangle size={18} className="text-warn flex-shrink-0" />
                    ) : (
                      <Circle size={18} className="text-text-secondary flex-shrink-0" />
                    )}
                    <div>
                      <div className="text-sm font-medium text-text-primary">{hc.item}</div>
                      <div className="text-[11px] text-text-secondary">
                        Checked {formatDate(hc.checkDate)}
                      </div>
                    </div>
                  </div>
                  <Badge
                    variant={
                      hc.status === 'good' ? 'success' : hc.status === 'needs_attention' ? 'warning' : 'muted'
                    }
                  >
                    {hc.status === 'good' ? 'Checked' : hc.status === 'needs_attention' ? 'Attention' : 'Pending'}
                  </Badge>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Bike Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBike ? 'Edit Motorcycle' : 'Add Motorcycle'}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Bike Name" required error={errors.name?.message}>
              <Input placeholder="e.g. Royal Enfield Classic 350" {...register('name')} />
            </FormField>
            <FormField label="Manufacturer" required error={errors.manufacturer?.message}>
              <Input placeholder="e.g. Royal Enfield" {...register('manufacturer')} />
            </FormField>
            <FormField label="Model" required error={errors.model?.message}>
              <Input placeholder="e.g. Classic 350" {...register('model')} />
            </FormField>
            <FormField label="Variant">
              <Input placeholder="e.g. Signals Despatch" {...register('variant')} />
            </FormField>
            <FormField label="Registration Number" required error={errors.registrationNumber?.message}>
              <Input placeholder="e.g. KA 05 MJ 7842" {...register('registrationNumber')} />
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
            <FormField label="Purchase Price">
              <Input type="number" prefix={settings.currencySymbol} {...register('purchasePrice')} />
            </FormField>
            <FormField label="Purchase Date">
              <Input type="date" {...register('purchaseDate')} />
            </FormField>
            <FormField label="Registration Date">
              <Input type="date" {...register('registrationDate')} />
            </FormField>
            <FormField label="Initial Odometer" required error={errors.initialOdometer?.message}>
              <Input type="number" suffix="km" {...register('initialOdometer')} />
            </FormField>
            <FormField label="Current Odometer" required error={errors.currentOdometer?.message}>
              <Input type="number" suffix="km" {...register('currentOdometer')} />
            </FormField>
            <FormField label="Engine Number (Optional)">
              <Input {...register('engineNumber')} />
            </FormField>
            <FormField label="Chassis Number (Optional)">
              <Input {...register('chassisNumber')} />
            </FormField>
          </div>
          <input type="hidden" {...register('imageUrl')} />
          <FormField label="Bike Photo" hint="Choose a JPG, PNG, or other image up to 2 MB.">
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-bg-elevated p-3 sm:flex-row sm:items-center">
              <img
                src={watch('imageUrl') || bikeSideImage}
                alt="Bike preview"
                className="h-32 w-full rounded-xl bg-bg-secondary object-cover sm:w-52"
              />
              <label className="btn-secondary relative inline-flex cursor-pointer items-center justify-center gap-2 self-start">
                <ImagePlus size={16} />
                {watch('imageUrl') ? 'Change bike photo' : 'Upload bike photo'}
                <input type="file" accept="image/*" className="sr-only" onChange={handleBikeImage} />
              </label>
            </div>
          </FormField>
          <FormField label="Notes">
            <textarea rows={2} className="form-input" {...register('notes')} />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editingBike ? 'Update Bike' : 'Add Bike'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) {
            try { await deleteBike(deleteId); }
            catch (error) { console.error(error); toast.error('Could not remove motorcycle. Check the backend connection.'); return; }
            toast.success('Motorcycle removed');
            setDeleteId(null);
          }
        }}
        title="Remove Motorcycle"
        message="Remove this bike and its fuel, ride, expense, maintenance, document, reminder, and budget records from this device?"
        confirmLabel="Remove"
      />
    </div>
  );
};

export default BikeProfilePage;
