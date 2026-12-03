import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Client } from '../types';
import { generateId } from '../utils/format';

interface ClientModalProps {
  open: boolean;
  initialClient?: Client | null;
  initialName?: string;
  onSave: (client: Client) => Promise<void>;
  onClose: () => void;
}

export const ClientModal: React.FC<ClientModalProps> = ({
  open,
  initialClient,
  initialName = '',
  onSave,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initialClient?.name ?? initialName);
    setPhone(initialClient?.phone ?? '');
    setNotes(initialClient?.notes ?? '');
    setError(null);
  }, [open, initialClient, initialName]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Introduce el nombre del cliente o empresa.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const client: Client = {
        id: initialClient?.id ?? generateId(),
        name: cleanName,
        phone: phone.trim() || undefined,
        notes: notes.trim() || undefined,
        createdAt: initialClient?.createdAt ?? new Date().toISOString(),
      };
      await onSave(client);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el cliente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-modal-title"
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white border border-zinc-200 p-5 sm:p-6 shadow-xl pb-safe">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-200">
          <h3 id="client-modal-title" className="text-lg font-bold text-zinc-950">
            {initialClient ? 'Editar cliente' : 'Nuevo cliente'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="client-name" className="block text-sm font-semibold text-zinc-800 mb-1.5">
              Nombre o empresa <span className="text-orange-600">*</span>
            </label>
            <input
              id="client-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Café Brava, Club Deportivo Sur..."
              autoFocus
              className="w-full min-h-[48px] rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-base text-zinc-950 placeholder:text-zinc-400 focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-600/20"
            />
          </div>

          <div>
            <label htmlFor="client-phone" className="block text-sm font-semibold text-zinc-800 mb-1.5">
              Teléfono <span className="text-xs font-normal text-zinc-500">(opcional)</span>
            </label>
            <input
              id="client-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ej. +34 600 123 456"
              className="w-full min-h-[48px] rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-base font-mono text-zinc-950 placeholder:font-sans placeholder:text-zinc-400 focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-600/20"
            />
          </div>

          <div>
            <label htmlFor="client-notes" className="block text-sm font-semibold text-zinc-800 mb-1.5">
              Notas del cliente <span className="text-xs font-normal text-zinc-500">(opcional)</span>
            </label>
            <textarea
              id="client-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Prendas habituales, talla base, contacto de entrega..."
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-base text-zinc-950 placeholder:text-zinc-400 focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-600/20 resize-none"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-orange-600 text-sm font-semibold text-white hover:bg-orange-700 active:scale-[0.99] transition whitespace-nowrap disabled:opacity-60"
            >
              {saving ? 'Guardando...' : initialClient ? 'Guardar cambios' : 'Crear cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
