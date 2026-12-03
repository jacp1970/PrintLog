import React, { useMemo } from 'react';
import { Calendar, Image as ImageIcon, Plus, Search, X } from 'lucide-react';
import type { Client, Job, Technique } from '../types';
import { formatShortDate, getLatestDate, normalizeText } from '../utils/format';
import { TechniqueLabel } from './TechniqueLabel';

interface JobsViewProps {
  jobs: Job[];
  clientsMap: Map<string, Client>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  techniqueFilter: 'Todos' | Technique;
  onTechniqueFilterChange: (filter: 'Todos' | Technique) => void;
  onSelectJob: (jobId: string) => void;
  onCreateNewJob: () => void;
}

const FILTER_OPTIONS: ('Todos' | Technique)[] = ['Todos', 'Serigrafía', 'DTF'];

export const JobsView: React.FC<JobsViewProps> = ({
  jobs,
  clientsMap,
  searchQuery,
  onSearchChange,
  techniqueFilter,
  onTechniqueFilterChange,
  onSelectJob,
  onCreateNewJob,
}) => {
  const counts = useMemo(() => {
    let serigrafia = 0;
    let dtf = 0;
    for (const j of jobs) {
      if (j.technique === 'DTF') dtf++;
      else serigrafia++;
    }
    return { Todos: jobs.length, Serigrafía: serigrafia, DTF: dtf };
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = normalizeText(searchQuery);

    return jobs.filter((job) => {
      if (techniqueFilter !== 'Todos' && job.technique !== techniqueFilter) {
        return false;
      }
      if (!q) return true;

      const clientName = clientsMap.get(job.clientId)?.name ?? '';
      if (normalizeText(job.title).includes(q)) return true;
      if (normalizeText(clientName).includes(q)) return true;
      if (job.inkCodes.some((code) => normalizeText(code).includes(q))) return true;
      return false;
    });
  }, [jobs, clientsMap, searchQuery, techniqueFilter]);

  return (
    <div className="space-y-4">
      {/* Page Title & Quick Count */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Trabajos</h1>
          <p className="text-sm text-zinc-600 mt-0.5 tabular-nums">
            {jobs.length === 0
              ? 'Sin trabajos registrados aún'
              : `${filteredJobs.length} de ${jobs.length} ${jobs.length === 1 ? 'trabajo' : 'trabajos'}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNewJob}
          className="lg:hidden inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-orange-700 active:scale-[0.98] transition whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo</span>
        </button>
      </div>

      {/* Global Search Input */}
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar por trabajo, cliente o código de tinta..."
          aria-label="Buscar trabajos por nombre, cliente o código de tinta"
          className="w-full min-h-[50px] rounded-xl border border-zinc-300 bg-white pl-11 pr-11 py-2.5 text-base text-zinc-950 placeholder:text-zinc-400 focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-600/20"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Limpiar búsqueda"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Technique Quick Filter Controls */}
      <div
        role="group"
        aria-label="Filtrar por técnica"
        className="flex items-center gap-2 overflow-x-auto pb-0.5"
      >
        {FILTER_OPTIONS.map((option) => {
          const active = techniqueFilter === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => onTechniqueFilterChange(option)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 border ${
                active
                  ? 'bg-zinc-950 text-white border-zinc-950'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400 hover:text-zinc-950'
              }`}
            >
              <span>{option}</span>
              <span
                className={`font-mono text-xs tabular-nums ${
                  active ? 'text-zinc-300' : 'text-zinc-400'
                }`}
              >
                {counts[option]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Jobs List or Empty State */}
      {jobs.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500">
            <ImageIcon className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-zinc-950">Tu registro de taller está listo</h2>
          <p className="mt-1.5 text-sm text-zinc-600 max-w-sm mx-auto">
            Guarda cada estampado con sus códigos de tinta, fotos comprimidas y repeticiones para encontrarlo en segundos.
          </p>
          <button
            type="button"
            onClick={onCreateNewJob}
            className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 active:scale-[0.99] transition"
          >
            <Plus className="h-4 w-4" />
            <span>Registrar primer trabajo</span>
          </button>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
          <h2 className="text-base font-bold text-zinc-950">Sin resultados</h2>
          <p className="mt-1 text-sm text-zinc-600">
            No se encontraron trabajos que coincidan con los filtros actuales.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onTechniqueFilterChange('Todos');
            }}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            Restablecer búsqueda
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredJobs.map((job) => {
            const client = clientsMap.get(job.clientId);
            const firstImage = job.images[0];
            const latestDate = getLatestDate(job.dates);
            const extraDatesCount = Math.max(0, job.dates.length - 1);

            return (
              <button
                key={job.id}
                type="button"
                onClick={() => onSelectJob(job.id)}
                className="w-full text-left rounded-2xl border border-zinc-200 bg-white p-3.5 hover:border-zinc-400 active:scale-[0.995] transition flex items-start gap-3.5 focus-visible:outline-2 focus-visible:outline-orange-600"
              >
                {/* Thumbnail */}
                <div className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 flex items-center justify-center">
                  {firstImage ? (
                    <img
                      src={firstImage.dataUrl}
                      alt={job.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-zinc-400 px-1 text-center">
                      <ImageIcon className="h-6 w-6" />
                      <span className="mt-1 text-[10px] font-medium">Sin foto</span>
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-bold text-zinc-950 leading-snug line-clamp-1">
                        {job.title}
                      </h2>
                      <TechniqueLabel technique={job.technique} />
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-600">
                      <span className="font-medium text-zinc-800 truncate max-w-[180px]">
                        {client?.name ?? 'Sin cliente asignado'}
                      </span>
                      <span aria-hidden="true" className="text-zinc-300">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-zinc-500">
                        <Calendar className="h-3 w-3 shrink-0" />
                        {formatShortDate(latestDate)}
                        {extraDatesCount > 0 && (
                          <span className="text-orange-700 font-semibold">
                            (+{extraDatesCount})
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Ink codes row */}
                  {job.inkCodes.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {job.inkCodes.slice(0, 4).map((code) => (
                        <span
                          key={code}
                          className="inline-block rounded bg-zinc-100 border border-zinc-200 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-800"
                        >
                          {code}
                        </span>
                      ))}
                      {job.inkCodes.length > 4 && (
                        <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                          +{job.inkCodes.length - 4} más
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="pt-1 text-xs text-zinc-400">Sin códigos de tinta</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
