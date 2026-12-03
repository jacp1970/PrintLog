import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  Edit3,
  Expand,
  Image as ImageIcon,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { Client, Job } from '../types';
import { formatShortDate, getTodayDateString } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';
import { ImageLightbox } from './ImageLightbox';
import { TechniqueLabel } from './TechniqueLabel';

interface JobDetailViewProps {
  job: Job;
  client?: Client;
  onBack: () => void;
  onEdit: (job: Job) => void;
  onDelete: (jobId: string) => Promise<void>;
  onAddTodayRepetition: (jobId: string) => Promise<void>;
  onRemoveDate: (jobId: string, dateStr: string) => Promise<void>;
  onOpenClient: (clientId: string) => void;
  onSearchInk: (inkCode: string) => void;
}

export const JobDetailView: React.FC<JobDetailViewProps> = ({
  job,
  client,
  onBack,
  onEdit,
  onDelete,
  onAddTodayRepetition,
  onRemoveDate,
  onOpenClient,
  onSearchInk,
}) => {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingDate, setAddingDate] = useState(false);

  const today = getTodayDateString();
  const hasToday = job.dates.includes(today);
  const sortedDates = [...job.dates].sort((a, b) => b.localeCompare(a));

  const handleAddToday = async () => {
    if (hasToday || addingDate) return;
    setAddingDate(true);
    try {
      await onAddTodayRepetition(job.id);
    } finally {
      setAddingDate(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(job.id);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(job)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 whitespace-nowrap"
          >
            <Edit3 className="h-4 w-4" />
            <span>Editar</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Eliminar trabajo"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap"
          >
            <Trash2 className="h-4 w-4" />
            <span className="hidden sm:inline">Eliminar</span>
          </button>
        </div>
      </div>

      {/* Main Content Split on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Photo Gallery */}
        <div className="lg:col-span-5 space-y-3">
          {job.images.length > 0 ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setLightboxIndex(0)}
                className="group relative block w-full aspect-[4/3] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 focus-visible:outline-2 focus-visible:outline-orange-600"
              >
                <img
                  src={job.images[0].dataUrl}
                  alt={job.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-zinc-950/80 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-xs">
                  <Expand className="h-3.5 w-3.5" />
                  <span>Ampliar</span>
                </span>
              </button>

              {job.images.length > 1 && (
                <div className="grid grid-cols-4 gap-2">
                  {job.images.map((img, i) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setLightboxIndex(i)}
                      className="aspect-square overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 hover:border-orange-500 transition-colors"
                    >
                      <img
                        src={img.dataUrl}
                        alt={`${job.title} — vista ${i + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="aspect-[4/3] rounded-2xl border border-zinc-200 bg-white flex flex-col items-center justify-center text-zinc-400 p-6 text-center">
              <ImageIcon className="h-10 w-10" />
              <p className="mt-2 text-sm font-medium text-zinc-500">Sin fotografías adjuntas</p>
              <button
                type="button"
                onClick={() => onEdit(job)}
                className="mt-3 text-xs font-semibold text-orange-600 hover:underline"
              >
                Añadir fotos desde Editar
              </button>
            </div>
          )}
        </div>

        {/* Right: Structured Workshop Spec Sheet */}
        <div className="lg:col-span-7 space-y-4">
          {/* Header Info Card */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-zinc-950 text-balance">
                {job.title}
              </h1>
              <TechniqueLabel technique={job.technique} size="md" />
            </div>

            <div className="mt-3 pt-3 border-t border-zinc-100 flex items-center justify-between gap-3">
              {client ? (
                <button
                  type="button"
                  onClick={() => onOpenClient(client.id)}
                  className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-zinc-900 hover:text-orange-600 transition-colors"
                >
                  <User className="h-4 w-4 text-zinc-500" />
                  <span>{client.name}</span>
                  <span className="text-xs font-normal text-zinc-400">Ver ficha →</span>
                </button>
              ) : (
                <span className="text-sm text-zinc-500">Sin cliente asignado</span>
              )}
            </div>
          </section>

          {/* Dates & Quick Repetition Card */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-zinc-950">Historial de fechas</h2>
                <p className="text-xs text-zinc-500 tabular-nums">
                  {sortedDates.length}{' '}
                  {sortedDates.length === 1 ? 'producción registrada' : 'producciones registradas'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleAddToday()}
                disabled={hasToday || addingDate}
                className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition whitespace-nowrap ${
                  hasToday
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                    : 'bg-orange-600 text-white hover:bg-orange-700 active:scale-[0.98]'
                }`}
              >
                {hasToday ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Hoy registrado</span>
                  </>
                ) : (
                  <>
                    <CalendarPlus className="h-4 w-4" />
                    <span>+ Registrar repetición hoy</span>
                  </>
                )}
              </button>
            </div>

            <div className="divide-y divide-zinc-100 border-t border-zinc-100">
              {sortedDates.map((dateStr, idx) => {
                const isOriginal = idx === sortedDates.length - 1;
                return (
                  <div
                    key={dateStr}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-semibold tabular-nums text-zinc-900">
                        {formatShortDate(dateStr)}
                      </span>
                      <span className="text-xs text-zinc-500">
                        {isOriginal ? 'Fecha original' : 'Repetición'}
                      </span>
                    </div>

                    {sortedDates.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void onRemoveDate(job.id, dateStr)}
                        aria-label={`Quitar fecha ${dateStr}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-red-600 transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Ink Codes Section */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="text-base font-bold text-zinc-950">Códigos de tinta</h2>
            {job.inkCodes.length > 0 ? (
              <>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Pulsa cualquier tinta para buscar otros trabajos con ese código.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {job.inkCodes.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onSearchInk(code)}
                      className="min-h-[40px] rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 font-mono text-sm font-semibold text-zinc-900 hover:border-orange-600 hover:bg-orange-50 hover:text-orange-800 transition-colors"
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-zinc-500">No se registraron códigos de tinta.</p>
            )}
          </section>

          {/* Observations Section */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="text-base font-bold text-zinc-950">Observaciones técnicas</h2>
            {job.observations ? (
              <p className="mt-2.5 text-sm sm:text-base text-zinc-800 leading-relaxed whitespace-pre-wrap">
                {job.observations}
              </p>
            ) : (
              <p className="mt-2 text-sm text-zinc-500">Sin observaciones registradas.</p>
            )}
          </section>
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxIndex !== null && (
        <ImageLightbox
          images={job.images}
          initialIndex={lightboxIndex}
          jobTitle={job.title}
          onClose={() => setLightboxIndex(null)}
        />
      )}

      {/* Confirm Delete Modal */}
      <ConfirmDialog
        open={confirmDelete}
        title="¿Eliminar este trabajo?"
        description={`Se borrará "${job.title}" junto con sus ${job.images.length} ${
          job.images.length === 1 ? 'foto' : 'fotos'
        } del dispositivo. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar trabajo"
        danger
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
};
