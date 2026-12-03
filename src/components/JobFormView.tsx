import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { upsertInkCode } from '../db';
import { useVoiceDictation } from '../hooks/useVoiceDictation';
import type { Client, InkCatalogItem, Job, JobImage, Technique } from '../types';
import {
  generateId,
  getTodayDateString,
  normalizeInkCode,
  normalizeText,
} from '../utils/format';
import { compressImageFile } from '../utils/imageCompression';
import { ClientModal } from './ClientModal';
import { ImageLightbox } from './ImageLightbox';

interface JobFormViewProps {
  clients: Client[];
  inkCatalog: InkCatalogItem[];
  editingJob: Job | null;
  preselectedClientId: string | null;
  onSaveJob: (job: Job) => Promise<void>;
  onCreateClientInline: (client: Client) => Promise<void>;
  onInkCatalogUpdated: () => Promise<void>;
  onCancelEdit: () => void;
}

export const JobFormView: React.FC<JobFormViewProps> = ({
  clients,
  inkCatalog,
  editingJob,
  preselectedClientId,
  onSaveJob,
  onCreateClientInline,
  onInkCatalogUpdated,
  onCancelEdit,
}) => {
  const [clientId, setClientId] = useState<string>('');
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [quickClientModalOpen, setQuickClientModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [technique, setTechnique] = useState<Technique>('Serigrafía');
  const [dates, setDates] = useState<string[]>([getTodayDateString()]);
  const [extraDateInput, setExtraDateInput] = useState('');

  const [inkCodes, setInkCodes] = useState<string[]>([]);
  const [inkInput, setInkInput] = useState('');
  const [inkSuggestionsOpen, setInkSuggestionsOpen] = useState(false);

  const [images, setImages] = useState<JobImage[]>([]);
  const [photoSizesKB, setPhotoSizesKB] = useState<Record<string, number>>({});
  const [compressingPhotos, setCompressingPhotos] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [observations, setObservations] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const clientPickerRef = useRef<HTMLDivElement>(null);
  const inkPickerRef = useRef<HTMLDivElement>(null);

  // Sync form when editingJob or preselectedClientId changes
  useEffect(() => {
    if (editingJob) {
      setClientId(editingJob.clientId);
      setTitle(editingJob.title);
      setTechnique(editingJob.technique);
      setDates(
        editingJob.dates.length > 0
          ? [...editingJob.dates].sort((a, b) => b.localeCompare(a))
          : [getTodayDateString()]
      );
      setInkCodes([...editingJob.inkCodes]);
      setImages([...editingJob.images]);
      setObservations(editingJob.observations);
      setPhotoSizesKB({});
      setFormError(null);
      setPhotoError(null);
    } else {
      setClientId(preselectedClientId ?? '');
      setTitle('');
      setTechnique('Serigrafía');
      setDates([getTodayDateString()]);
      setExtraDateInput('');
      setInkCodes([]);
      setInkInput('');
      setImages([]);
      setPhotoSizesKB({});
      setObservations('');
      setFormError(null);
      setPhotoError(null);
    }
  }, [editingJob, preselectedClientId]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (clientPickerRef.current && !clientPickerRef.current.contains(e.target as Node)) {
        setClientDropdownOpen(false);
      }
      if (inkPickerRef.current && !inkPickerRef.current.contains(e.target as Node)) {
        setInkSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  // Voice dictation appending cleanly to observations
  const handleVoiceFinal = useCallback((spoken: string) => {
    setObservations((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return spoken;
      const needsSpace = !trimmed.endsWith('\n') && !trimmed.endsWith(' ');
      return `${trimmed}${needsSpace ? ' ' : ''}${spoken}`;
    });
  }, []);

  const voice = useVoiceDictation(handleVoiceFinal);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId),
    [clients, clientId]
  );

  const filteredClients = useMemo(() => {
    const q = normalizeText(clientSearch);
    if (!q) return clients;
    return clients.filter((c) => normalizeText(c.name).includes(q));
  }, [clients, clientSearch]);

  const inkSuggestions = useMemo(() => {
    const q = normalizeText(inkInput);
    return inkCatalog
      .filter((item) => !inkCodes.includes(item.code))
      .filter((item) => !q || normalizeText(item.code).includes(q))
      .slice(0, 8);
  }, [inkCatalog, inkCodes, inkInput]);

  const handleAddInk = async (rawValue?: string) => {
    const code = normalizeInkCode(rawValue ?? inkInput);
    if (!code) return;
    if (!inkCodes.includes(code)) {
      setInkCodes((prev) => [...prev, code]);
    }
    setInkInput('');
    setInkSuggestionsOpen(false);
    try {
      await upsertInkCode(code);
      await onInkCatalogUpdated();
    } catch {
      // Catalog will also sync on saveJob
    }
  };

  const handleRemoveInk = (code: string) => {
    setInkCodes((prev) => prev.filter((c) => c !== code));
  };

  const handlePrimaryDateChange = (newDate: string) => {
    if (!newDate) return;
    setDates((prev) => {
      const next = [...prev];
      next[0] = newDate;
      return Array.from(new Set(next));
    });
  };

  const handleAddExtraDate = () => {
    const d = extraDateInput || getTodayDateString();
    if (!dates.includes(d)) {
      setDates((prev) => [...prev, d]);
    }
    setExtraDateInput('');
  };

  const handleRemoveDate = (dateToRemove: string) => {
    if (dates.length <= 1) return;
    setDates((prev) => prev.filter((d) => d !== dateToRemove));
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setPhotoError(null);
    setCompressingPhotos(true);

    const files = Array.from(fileList);
    const addedImages: JobImage[] = [];
    const newSizes: Record<string, number> = {};
    let failedCount = 0;

    for (const file of files) {
      try {
        const result = await compressImageFile(file);
        addedImages.push(result.image);
        newSizes[result.image.id] = result.sizeKB;
      } catch {
        failedCount++;
      }
    }

    if (addedImages.length > 0) {
      setImages((prev) => [...prev, ...addedImages]);
      setPhotoSizesKB((prev) => ({ ...prev, ...newSizes }));
    }
    if (failedCount > 0) {
      setPhotoError(
        failedCount === 1
          ? 'No se pudo procesar 1 imagen. Intenta con otra foto.'
          : `No se pudieron procesar ${failedCount} imágenes.`
      );
    }

    setCompressingPhotos(false);
    // Reset file inputs so selecting the same file again fires onChange
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const handleRemovePhoto = (photoId: string) => {
    setImages((prev) => prev.filter((img) => img.id !== photoId));
  };

  const handleQuickCreateClient = async (newClient: Client) => {
    await onCreateClientInline(newClient);
    setClientId(newClient.id);
    setClientSearch('');
    setClientDropdownOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (voice.isListening) {
      voice.stopListening();
    }

    if (!clientId) {
      setFormError('Selecciona un cliente o crea uno nuevo antes de guardar.');
      return;
    }

    if (!title.trim()) {
      setFormError('Escribe un nombre para el trabajo.');
      return;
    }

    // Include any pending ink code typed into the input box
    const pendingInk = normalizeInkCode(inkInput);
    const finalInks = pendingInk && !inkCodes.includes(pendingInk)
      ? [...inkCodes, pendingInk]
      : inkCodes;

    const finalDates =
      dates.filter(Boolean).length > 0 ? dates.filter(Boolean) : [getTodayDateString()];

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const jobToSave: Job = {
        id: editingJob?.id ?? generateId(),
        clientId,
        title: title.trim(),
        technique,
        dates: finalDates,
        inkCodes: finalInks,
        observations: observations.trim(),
        images,
        createdAt: editingJob?.createdAt ?? now,
        updatedAt: now,
      };
      await onSaveJob(jobToSave);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el trabajo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            {editingJob ? 'Editar trabajo' : 'Nuevo trabajo'}
          </h1>
          <p className="text-sm text-zinc-600 mt-0.5">
            {editingJob
              ? 'Actualiza tintas, fechas, fotos u observaciones del estampado.'
              : 'Registro rápido de producción para taller.'}
          </p>
        </div>

        {editingJob && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap"
          >
            Cancelar
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. CLIENT SELECTOR WITH SEARCH + INLINE CREATE */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-4">
          <div ref={clientPickerRef} className="relative">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-sm font-semibold text-zinc-800">
                Cliente <span className="text-orange-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => setQuickClientModalOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-orange-700 hover:text-orange-800 px-2 py-1 rounded-lg hover:bg-orange-50 transition-colors whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>+ Crear cliente nuevo</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setClientDropdownOpen((o) => !o)}
              aria-expanded={clientDropdownOpen}
              className={`w-full min-h-[50px] rounded-xl border bg-white px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                clientDropdownOpen
                  ? 'border-orange-600 ring-2 ring-orange-600/20'
                  : 'border-zinc-300 hover:border-zinc-400'
              }`}
            >
              <span
                className={`text-base truncate ${
                  selectedClient ? 'font-semibold text-zinc-950' : 'text-zinc-400'
                }`}
              >
                {selectedClient ? selectedClient.name : 'Seleccionar cliente...'}
              </span>
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-zinc-400 transition-transform ${
                  clientDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {clientDropdownOpen && (
              <div className="absolute left-0 right-0 mt-1.5 z-30 rounded-xl border border-zinc-200 bg-white shadow-lg overflow-hidden">
                <div className="p-2 border-b border-zinc-100">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Buscar cliente..."
                      autoFocus
                      className="w-full min-h-[42px] rounded-lg border border-zinc-200 bg-zinc-50 pl-9 pr-3 py-1.5 text-sm text-zinc-950 focus:border-orange-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100">
                  {filteredClients.length === 0 ? (
                    <div className="p-3 text-center text-sm text-zinc-500">
                      No se encontraron clientes.
                    </div>
                  ) : (
                    filteredClients.map((c) => {
                      const isSelected = c.id === clientId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setClientId(c.id);
                            setClientDropdownOpen(false);
                            setClientSearch('');
                          }}
                          className={`w-full min-h-[46px] px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? 'bg-orange-50 font-semibold text-orange-900'
                              : 'text-zinc-900 hover:bg-zinc-50'
                          }`}
                        >
                          <span className="truncate">{c.name}</span>
                          {isSelected && <Check className="h-4 w-4 shrink-0 text-orange-600" />}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="p-2 border-t border-zinc-200 bg-zinc-50">
                  <button
                    type="button"
                    onClick={() => {
                      setClientDropdownOpen(false);
                      setQuickClientModalOpen(true);
                    }}
                    className="w-full min-h-[44px] rounded-lg bg-zinc-950 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-zinc-800 transition-colors"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>
                      {clientSearch.trim()
                        ? `Crear "${clientSearch.trim()}"`
                        : '+ Crear cliente nuevo'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. JOB TITLE */}
          <div>
            <label htmlFor="job-title" className="block text-sm font-semibold text-zinc-800 mb-1.5">
              Nombre del trabajo <span className="text-orange-600">*</span>
            </label>
            <input
              id="job-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Camisetas espalda 3 tintas, Sudaderas logo pecho..."
              className="w-full min-h-[50px] rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-base text-zinc-950 placeholder:text-zinc-400 focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-600/20"
            />
          </div>

          {/* 3. LARGE TECHNIQUE SELECTOR */}
          <div>
            <span className="block text-sm font-semibold text-zinc-800 mb-1.5">
              Técnica de estampado
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {(['Serigrafía', 'DTF'] as Technique[]).map((option) => {
                const active = technique === option;
                const activeClass =
                  option === 'DTF'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-orange-600 text-white border-orange-600';

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setTechnique(option)}
                    aria-pressed={active}
                    className={`min-h-[56px] rounded-xl border-2 px-4 py-3 text-base font-bold transition-all active:scale-[0.98] ${
                      active
                        ? activeClass
                        : 'bg-white text-zinc-800 border-zinc-300 hover:border-zinc-500'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. DATES & REPETITIONS */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-3.5">
          <div>
            <label htmlFor="job-main-date" className="block text-sm font-semibold text-zinc-800 mb-1.5">
              Fecha principal
            </label>
            <input
              id="job-main-date"
              type="date"
              value={dates[0] ?? getTodayDateString()}
              onChange={(e) => handlePrimaryDateChange(e.target.value)}
              className="w-full min-h-[50px] rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-base tabular-nums text-zinc-950 focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-600/20"
            />
          </div>

          {/* Extra repetition dates */}
          <div className="pt-2 border-t border-zinc-100 space-y-2.5">
            <label htmlFor="job-extra-date" className="block text-xs font-semibold text-zinc-600">
              Añadir fecha de repetición (opcional)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="job-extra-date"
                type="date"
                value={extraDateInput}
                onChange={(e) => setExtraDateInput(e.target.value)}
                className="flex-1 min-h-[46px] rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-zinc-950 focus:border-orange-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddExtraDate}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Añadir</span>
              </button>
            </div>

            {dates.length > 1 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {dates.map((d, idx) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 pl-2.5 pr-1 py-1 font-mono text-xs font-semibold tabular-nums text-zinc-800"
                  >
                    <span>
                      {d} {idx === 0 ? '(Principal)' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDate(d)}
                      aria-label={`Quitar fecha ${d}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200 hover:text-zinc-950"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 5. INK CODE MANAGER WITH AUTOCOMPLETE */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-3">
          <div>
            <label htmlFor="ink-code-input" className="block text-sm font-semibold text-zinc-800">
              Códigos de tinta
            </label>
            <p className="text-xs text-zinc-500 mt-0.5">
              Escribe un código propio (ej. BL-01, PANTONE 485, NEGRO-PLAST) y pulsa Enter o +.
            </p>
          </div>

          <div ref={inkPickerRef} className="relative">
            <div className="flex items-center gap-2">
              <input
                id="ink-code-input"
                type="text"
                value={inkInput}
                onFocus={() => setInkSuggestionsOpen(true)}
                onChange={(e) => {
                  setInkInput(e.target.value);
                  setInkSuggestionsOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddInk();
                  }
                }}
                placeholder="Añadir código de tinta..."
                autoComplete="off"
                className="flex-1 min-h-[50px] rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-base uppercase text-zinc-950 placeholder:normal-case placeholder:font-sans placeholder:text-zinc-400 focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-600/20"
              />
              <button
                type="button"
                onClick={() => void handleAddInk()}
                aria-label="Añadir código de tinta"
                className="flex h-[50px] w-[54px] shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-white hover:bg-zinc-800 active:scale-[0.97] transition"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>

            {/* Autocomplete suggestions from inkCatalog */}
            {inkSuggestionsOpen && inkSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 z-20 rounded-xl border border-zinc-200 bg-white shadow-lg overflow-hidden">
                <p className="px-3 py-1.5 text-[11px] font-semibold text-zinc-500 bg-zinc-50 border-b border-zinc-100">
                  Catálogo de tintas del taller
                </p>
                <div className="max-h-48 overflow-y-auto divide-y divide-zinc-100">
                  {inkSuggestions.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => void handleAddInk(item.code)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-left flex items-center justify-between gap-2 hover:bg-orange-50 transition-colors"
                    >
                      <span className="font-mono text-sm font-semibold text-zinc-950">
                        {item.code}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-zinc-400">
                        {item.usageCount} {item.usageCount === 1 ? 'uso' : 'usos'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Removable Ink Chips */}
          {inkCodes.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {inkCodes.map((code) => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-100 pl-3 pr-1 py-1 font-mono text-sm font-semibold text-zinc-950"
                >
                  <span>{code}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveInk(code)}
                    aria-label={`Quitar tinta ${code}`}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200 hover:text-zinc-950"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* 6. PHOTOS WITH MANDATORY CANVAS COMPRESSION */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-3.5">
          <div>
            <h2 className="text-sm font-semibold text-zinc-800">Fotos del estampado</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Se optimizan automáticamente a 1200 px (WebP/JPEG) para ahorrar espacio sin perder detalle.
            </p>
          </div>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleFilesSelected(e.target.files)}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => void handleFilesSelected(e.target.files)}
            className="hidden"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={compressingPhotos}
              className="min-h-[54px] rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-100 active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Camera className="h-5 w-5 text-orange-600 shrink-0" />
              <span>Cámara</span>
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              disabled={compressingPhotos}
              className="min-h-[54px] rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-100 active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <ImagePlus className="h-5 w-5 text-zinc-700 shrink-0" />
              <span>Galería</span>
            </button>
          </div>

          {compressingPhotos && (
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-600">
              <Loader2 className="h-4 w-4 animate-spin text-orange-600" />
              <span>Comprimiendo imágenes con alta nitidez...</span>
            </div>
          )}

          {photoError && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
              {photoError}
            </p>
          )}

          {images.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
              {images.map((img, i) => (
                <div
                  key={img.id}
                  className="relative group aspect-square rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(i)}
                    className="block h-full w-full"
                    aria-label={`Ampliar foto ${i + 1}`}
                  >
                    <img
                      src={img.dataUrl}
                      alt={`Foto ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>

                  {photoSizesKB[img.id] && (
                    <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-zinc-950/75 px-1.5 py-0.5 font-mono text-[10px] text-white tabular-nums">
                      {photoSizesKB[img.id]} KB
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(img.id)}
                    aria-label={`Eliminar foto ${i + 1}`}
                    className="absolute top-1 right-1 flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950/80 text-white hover:bg-red-600 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 7. OBSERVATIONS WITH SPANISH VOICE DICTATION */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label htmlFor="job-observations" className="block text-sm font-semibold text-zinc-800">
                Observaciones del taller
              </label>
              <p className="text-xs text-zinc-500">
                Malla, pasadas, temperatura, presión, tipo de prenda...
              </p>
            </div>

            {voice.isSupported ? (
              <button
                type="button"
                onClick={voice.toggleListening}
                aria-pressed={voice.isListening}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                  voice.isListening
                    ? 'bg-red-600 text-white animate-pulse hover:bg-red-700'
                    : 'bg-zinc-950 text-white hover:bg-zinc-800'
                }`}
              >
                {voice.isListening ? (
                  <>
                    <MicOff className="h-4 w-4" />
                    <span>Escuchando... Detener</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    <span>Dictar por voz</span>
                  </>
                )}
              </button>
            ) : (
              <span className="text-xs text-zinc-400">
                Dictado por voz no disponible en este navegador
              </span>
            )}
          </div>

          {voice.isListening && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
              <span className="font-semibold">Micrófono activo (es-ES):</span>{' '}
              {voice.interimText || 'Habla ahora para añadir texto a las observaciones...'}
            </div>
          )}

          {voice.error && (
            <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-900">
              {voice.error}
            </p>
          )}

          <textarea
            id="job-observations"
            rows={4}
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            placeholder="Ej. Malla 43 hilos, doble pasada blanco base + flash 4 seg, curado túnel 160°C. Camiseta algodón 190g negra."
            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-base text-zinc-950 placeholder:text-zinc-400 focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-600/20 resize-y"
          />
        </section>

        {formError && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700"
          >
            {formError}
          </div>
        )}

        {/* Submit Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          {editingJob && (
            <button
              type="button"
              onClick={onCancelEdit}
              disabled={saving}
              className="sm:w-40 min-h-[54px] rounded-xl border border-zinc-300 bg-white px-5 py-3 text-base font-semibold text-zinc-800 hover:bg-zinc-50"
            >
              Cancelar
            </button>
          )}
          <button
            type="submit"
            disabled={saving || compressingPhotos}
            className="flex-1 min-h-[54px] rounded-xl bg-orange-600 px-6 py-3 text-base font-bold text-white hover:bg-orange-700 active:scale-[0.99] transition disabled:opacity-60"
          >
            {saving
              ? 'Guardando...'
              : editingJob
                ? 'Guardar cambios'
                : 'Guardar trabajo'}
          </button>
        </div>
      </form>

      {/* Inline Quick Client Creation Modal */}
      <ClientModal
        open={quickClientModalOpen}
        initialName={clientSearch.trim()}
        onSave={handleQuickCreateClient}
        onClose={() => setQuickClientModalOpen(false)}
      />

      {/* Preview Lightbox for newly added photos */}
      {lightboxIndex !== null && (
        <ImageLightbox
          images={images}
          initialIndex={lightboxIndex}
          jobTitle={title.trim() || 'Vista previa'}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
};
