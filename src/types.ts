export type Technique = 'Serigrafía' | 'DTF';

export type TabId = 'trabajos' | 'clientes' | 'nuevo' | 'respaldo';

export interface Client {
  id: string;
  name: string;
  phone?: string;
  notes?: string;
  createdAt: string;
}

export interface JobImage {
  id: string;
  dataUrl: string;
  createdAt: string;
}

export interface Job {
  id: string;
  clientId: string;
  title: string;
  technique: Technique;
  dates: string[]; // YYYY-MM-DD strings
  inkCodes: string[];
  observations: string;
  images: JobImage[];
  createdAt: string;
  updatedAt: string;
}

export interface InkCatalogItem {
  code: string;
  usageCount: number;
  lastUsedAt: string;
}

export interface BackupPayload {
  app: 'PrintLog';
  version: number;
  exportedAt: string;
  clients: Client[];
  jobs: Job[];
  inkCatalog: InkCatalogItem[];
}

export interface StorageStats {
  clientCount: number;
  jobCount: number;
  photoCount: number;
  inkCount: number;
  estimatedBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
}
