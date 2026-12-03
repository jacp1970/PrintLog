import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Edit3,
  Image as ImageIcon,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Client, Job } from '../types';
import { formatShortDate, getLatestDate } from '../utils/format';
import { ClientModal } from './ClientModal';
import { ConfirmDialog } from './ConfirmDialog';
import { TechniqueLabel } from './TechniqueLabel';

interface ClientDetailViewProps {
  client: Client;
  clientJobs: Job[];
  onBack: () => void;
  onSaveClient: (client: Client) => Promise<void>;
  onDeleteClient: (clientId: string, deleteJobs: boolean) => Promise<void>;
  onSelectJob: (jobId: string) => void;
  onNewJobForClient: (clientId: string) => void;
}

export const ClientDetailView: React.FC<ClientDetailViewProps> = ({
  client,
  clientJobs,
  onBack,
  onSaveClient,
  onDeleteClient,
  onSelectJob,
  onNewJobForClient,
}) => {
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDeleteClient(client.id, true);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Clientes</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 whitespace-nowrap"
          >
            <Edit3 className="h-4 w-4" />
            <span>Editar</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Eliminar cliente"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap"
          >
            <Trash2 className="h-4 w-4" />
            <span className="hidden sm:inline">Eliminar</span>
          </button>
        </div>
      </div>

      {/* Client Profile Header */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">{client.name}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-600">
              {client.phone && (
                <a
                  href={`tel:${client.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 font-mono font-medium text-orange-700 hover:underline"
                >
                  <Phone className="h-4 w-4" />
                  <span>{client.phone}</span>
                </a>
              )}
              <span className="tabular-nums text-zinc-500">
                {clientJobs.length}{' '}
                {clientJobs.length === 1 ? 'trabajo realizado' : 'trabajos realizados'}
              </span>
            </div>
            {client.notes && (
              <p className="pt-2 text-sm text-zinc-700 whitespace-pre-wrap leading-relaxed">
                {client.notes}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNewJobForClient(client.id)}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 active:scale-[0.98] transition whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo trabajo para este cliente</span>
          </button>
        </div>
      </section>

      {/* Client Job History */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-zinc-950">Historial de trabajos</h2>

        {clientJobs.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
            <p className="text-sm text-zinc-600">
              Todavía no hay trabajos registrados para {client.name}.
            </p>
            <button
              type="button"
              onClick={() => onNewJobForClient(client.id)}
              className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4" />
              <span>Crear primer trabajo</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {clientJobs.map((job) => {
              const firstImage = job.images[0];
              const latestDate = getLatestDate(job.dates);
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => onSelectJob(job.id)}
                  className="w-full text-left rounded-2xl border border-zinc-200 bg-white p-3.5 hover:border-zinc-400 active:scale-[0.995] transition flex items-start gap-3.5"
                >
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 flex items-center justify-center">
                    {firstImage ? (
                      <img
                        src={firstImage.dataUrl}
                        alt={job.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-zinc-950 line-clamp-1">
                        {job.title}
                      </h3>
                      <TechniqueLabel technique={job.technique} />
                    </div>
                    <p className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-zinc-500">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{formatShortDate(latestDate)}</span>
                      {job.dates.length > 1 && (
                        <span className="text-orange-700 font-semibold">
                          ({job.dates.length} fechas)
                        </span>
                      )}
                    </p>
                    {job.inkCodes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {job.inkCodes.slice(0, 4).map((code) => (
                          <span
                            key={code}
                            className="rounded bg-zinc-100 border border-zinc-200 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-800"
                          >
                            {code}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <ClientModal
        open={editOpen}
        initialClient={client}
        onSave={onSaveClient}
        onClose={() => setEditOpen(false)}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="¿Eliminar este cliente?"
        description={
          clientJobs.length > 0
            ? `Se eliminará "${client.name}" y sus ${clientJobs.length} ${
                clientJobs.length === 1 ? 'trabajo asociado' : 'trabajos asociados'
              }. Esta acción no se puede deshacer.`
            : `Se eliminará "${client.name}" del directorio. Esta acción no se puede deshacer.`
        }
        confirmLabel="Eliminar cliente"
        danger
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
};
