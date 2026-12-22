import React, { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  FileText, Plus, Edit2, Trash2, AlertTriangle, Clock,
  ShieldCheck, Upload, Eye, EyeOff, Download, X, Paperclip
} from 'lucide-react';
import { useStore } from '../store/useStore';
import {
  Button, Modal, ConfirmDialog, FormField, Input, Select, EmptyState, Badge
} from '../components/ui';
import {
  formatDate, getDocumentStatus, daysUntilExpiry, documentTypeLabel
} from '../utils/calculations';
import {
  readDocumentFile, getDocumentFileKind, getDocumentDownloadName
} from '../utils/documentFiles';
import type { VehicleDocument, DocumentType } from '../types';

const docSchema = z.object({
  documentType: z.enum(['insurance', 'puc', 'rc', 'driving_licence', 'other']),
  documentName: z.string().min(2, 'Document name is required'),
  issueDate: z.string().optional(),
  expiryDate: z.string().optional(),
  documentNumber: z.string().optional(),
  filePath: z.string().optional(),
  notes: z.string().optional(),
});

type DocFormData = z.infer<typeof docSchema>;

const docTypeOptions = [
  { value: 'insurance', label: 'Insurance' },
  { value: 'puc', label: 'PUC (Pollution Under Control)' },
  { value: 'rc', label: 'RC (Registration Certificate)' },
  { value: 'driving_licence', label: 'Driving Licence' },
  { value: 'other', label: 'Other' },
];

const maskDocNumber = (num?: string): string => {
  if (!num) return '—';
  if (num.length <= 6) return num;
  return `${num.slice(0, 3)}${'*'.repeat(Math.max(4, num.length - 6))}${num.slice(-3)}`;
};

