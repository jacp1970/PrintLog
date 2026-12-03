import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { BackupView } from './components/BackupView';
import { ClientDetailView } from './components/ClientDetailView';
import { ClientsView } from './components/ClientsView';
import { JobDetailView } from './components/JobDetailView';
import { JobFormView } from './components/JobFormView';
import { JobsView } from './components/JobsView';
import {
  addJobRepetitionDate,
  deleteClient,
  deleteJob,
  getAllClients,
  getAllInkCodes,
  getAllJobs,
  removeJobDate,
  saveClient,
  saveJob,
} from './db';
import type { Client, InkCatalogItem, Job, TabId, Technique } from './types';
import { getTodayDateString } from './utils/format';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('trabajos');
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const [clients, setClients] = useState<Client[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [inkCatalog, setInkCatalog] = useState<InkCatalogItem[]>([]);

  // Navigation drill-down state
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [preselectedClientId, setPreselectedClientId] = useState<string | null>(null);

  // Global search & filter state for Jobs tab
  const [jobSearchQuery, setJobSearchQuery] = useState('');
  const [techniqueFilter, setTechniqueFilter] = useState<'Todos' | Technique>('Todos');

  // Toast feedback
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3400);
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      const [loadedClients, loadedJobs, loadedInks] = await Promise.all([
        getAllClients(),
        getAllJobs(),
        getAllInkCodes(),
      ]);
      setClients(loadedClients);
      setJobs(loadedJobs);
      setInkCatalog(loadedInks);
      setDbError(null);
    } catch (err) {
      setDbError(
        err instanceof Error
          ? err.message
          : 'No se pudo acceder al almacenamiento local IndexedDB.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  const clientsMap = useMemo(() => {
    const map = new Map<string, Client>();
    for (const c of clients) map.set(c.id, c);
    return map;
  }, [clients]);

  const selectedJob = useMemo(
    () => (selectedJobId ? jobs.find((j) => j.id === selectedJobId) ?? null : null),
    [jobs, selectedJobId]
  );

  const selectedClient = useMemo(
    () => (selectedClientId ? clients.find((c) => c.id === selectedClientId) ?? null : null),
    [clients, selectedClientId]
  );

  const selectedClientJobs = useMemo(
    () => (selectedClientId ? jobs.filter((j) => j.clientId === selectedClientId) : []),
    [jobs, selectedClientId]
  );

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    if (tab === 'trabajos') {
      setSelectedJobId(null);
    } else if (tab === 'clientes') {
      setSelectedClientId(null);
    } else if (tab === 'nuevo') {
      if (editingJob) {
        setEditingJob(null);
      }
      setPreselectedClientId(null);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  // Client handlers
  const handleSaveClient = async (client: Client) => {
    await saveClient(client);
    const updatedClients = await getAllClients();
    setClients(updatedClients);
    notify(`Cliente "${client.name}" guardado.`, 'success');
  };

  const handleDeleteClient = async (clientId: string, deleteAssociatedJobs: boolean) => {
    await deleteClient(clientId, deleteAssociatedJobs);
    await loadAllData();
    setSelectedClientId(null);
    setSelectedJobId(null);
    notify('Cliente eliminado.', 'success');
  };

  // Job handlers
  const handleSaveJob = async (job: Job) => {
    const saved = await saveJob(job);
    const [updatedJobs, updatedInks] = await Promise.all([
      getAllJobs(),
      getAllInkCodes(),
    ]);
    setJobs(updatedJobs);
    setInkCatalog(updatedInks);

    const wasEditing = Boolean(editingJob);
    setEditingJob(null);
    setPreselectedClientId(null);
    setSelectedJobId(saved.id);
    setActiveTab('trabajos');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    notify(
      wasEditing ? 'Trabajo actualizado correctamente.' : 'Trabajo guardado en el registro.',
      'success'
    );
  };

  const handleDeleteJob = async (jobId: string) => {
    await deleteJob(jobId);
    const updatedJobs = await getAllJobs();
    setJobs(updatedJobs);
    setSelectedJobId(null);
    notify('Trabajo eliminado.', 'success');
  };

  const handleAddTodayRepetition = async (jobId: string) => {
    try {
      await addJobRepetitionDate(jobId, getTodayDateString());
      const updatedJobs = await getAllJobs();
      setJobs(updatedJobs);
      notify('Repetición registrada con fecha de hoy.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo añadir la repetición.', 'error');
    }
  };

  const handleRemoveJobDate = async (jobId: string, dateStr: string) => {
    try {
      await removeJobDate(jobId, dateStr);
      const updatedJobs = await getAllJobs();
      setJobs(updatedJobs);
      notify('Fecha eliminada del historial.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo eliminar la fecha.', 'error');
    }
  };

  const handleStartEditJob = (job: Job) => {
    setEditingJob(job);
    setPreselectedClientId(null);
    setActiveTab('nuevo');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleNewJobForClient = (clientId: string) => {
    setEditingJob(null);
    setPreselectedClientId(clientId);
    setActiveTab('nuevo');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenClientFromJob = (clientId: string) => {
    setSelectedJobId(null);
    setSelectedClientId(clientId);
    setActiveTab('clientes');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenJobFromClient = (jobId: string) => {
    setSelectedJobId(jobId);
    setActiveTab('trabajos');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleSearchInkFromDetail = (inkCode: string) => {
    setSelectedJobId(null);
    setTechniqueFilter('Todos');
    setJobSearchQuery(inkCode);
    setActiveTab('trabajos');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const refreshInkCatalog = async () => {
    const updatedInks = await getAllInkCodes();
    setInkCatalog(updatedInks);
  };

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      isEditingJob={Boolean(editingJob)}
    >
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-zinc-500">
          <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
          <p className="mt-3 text-sm font-medium">Cargando base de datos local...</p>
        </div>
      ) : dbError ? (
        <div className="max-w-lg mx-auto rounded-2xl border border-red-200 bg-white p-6 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-red-600 mx-auto" />
          <h1 className="text-lg font-bold text-zinc-950">Error de almacenamiento local</h1>
          <p className="text-sm text-zinc-600">{dbError}</p>
          <button
            type="button"
            onClick={() => void loadAllData()}
            className="min-h-[44px] rounded-xl bg-zinc-950 px-5 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            Reintentar
          </button>
        </div>
      ) : (
        <>
          {activeTab === 'trabajos' &&
            (selectedJob ? (
              <JobDetailView
                job={selectedJob}
                client={clientsMap.get(selectedJob.clientId)}
                onBack={() => setSelectedJobId(null)}
                onEdit={handleStartEditJob}
                onDelete={handleDeleteJob}
                onAddTodayRepetition={handleAddTodayRepetition}
                onRemoveDate={handleRemoveJobDate}
                onOpenClient={handleOpenClientFromJob}
                onSearchInk={handleSearchInkFromDetail}
              />
            ) : (
              <JobsView
                jobs={jobs}
                clientsMap={clientsMap}
                searchQuery={jobSearchQuery}
                onSearchChange={setJobSearchQuery}
                techniqueFilter={techniqueFilter}
                onTechniqueFilterChange={setTechniqueFilter}
                onSelectJob={(id) => {
                  setSelectedJobId(id);
                  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                }}
                onCreateNewJob={() => handleSelectTab('nuevo')}
              />
            ))}

          {activeTab === 'clientes' &&
            (selectedClient ? (
              <ClientDetailView
                client={selectedClient}
                clientJobs={selectedClientJobs}
                onBack={() => setSelectedClientId(null)}
                onSaveClient={handleSaveClient}
                onDeleteClient={handleDeleteClient}
                onSelectJob={handleOpenJobFromClient}
                onNewJobForClient={handleNewJobForClient}
              />
            ) : (
              <ClientsView
                clients={clients}
                jobs={jobs}
                onSelectClient={(id) => {
                  setSelectedClientId(id);
                  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                }}
                onSaveClient={handleSaveClient}
              />
            ))}

          {activeTab === 'nuevo' && (
            <JobFormView
              clients={clients}
              inkCatalog={inkCatalog}
              editingJob={editingJob}
              preselectedClientId={preselectedClientId}
              onSaveJob={handleSaveJob}
              onCreateClientInline={handleSaveClient}
              onInkCatalogUpdated={refreshInkCatalog}
              onCancelEdit={() => {
                const backJobId = editingJob?.id ?? null;
                setEditingJob(null);
                setSelectedJobId(backJobId);
                setActiveTab('trabajos');
              }}
            />
          )}

          {activeTab === 'respaldo' && (
            <BackupView
              onDataRestored={loadAllData}
              onNotify={notify}
            />
          )}
        </>
      )}

      {/* Non-intrusive Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 sm:max-w-sm rounded-xl px-4 py-3 text-sm font-semibold shadow-lg flex items-center gap-2.5 ${
            toast.tone === 'error'
              ? 'bg-red-700 text-white'
              : 'bg-zinc-950 text-white border border-zinc-800'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-200" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </AppShell>
  );
}
