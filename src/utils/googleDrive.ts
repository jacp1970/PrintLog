const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DRIVE_BACKUP_FILENAME = 'taller_serigrafia_backup.json';

const CLIENT_ID_STORAGE_KEY = 'printlog_google_client_id';
const LAST_SYNC_STORAGE_KEY = 'printlog_drive_last_sync';

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => TokenClient;
  revoke: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
}

// Keep access token strictly in memory (never localStorage/sessionStorage)
let memoryAccessToken: string | null = null;
let memoryTokenExpiresAt = 0;
let gisScriptPromise: Promise<void> | null = null;

export function getSavedGoogleClientId(): string {
  try {
    return localStorage.getItem(CLIENT_ID_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveGoogleClientId(clientId: string): void {
  try {
    const clean = clientId.trim();
    if (clean) {
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function getLastDriveSync(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLastDriveSync(isoDate: string): void {
  try {
    localStorage.setItem(LAST_SYNC_STORAGE_KEY, isoDate);
  } catch {
    // Ignore storage access errors
  }
}

export function getActiveDriveToken(): string | null {
  if (!memoryAccessToken) return null;
  if (Date.now() >= memoryTokenExpiresAt) {
    memoryAccessToken = null;
    memoryTokenExpiresAt = 0;
    return null;
  }
  return memoryAccessToken;
}

export function disconnectGoogleDrive(): void {
  const token = memoryAccessToken;
  memoryAccessToken = null;
  memoryTokenExpiresAt = 0;
  if (token && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(token);
    } catch {
      // Ignore revoke error
    }
  }
}

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    if (!navigator.onLine) {
      gisScriptPromise = null;
      reject(new Error('No hay conexión a internet para conectar con Google.'));
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisScriptPromise = null;
          reject(new Error('No se pudo cargar Google Identity Services.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('No se pudo cargar el servicio de autenticación de Google. Verifica tu conexión.'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

export async function connectGoogleDrive(clientId: string): Promise<string> {
  if (!navigator.onLine) {
    throw new Error('Sin conexión a internet. Conéctate para sincronizar con Google Drive.');
  }

  const trimmedId = clientId.trim();
  if (!trimmedId) {
    throw new Error('Introduce tu Google Client ID antes de conectar.');
  }

  await loadGisScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services no está disponible en este momento.');
  }

  return new Promise<string>((resolve, reject) => {
    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: trimmedId,
        scope: DRIVE_SCOPE,
        callback: (response: TokenResponse) => {
          if (response.error || !response.access_token) {
            reject(
              new Error(
                response.error_description ||
                  (response.error === 'access_denied'
                    ? 'Permiso cancelado por el usuario.'
                    : 'No se obtuvo autorización de Google Drive.')
              )
            );
            return;
          }
          memoryAccessToken = response.access_token;
          const expiresInSec = typeof response.expires_in === 'number' ? response.expires_in : 3500;
          memoryTokenExpiresAt = Date.now() + Math.max(60, expiresInSec - 60) * 1000;
          resolve(response.access_token);
        },
        error_callback: (err) => {
          if (err?.type === 'popup_closed') {
            reject(new Error('Se cerró la ventana de inicio de sesión antes de completar la conexión.'));
          } else if (err?.type === 'popup_failed_to_open') {
            reject(new Error('El navegador bloqueó la ventana emergente de Google. Permite popups e inténtalo de nuevo.'));
          } else {
            reject(new Error(err?.message || 'Error al iniciar sesión con Google. Revisa tu Client ID y el origen autorizado.'));
          }
        },
      });

      tokenClient.requestAccessToken({ prompt: memoryAccessToken ? '' : 'consent' });
    } catch {
      reject(new Error('No se pudo iniciar el cliente OAuth. Verifica que el Google Client ID sea correcto.'));
    }
  });
}

async function driveFetch(url: string, init: RequestInit): Promise<Response> {
  if (!navigator.onLine) {
    throw new Error('Sin conexión a internet.');
  }
  const response = await fetch(url, init);
  if (response.status === 401) {
    memoryAccessToken = null;
    memoryTokenExpiresAt = 0;
    throw new Error('La sesión de Google caducó. Pulsa "Conectar con Google" nuevamente.');
  }
  if (!response.ok) {
    let detail = '';
    try {
      const body = await response.json();
      detail = body?.error?.message || '';
    } catch {
      // ignore json parse error
    }
    throw new Error(detail ? `Error de Google Drive: ${detail}` : `Error de Google Drive (${response.status}).`);
  }
  return response;
}

export async function findDriveBackupFile(accessToken: string): Promise<DriveFileMeta | null> {
  const query = encodeURIComponent(
    `name = '${DRIVE_BACKUP_FILENAME}' and trashed = false`
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=1`;

  const res = await driveFetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function uploadBackupToDrive(
  accessToken: string,
  jsonContent: string,
  existingFileId?: string | null
): Promise<DriveFileMeta> {
  if (existingFileId) {
    const res = await driveFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=media&fields=id,name,modifiedTime,size`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: jsonContent,
      }
    );
    const meta = (await res.json()) as DriveFileMeta;
    saveLastDriveSync(meta.modifiedTime || new Date().toISOString());
    return meta;
  }

  const boundary = 'printlog_backup_boundary_' + Date.now();
  const metadata = JSON.stringify({
    name: DRIVE_BACKUP_FILENAME,
    mimeType: 'application/json',
  });

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  const meta = (await res.json()) as DriveFileMeta;
  saveLastDriveSync(meta.modifiedTime || new Date().toISOString());
  return meta;
}

export async function downloadBackupFromDrive(
  accessToken: string,
  fileId: string
): Promise<string> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  return res.text();
}
