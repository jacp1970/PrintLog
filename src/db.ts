import type {
  BackupPayload,
  Client,
  InkCatalogItem,
  Job,
  StorageStats,
} from './types';
import { getLatestDate, normalizeInkCode } from './utils/format';

const DB_NAME = 'PrintLogDB';
const DB_VERSION = 1;

const STORES = {
  CLIENTS: 'clients',
  JOBS: 'jobs',
  INK_CATALOG: 'inkCatalog',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Este navegador no soporta almacenamiento local IndexedDB.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.CLIENTS)) {
        const clientStore = db.createObjectStore(STORES.CLIENTS, { keyPath: 'id' });
        clientStore.createIndex('name', 'name', { unique: false });
        clientStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.JOBS)) {
        const jobStore = db.createObjectStore(STORES.JOBS, { keyPath: 'id' });
        jobStore.createIndex('clientId', 'clientId', { unique: false });
        jobStore.createIndex('technique', 'technique', { unique: false });
        jobStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.INK_CATALOG)) {
        db.createObjectStore(STORES.INK_CATALOG, { keyPath: 'code' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('No se pudo abrir la base de datos local.'));
    };
  });

  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Error en operación de IndexedDB.'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Transacción cancelada.'));
    tx.onerror = () => reject(tx.error ?? new Error('Error en transacción de IndexedDB.'));
  });
}

// ==========================================
// CLIENTS
// ==========================================

export async function getAllClients(): Promise<Client[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.CLIENTS, 'readonly');
  const items = await requestToPromise(tx.objectStore(STORES.CLIENTS).getAll());
  return (items as Client[]).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
}

export async function getClientById(id: string): Promise<Client | undefined> {
  const db = await openDB();
  const tx = db.transaction(STORES.CLIENTS, 'readonly');
  return requestToPromise(tx.objectStore(STORES.CLIENTS).get(id));
}

export async function saveClient(client: Client): Promise<Client> {
  const db = await openDB();
  const cleanClient: Client = {
    id: client.id,
    name: client.name.trim(),
    phone: client.phone?.trim() || undefined,
    notes: client.notes?.trim() || undefined,
    createdAt: client.createdAt || new Date().toISOString(),
  };

  const tx = db.transaction(STORES.CLIENTS, 'readwrite');
  tx.objectStore(STORES.CLIENTS).put(cleanClient);
  await transactionDone(tx);
  return cleanClient;
}

export async function deleteClient(clientId: string, deleteAssociatedJobs = false): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.CLIENTS, STORES.JOBS], 'readwrite');
  tx.objectStore(STORES.CLIENTS).delete(clientId);

  if (deleteAssociatedJobs) {
    const jobStore = tx.objectStore(STORES.JOBS);
    const index = jobStore.index('clientId');
    const jobs = (await requestToPromise(index.getAll(clientId))) as Job[];
    for (const job of jobs) {
      jobStore.delete(job.id);
    }
  }

  await transactionDone(tx);
}

// ==========================================
// JOBS
// ==========================================