export const DocumentsPage: React.FC = () => {
  const {
    documents, activeBikeId, addDocument, updateDocument, deleteDocument,
  } = useStore();

  const bikeDocs = useMemo(
    () => documents.filter((d) => d.bikeId === activeBikeId),
    [documents, activeBikeId]
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<VehicleDocument | null>(null);
  const [viewingDoc, setViewingDoc] = useState<VehicleDocument | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [filterType, setFilterType] = useState<string>('all');

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DocFormData>({
    resolver: zodResolver(docSchema),
    defaultValues: {
      documentType: 'insurance',
      documentName: '',
      issueDate: '',
      expiryDate: '',
      documentNumber: '',
      filePath: '',
      notes: '',
    },
  });

  const attachedFilePath = watch('filePath');
  const attachedFileKind = getDocumentFileKind(attachedFilePath);

  const stats = useMemo(() => {
    let expired = 0;
    let expiringSoon = 0;
    let valid = 0;
    bikeDocs.forEach((doc) => {
      const s = getDocumentStatus(doc.expiryDate);
      if (s === 'expired') expired++;
      else if (s === 'expiring_soon') expiringSoon++;
      else if (s === 'valid') valid++;
    });
    return { expired, expiringSoon, valid };
  }, [bikeDocs]);

  const filteredDocs = useMemo(() => {
    return bikeDocs
      .filter((d) => filterType === 'all' || d.documentType === filterType)
      .sort((a, b) => {
        if (!a.expiryDate) return 1;
        if (!b.expiryDate) return -1;
        return a.expiryDate.localeCompare(b.expiryDate);
      });
  }, [bikeDocs, filterType]);

  const openAdd = () => {
    setEditingDoc(null);
    reset({
      documentType: 'insurance',
      documentName: '',
      issueDate: '',
      expiryDate: '',
      documentNumber: '',
      filePath: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (doc: VehicleDocument) => {
    setEditingDoc(doc);
    reset({
      documentType: doc.documentType,
      documentName: doc.documentName,
      issueDate: doc.issueDate || '',
      expiryDate: doc.expiryDate || '',
      documentNumber: doc.documentNumber || '',
      filePath: doc.filePath || '',
      notes: doc.notes || '',
    });
    setModalOpen(true);
  };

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

  const onSubmit = async (data: DocFormData) => {
    try {
      if (editingDoc) {
        await updateDocument(editingDoc.id, {
          ...data,
          documentType: data.documentType as DocumentType,
        });
        toast.success('Document updated');
      } else {
        await addDocument({
          bikeId: activeBikeId,
          ...data,
          documentType: data.documentType as DocumentType,
        });
        toast.success('Document saved');
      }
      setModalOpen(false);
    } catch (error) {
      console.error('Failed to save document', error);
      toast.error('Could not save document. Check that the backend is running.');
    }
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Documents &amp; Compliance</h1>
          <p className="text-sm text-text-secondary">Track insurance, PUC, RC, and driving licence expiry dates</p>
        </div>
        <Button onClick={openAdd} icon={<Plus size={16} />}>
          Add Document
        </Button>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card flex items-center gap-3 border-danger/30 bg-danger/5">
          <div className="p-2.5 rounded-lg bg-danger/10 text-danger">
            <AlertTriangle size={20} />
          </div>
          <div>
            <div className="text-xl font-bold text-danger">{stats.expired}</div>
            <div className="text-xs text-text-secondary">Expired Documents</div>
          </div>
        </div>
        <div className="card flex items-center gap-3 border-warn/30 bg-warn/5">
          <div className="p-2.5 rounded-lg bg-warn/10 text-warn">
            <Clock size={20} />
          </div>
          <div>
            <div className="text-xl font-bold text-warn">{stats.expiringSoon}</div>
            <div className="text-xs text-text-secondary">Expiring Within 30 Days</div>
          </div>
        </div>
        <div className="card flex items-center gap-3 border-accent-primary/30 bg-accent-primary/5">
          <div className="p-2.5 rounded-lg bg-accent-primary/10 text-accent-primary">
            <ShieldCheck size={20} />
          </div>
          <div>
            <div className="text-xl font-bold text-accent-primary">{stats.valid}</div>
            <div className="text-xs text-text-secondary">Valid Documents</div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {[{ value: 'all', label: 'All' }, ...docTypeOptions].map((opt) => (
          <button
            key={opt.value}
            onClick={() => setFilterType(opt.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              filterType === opt.value
                ? 'bg-accent-primary/10 border-accent-primary text-accent-primary'
                : 'bg-bg-panel border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Document Cards */}
      {filteredDocs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<FileText size={40} />}
            title="No documents found"
            description="Add your vehicle insurance, PUC certificate, RC, and driving licence to monitor expiry dates."
            action={<Button onClick={openAdd} icon={<Plus size={16} />}>Add Document</Button>}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDocs.map((doc) => {
            const status = getDocumentStatus(doc.expiryDate);
            const days = daysUntilExpiry(doc.expiryDate);
            const isRevealed = !!revealedIds[doc.id];

            const statusBadge =
              status === 'expired' ? (
                <Badge variant="danger">Expired</Badge>
              ) : status === 'expiring_soon' ? (
                <Badge variant="warning">Expiring Soon</Badge>
              ) : status === 'valid' ? (
                <Badge variant="success">Valid</Badge>
              ) : (
                <Badge variant="muted">No Expiry</Badge>
              );

            return (
              <div key={doc.id} className="card flex flex-col justify-between gap-4 hover:border-text-secondary/40 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-bg-elevated text-accent-secondary mt-0.5">
                      <FileText size={20} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-text-primary">{doc.documentName}</h3>
                        {statusBadge}
                      </div>
                      <div className="mt-1">
                        <Badge variant="info">{documentTypeLabel[doc.documentType] || doc.documentType}</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(doc)}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-accent-primary hover:bg-bg-elevated transition-colors"
                      title="Edit document"
                    >
                      <Edit2 size={15} />
                    </button>
                    <button
                      onClick={() => setDeleteId(doc.id)}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-danger hover:bg-bg-elevated transition-colors"
                      title="Delete document"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 bg-bg-elevated rounded-lg p-3 text-xs">
                  <div>
                    <span className="text-text-secondary block">Document Number</span>
                    <div className="flex items-center gap-1.5 mt-0.5 font-mono text-text-primary">
                      <span>{isRevealed ? (doc.documentNumber || '—') : maskDocNumber(doc.documentNumber)}</span>
                      {doc.documentNumber && (
                        <button
                          onClick={() => toggleReveal(doc.id)}
                          className="text-text-secondary hover:text-text-primary"
                          title={isRevealed ? 'Hide number' : 'Reveal number'}
                        >
                          {isRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Status</span>
                    <span className={`font-medium mt-0.5 block ${
                      days === null ? 'text-text-secondary' :
                      days < 0 ? 'text-danger' :
                      days <= 30 ? 'text-warn' : 'text-accent-primary'
                    }`}>
                      {days === null
                        ? 'Lifetime / No expiry'
                        : days < 0
                        ? `Expired ${Math.abs(days)} days ago`
                        : days === 0
                        ? 'Expires today'
                        : `${days} days remaining`}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Issue Date</span>
                    <span className="text-text-primary mt-0.5 block">
                      {doc.issueDate ? formatDate(doc.issueDate) : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Expiry Date</span>
                    <span className="text-text-primary mt-0.5 block">
                      {doc.expiryDate ? formatDate(doc.expiryDate) : '—'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-xs text-text-secondary">
                  <p className="truncate flex-1">{doc.notes || (doc.filePath ? 'Digital copy saved' : 'No digital copy attached')}</p>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {doc.filePath ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setViewingDoc(doc)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent-primary/10 text-accent-primary hover:bg-accent-primary/20 font-medium transition-colors"
                        >
                          <Eye size={13} /> View Document
                        </button>
                        <a
                          href={doc.filePath}
                          download={getDocumentDownloadName(doc.documentName, doc.filePath)}
                          className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors"
                          title="Download document"
                        >
                          <Download size={14} />
                        </a>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openEdit(doc)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-bg-elevated text-text-secondary hover:text-text-primary border border-border transition-colors"
                      >
                        <Upload size={12} /> Attach Copy
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDoc ? 'Edit Document' : 'Add Document'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField label="Document Type" required error={errors.documentType?.message}>
            <Select options={docTypeOptions} {...register('documentType')} />
          </FormField>

          <FormField label="Document Name" required error={errors.documentName?.message}>
            <Input placeholder="e.g. HDFC ERGO Comprehensive Insurance" {...register('documentName')} />
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Issue Date" error={errors.issueDate?.message}>
              <Input type="date" {...register('issueDate')} />
            </FormField>
            <FormField label="Expiry Date" error={errors.expiryDate?.message}>
              <Input type="date" {...register('expiryDate')} />
            </FormField>
          </div>

          <FormField label="Document / Policy Number" error={errors.documentNumber?.message}>
            <Input placeholder="e.g. KA05MJ7842" {...register('documentNumber')} />
          </FormField>

          <FormField label="Digital Copy (PDF / Image, max 5MB)" hint="Saved with your vehicle document record">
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
                <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-bg-elevated border border-border text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {attachedFileKind === 'image' ? (
                      <img
                        src={attachedFilePath}
                        alt="Attached preview"
                        className="w-10 h-10 rounded object-cover border border-border flex-shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded bg-accent-primary/10 text-accent-primary flex items-center justify-center flex-shrink-0">
                        <Paperclip size={16} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-text-primary font-medium truncate">
                        {attachedFileKind === 'pdf'
                          ? 'PDF document attached'
                          : attachedFileKind === 'image'
                          ? 'Image attached'
                          : 'File attached'}
                      </div>
                      <div className="text-text-secondary">Ready to save</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setValue('filePath', '', { shouldDirty: true })}
                    className="p-1 rounded-md text-text-secondary hover:text-danger hover:bg-bg-panel transition-colors"
                    title="Remove attachment"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
          </FormField>

          <FormField label="Notes" error={errors.notes?.message}>
            <textarea
              rows={2}
              className="form-input"
              placeholder="Policy details, agent contact, renewal reminders..."
              {...register('notes')}
            />
          </FormField>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {editingDoc ? 'Update Document' : 'Save Document'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Digital Document Viewer Modal */}
      <Modal
        open={!!viewingDoc}
        onClose={() => setViewingDoc(null)}
        title={viewingDoc?.documentName || 'Digital Document'}
        size="lg"
      >
        {viewingDoc && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="info">
                  {documentTypeLabel[viewingDoc.documentType] || viewingDoc.documentType}
                </Badge>
                {(() => {
                  const status = getDocumentStatus(viewingDoc.expiryDate);
                  if (status === 'expired') return <Badge variant="danger">Expired</Badge>;
                  if (status === 'expiring_soon') return <Badge variant="warning">Expiring Soon</Badge>;
                  if (status === 'valid') return <Badge variant="success">Valid</Badge>;
                  return <Badge variant="muted">No Expiry</Badge>;
                })()}
              </div>
              <div className="flex items-center gap-2">
                {viewingDoc.filePath && (
                  <a
                    href={viewingDoc.filePath}
                    download={getDocumentDownloadName(viewingDoc.documentName, viewingDoc.filePath)}
                    className="btn-primary text-xs px-3 py-1.5 inline-flex items-center gap-1.5"
                  >
                    <Download size={14} /> Download
                  </a>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<Edit2 size={14} />}
                  onClick={() => {
                    const docToEdit = viewingDoc;
                    setViewingDoc(null);
                    openEdit(docToEdit);
                  }}
                >
                  Edit
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-bg-elevated rounded-lg p-3 text-xs">
              <div>
                <span className="text-text-secondary block">Document Number</span>
                <span className="font-mono text-text-primary mt-0.5 block">
                  {viewingDoc.documentNumber || '—'}
                </span>
              </div>
              <div>
                <span className="text-text-secondary block">Issue Date</span>
                <span className="text-text-primary mt-0.5 block">
                  {viewingDoc.issueDate ? formatDate(viewingDoc.issueDate) : '—'}
                </span>
              </div>
              <div>
                <span className="text-text-secondary block">Expiry Date</span>
                <span className="text-text-primary mt-0.5 block">
                  {viewingDoc.expiryDate ? formatDate(viewingDoc.expiryDate) : 'Lifetime / No expiry'}
                </span>
              </div>
            </div>

            {viewingDoc.filePath ? (
              <div className="rounded-xl border border-border bg-bg-elevated overflow-hidden">
                {getDocumentFileKind(viewingDoc.filePath) === 'image' ? (
                  <img
                    src={viewingDoc.filePath}
                    alt={viewingDoc.documentName}
                    className="w-full max-h-[60vh] object-contain mx-auto"
                  />
                ) : getDocumentFileKind(viewingDoc.filePath) === 'pdf' ? (
                  <iframe
                    src={viewingDoc.filePath}
                    title={viewingDoc.documentName}
                    className="w-full h-[60vh] bg-white"
                  />
                ) : (
                  <div className="p-8 text-center text-sm text-text-secondary">
                    <p className="mb-3">Preview is not available for this file format.</p>
                    <a
                      href={viewingDoc.filePath}
                      download={getDocumentDownloadName(viewingDoc.documentName, viewingDoc.filePath)}
                      className="text-accent-primary hover:underline inline-flex items-center gap-1.5"
                    >
                      <Download size={14} /> Download file to view
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-8 rounded-xl border border-dashed border-border text-center text-sm text-text-secondary">
                No digital copy attached yet. Click Edit to upload a PDF or image.
              </div>
            )}

            {viewingDoc.notes && (
              <div className="text-xs text-text-secondary bg-bg-elevated rounded-lg p-3">
                <span className="font-medium text-text-primary block mb-1">Notes</span>
                <p>{viewingDoc.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) {
            try {
              await deleteDocument(deleteId);
              toast.success('Document deleted');
            } catch (error) {
              console.error('Failed to delete document', error);
              toast.error('Could not delete document');
            }
          }
        }}
        title="Delete Document"
        message="Are you sure you want to delete this document record? This action cannot be undone."
        confirmLabel="Delete"
      />
    </div>
  );
};

export default DocumentsPage;
