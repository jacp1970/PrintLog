import React, { useMemo, useState } from 'react';
import { ChevronRight, Phone, Plus, Search, Users, X } from 'lucide-react';
import type { Client, Job } from '../types';
import { formatShortDate, getLatestDate, normalizeText } from '../utils/format';
import { ClientModal } from './ClientModal';

interface ClientsViewProps {
  clients: Client[];
  jobs: Job[];
  onSelectClient: (clientId: string) => void;
  onSaveClient: (client: Client) => Promise<void>;
}

export const ClientsView: React.FC<ClientsViewProps> = ({
  clients,
  jobs,
  onSelectClient,
  onSaveClient,
}) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const clientStats = useMemo(() => {
    const map = new Map<string, { count: number; latestDate: string }>();
    for (const job of jobs) {
      const current = map.get(job.clientId) ?? { count: 0, latestDate: '' };
      const jobLatest = getLatestDate(job.dates);
      map.set(job.clientId, {
        count: current.count + 1,
        latestDate: jobLatest > current.latestDate ? jobLatest : current.latestDate,
      });
    }
    return map;
  }, [jobs]);

  const filteredClients = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return clients;
    return clients.filter((c) => {
      if (normalizeText(c.name).includes(q)) return true;
      if (c.phone && normalizeText(c.phone).includes(q)) return true;
      if (c.notes && normalizeText(c.notes).includes(q)) return true;
      return false;
    });
  }, [clients, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Clientes</h1>
          <p className="text-sm text-zinc-600 mt-0.5 tabular-nums">
            {clients.length} {clients.length === 1 ? 'cliente registrado' : 'clientes registrados'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 active:scale-[0.98] transition whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo cliente</span>
        </button>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente por nombre, teléfono o notas..."
          aria-label="Buscar clientes"
          className="w-full min-h-[50px] rounded-xl border border-zinc-300 bg-white pl-11 pr-11 py-2.5 text-base text-zinc-950 placeholder:text-zinc-400 focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-600/20"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Limpiar búsqueda"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {clients.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500">
            <Users className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-zinc-950">Aún no hay clientes</h2>
          <p className="mt-1.5 text-sm text-zinc-600 max-w-sm mx-auto">
            Crea tu primer cliente para agrupar todos sus trabajos, tintas y repeticiones en una sola ficha.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" />
            <span>Crear primer cliente</span>
          </button>
        </div>
      ) : filteredClients.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-zinc-700">
            No hay clientes que coincidan con "{search}".
          </p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="mt-3 min-h-[44px] rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            Ver todos los clientes
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredClients.map((client) => {
            const stats = clientStats.get(client.id) ?? { count: 0, latestDate: '' };
            return (
              <button
                key={client.id}
                type="button"
                onClick={() => onSelectClient(client.id)}
                className="w-full text-left rounded-2xl border border-zinc-200 bg-white p-4 hover:border-zinc-400 active:scale-[0.995] transition flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold text-zinc-950 truncate">{client.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-600">
                    <span className="font-semibold text-zinc-800 tabular-nums">
                      {stats.count} {stats.count === 1 ? 'trabajo' : 'trabajos'}
                    </span>
                    {stats.latestDate && (
                      <>
                        <span aria-hidden="true" className="text-zinc-300">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-zinc-500">
                          Último: {formatShortDate(stats.latestDate)}
                        </span>
                      </>
                    )}
                  </div>
                  {client.phone && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-xs text-zinc-500">
                      <Phone className="h-3 w-3 shrink-0" />
                      <span>{client.phone}</span>
                    </p>
                  )}
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400" />
              </button>
            );
          })}
        </div>
      )}

      <ClientModal
        open={modalOpen}
        onSave={onSaveClient}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
};