export async function getAllJobs(): Promise<Job[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.JOBS, 'readonly');
  const items = (await requestToPromise(tx.objectStore(STORES.JOBS).getAll())) as Job[];
  return items.sort((a, b) => {
    const dateA = getLatestDate(a.dates);
    const dateB = getLatestDate(b.dates);
    if (dateA !== dateB) return dateB.localeCompare(dateA);
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export async function getJobById(id: string): Promise<Job | undefined> {
  const db = await openDB();
  const tx = db.transaction(STORES.JOBS, 'readonly');
  return requestToPromise(tx.objectStore(STORES.JOBS).get(id));
}

export async function getJobsByClient(clientId: string): Promise<Job[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.JOBS, 'readonly');
  const index = tx.objectStore(STORES.JOBS).index('clientId');
  const items = (await requestToPromise(index.getAll(clientId))) as Job[];
  return items.sort((a, b) => {
    const dateA = getLatestDate(a.dates);
    const dateB = getLatestDate(b.dates);
    if (dateA !== dateB) return dateB.localeCompare(dateA);
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export async function saveJob(job: Job): Promise<Job> {
  const db = await openDB();
  const now = new Date().toISOString();

  const uniqueDates = Array.from(new Set(job.dates.filter(Boolean))).sort((a, b) =>
    b.localeCompare(a)
  );
  const uniqueInks = Array.from(
    new Set(job.inkCodes.map(normalizeInkCode).filter(Boolean))
  );

  const cleanJob: Job = {
    ...job,
    title: job.title.trim(),
    dates: uniqueDates,
    inkCodes: uniqueInks,
    observations: job.observations.trim(),
    images: job.images ?? [],
    createdAt: job.createdAt || now,
    updatedAt: now,
  };

  const tx = db.transaction([STORES.JOBS, STORES.INK_CATALOG], 'readwrite');
  tx.objectStore(STORES.JOBS).put(cleanJob);

  const inkStore = tx.objectStore(STORES.INK_CATALOG);
  for (const code of uniqueInks) {
    const existing = (await requestToPromise(inkStore.get(code))) as InkCatalogItem | undefined;
    inkStore.put({
      code,
      usageCount: existing ? existing.usageCount + 1 : 1,
      lastUsedAt: now,
    } satisfies InkCatalogItem);
  }

  await transactionDone(tx);
  return cleanJob;
}

export async function addJobRepetitionDate(jobId: string, dateStr: string): Promise<Job> {
  const job = await getJobById(jobId);
  if (!job) throw new Error('Trabajo no encontrado.');

  const dates = job.dates.includes(dateStr) ? job.dates : [dateStr, ...job.dates];
  return saveJob({
    ...job,
    dates,
  });
}

export async function removeJobDate(jobId: string, dateStr: string): Promise<Job> {
  const job = await getJobById(jobId);
  if (!job) throw new Error('Trabajo no encontrado.');
  if (job.dates.length <= 1) {
    throw new Error('El trabajo debe conservar al menos una fecha.');
  }
  return saveJob({
    ...job,
    dates: job.dates.filter((d) => d !== dateStr),
  });
}

export async function deleteJob(jobId: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.JOBS, 'readwrite');
  tx.objectStore(STORES.JOBS).delete(jobId);
  await transactionDone(tx);
}

// ==========================================
// INK CATALOG
// ==========================================

export async function getAllInkCodes(): Promise<InkCatalogItem[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.INK_CATALOG, 'readonly');
  const items = (await requestToPromise(tx.objectStore(STORES.INK_CATALOG).getAll())) as InkCatalogItem[];
  return items.sort((a, b) => {
    if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount;
    return a.code.localeCompare(b.code, 'es');
  });
}

export async function upsertInkCode(rawCode: string): Promise<InkCatalogItem | null> {
  const code = normalizeInkCode(rawCode);
  if (!code) return null;

  const db = await openDB();
  const now = new Date().toISOString();
  const tx = db.transaction(STORES.INK_CATALOG, 'readwrite');
  const store = tx.objectStore(STORES.INK_CATALOG);
  const existing = (await requestToPromise(store.get(code))) as InkCatalogItem | undefined;
  const item: InkCatalogItem = {
    code,
    usageCount: existing ? existing.usageCount : 1,
    lastUsedAt: now,
  };
  store.put(item);
  await transactionDone(tx);
  return item;
}

// ==========================================
// BACKUP & STORAGE STATS
// ==========================================

export async function exportDatabasePayload(): Promise<BackupPayload> {
  const [clients, jobs, inkCatalog] = await Promise.all([
    getAllClients(),
    getAllJobs(),
    getAllInkCodes(),
  ]);

  return {
    app: 'PrintLog',
    version: 1,
    exportedAt: new Date().toISOString(),
    clients,
    jobs,
    inkCatalog,
  };
}

export function parseAndValidateBackup(rawJson: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Formato de copia de seguridad inválido.');
  }

  const data = parsed as Partial<BackupPayload>;
  if (!Array.isArray(data.clients) || !Array.isArray(data.jobs)) {
    throw new Error('El archivo no contiene las colecciones requeridas (clientes y trabajos).');
  }

  const clients: Client[] = data.clients
    .filter((c): c is Client => Boolean(c && typeof c.id === 'string' && typeof c.name === 'string'))
    .map((c) => ({
      id: c.id,
      name: c.name.trim(),
      phone: typeof c.phone === 'string' ? c.phone.trim() || undefined : undefined,
      notes: typeof c.notes === 'string' ? c.notes.trim() || undefined : undefined,
      createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
    }));

  const jobs: Job[] = data.jobs
    .filter((j): j is Job => Boolean(j && typeof j.id === 'string' && typeof j.title === 'string'))
    .map((j) => ({
      id: j.id,
      clientId: typeof j.clientId === 'string' ? j.clientId : '',
      title: j.title.trim(),
      technique: j.technique === 'DTF' ? 'DTF' : 'Serigrafía',
      dates: Array.isArray(j.dates) ? j.dates.filter((d): d is string => typeof d === 'string') : [],
      inkCodes: Array.isArray(j.inkCodes)
        ? Array.from(new Set(j.inkCodes.filter((c): c is string => typeof c === 'string').map(normalizeInkCode).filter(Boolean)))
        : [],
      observations: typeof j.observations === 'string' ? j.observations : '',
      images: Array.isArray(j.images)
        ? j.images.filter(
            (img) =>
              img &&
              typeof img.id === 'string' &&
              typeof img.dataUrl === 'string' &&
              img.dataUrl.startsWith('data:image/')
          )
        : [],
      createdAt: typeof j.createdAt === 'string' ? j.createdAt : new Date().toISOString(),
      updatedAt: typeof j.updatedAt === 'string' ? j.updatedAt : new Date().toISOString(),
    }));

  // Rebuild inkCatalog combining backup catalog + all inks referenced in jobs
  const inkMap = new Map<string, InkCatalogItem>();
  if (Array.isArray(data.inkCatalog)) {
    for (const item of data.inkCatalog) {
      if (item && typeof item.code === 'string') {
        const code = normalizeInkCode(item.code);
        if (code) {
          inkMap.set(code, {
            code,
            usageCount: typeof item.usageCount === 'number' ? item.usageCount : 1,
            lastUsedAt: typeof item.lastUsedAt === 'string' ? item.lastUsedAt : new Date().toISOString(),
          });
        }
      }
    }
  }
  for (const job of jobs) {
    for (const code of job.inkCodes) {
      if (!inkMap.has(code)) {
        inkMap.set(code, {
          code,
          usageCount: 1,
          lastUsedAt: job.updatedAt,
        });
      }
    }
  }

  return {
    app: 'PrintLog',
    version: 1,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
    clients,
    jobs,
    inkCatalog: Array.from(inkMap.values()),
  };
}

export async function importDatabasePayload(payload: BackupPayload): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.CLIENTS, STORES.JOBS, STORES.INK_CATALOG], 'readwrite');

  const clientStore = tx.objectStore(STORES.CLIENTS);
  const jobStore = tx.objectStore(STORES.JOBS);
  const inkStore = tx.objectStore(STORES.INK_CATALOG);

  clientStore.clear();
  jobStore.clear();
  inkStore.clear();

  for (const client of payload.clients) {
    clientStore.put(client);
  }
  for (const job of payload.jobs) {
    jobStore.put(job);
  }
  for (const ink of payload.inkCatalog) {
    inkStore.put(ink);
  }

  await transactionDone(tx);
}

export async function getStorageStats(): Promise<StorageStats> {
  const payload = await exportDatabasePayload();
  const serialized = JSON.stringify(payload);
  const estimatedBytes = new Blob([serialized]).size;
  const photoCount = payload.jobs.reduce((acc, j) => acc + (j.images?.length ?? 0), 0);

  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;

  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const estimate = await navigator.storage.estimate();
      quotaBytes = typeof estimate.quota === 'number' ? estimate.quota : null;
      usageBytes = typeof estimate.usage === 'number' ? estimate.usage : null;
    } catch {
      // Ignore storage estimate errors in restricted contexts
    }
  }

  return {
    clientCount: payload.clients.length,
    jobCount: payload.jobs.length,
    photoCount,
    inkCount: payload.inkCatalog.length,
    estimatedBytes,
    quotaBytes,
    usageBytes,
  };
}
