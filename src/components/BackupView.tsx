import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  HardDrive,
  HelpCircle,
  Loader2,
  LogOut,
  Upload,
} from 'lucide-react';
import {
  exportDatabasePayload,
  getStorageStats,
  importDatabasePayload,
  parseAndValidateBackup,
} from '../db';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { BackupPayload, StorageStats } from '../types';
import { formatBytes, formatDateTime, getTodayDateString } from '../utils/format';
import {
  connectGoogleDrive,
  disconnectGoogleDrive,
  downloadBackupFromDrive,
  DRIVE_BACKUP_FILENAME,
  findDriveBackupFile,
  getActiveDriveToken,
  getLastDriveSync,
  getSavedGoogleClientId,
  saveGoogleClientId,
  uploadBackupToDrive,
  type DriveFileMeta,
} from '../utils/googleDrive';
import { ConfirmDialog } from './ConfirmDialog';

interface BackupViewProps {
  onDataRestored: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export const BackupView: React.FC<BackupViewProps> = ({ onDataRestored, onNotify }) => {
  const isOnline = useOnlineStatus();
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);

  // Manual JSON backup state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    sourceLabel: string;
    payload: BackupPayload;
  } | null>(null);
  const [importing, setImporting] = useState(false);

  // Optional Google Drive state
  const [clientId, setClientId] = useState<string>(() => getSavedGoogleClientId());
  const [clientIdSaved, setClientIdSaved] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [copiedOrigin, setCopiedOrigin] = useState(false);
  const [driveConnected, setDriveConnected] = useState<boolean>(() =>
    Boolean(getActiveDriveToken())
  );
  const [driveBusy, setDriveBusy] = useState<'connect' | 'upload' | 'restore' | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(() => getLastDriveSync());
  const [pendingDriveOverwrite, setPendingDriveOverwrite] = useState<DriveFileMeta | null>(null);

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const refreshStats = async () => {
    setLoadingStats(true);
    try {
      const s = await getStorageStats();
      setStats(s);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    void refreshStats();
  }, []);

  // ==========================
  // BLOCK 1: MANUAL JSON BACKUP
  // ==========================

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const payload = await exportDatabasePayload();
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `printlog_backup_${getTodayDateString()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onNotify('Copia de seguridad descargada correctamente.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No se pudo generar el archivo de respaldo.',
        'error'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleImportFileSelected = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const payload = parseAndValidateBackup(text);
      setPendingImport({
        sourceLabel: file.name,
        payload,
      });
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'El archivo de respaldo no es válido.',
        'error'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setImporting(true);
    try {
      await importDatabasePayload(pendingImport.payload);
      await onDataRestored();
      await refreshStats();
      setPendingImport(null);
      onNotify('Datos restaurados correctamente en este dispositivo.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Error al restaurar los datos.',
        'error'
      );
    } finally {
      setImporting(false);
    }
  };

  // ==========================
  // BLOCK 2: GOOGLE DRIVE SYNC
  // ==========================

  const handleSaveClientId = () => {
    saveGoogleClientId(clientId);
    setClientIdSaved(true);
    setDriveError(null);
    setTimeout(() => setClientIdSaved(false), 2000);
  };

  const handleCopyOrigin = async () => {
    if (!currentOrigin) return;
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setCopiedOrigin(true);
      setTimeout(() => setCopiedOrigin(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const ensureDriveToken = async (): Promise<string> => {
    const existing = getActiveDriveToken();
    if (existing) {
      setDriveConnected(true);
      return existing;
    }
    const cleanId = clientId.trim();
    if (!cleanId) {
      throw new Error('Configura primero tu Google Client ID para conectar con Google Drive.');
    }
    saveGoogleClientId(cleanId);
    const token = await connectGoogleDrive(cleanId);
    setDriveConnected(true);
    return token;
  };

  const handleConnectDrive = async () => {
    setDriveError(null);
    if (!isOnline) {
      setDriveError('No hay conexión a internet. Conéctate para iniciar sesión con Google.');
      return;
    }
    if (!clientId.trim()) {
      setDriveError('Introduce tu Google Client ID antes de conectar.');
      return;
    }

    setDriveBusy('connect');
    try {
      saveGoogleClientId(clientId.trim());
      await connectGoogleDrive(clientId.trim());
      setDriveConnected(true);
      onNotify('Conectado con Google Drive.', 'success');
    } catch (err) {
      setDriveConnected(false);
      setDriveError(err instanceof Error ? err.message : 'No se pudo conectar con Google.');
    } finally {
      setDriveBusy(null);
    }
  };

  const handleDisconnectDrive = () => {
    disconnectGoogleDrive();
    setDriveConnected(false);
    setDriveError(null);
    onNotify('Sesión de Google Drive cerrada.', 'success');
  };

  const executeDriveUpload = async (existingFileId?: string | null) => {
    setDriveError(null);
    setDriveBusy('upload');
    try {
      const token = await ensureDriveToken();
      const payload = await exportDatabasePayload();
      const json = JSON.stringify(payload);
      const uploaded = await uploadBackupToDrive(token, json, existingFileId);
      const syncTime = uploaded.modifiedTime || new Date().toISOString();
      setLastSync(syncTime);
      setPendingDriveOverwrite(null);
      onNotify('Respaldo subido a Google Drive correctamente.', 'success');
    } catch (err) {
      if (!getActiveDriveToken()) setDriveConnected(false);
      setDriveError(err instanceof Error ? err.message : 'No se pudo subir el respaldo a Drive.');
    } finally {
      setDriveBusy(null);
    }
  };

  const handleUploadDriveClick = async () => {
    setDriveError(null);
    if (!isOnline) {
      setDriveError('Sin conexión a internet. No es posible subir el respaldo ahora.');
      return;
    }
    setDriveBusy('upload');
    try {
      const token = await ensureDriveToken();
      const existing = await findDriveBackupFile(token);
      if (existing) {
        setDriveBusy(null);
        setPendingDriveOverwrite(existing);
        return;
      }
      await executeDriveUpload(null);
    } catch (err) {
      if (!getActiveDriveToken()) setDriveConnected(false);
      setDriveError(err instanceof Error ? err.message : 'No se pudo comprobar tu Google Drive.');
      setDriveBusy(null);
    }
  };

  const handleRestoreDriveClick = async () => {
    setDriveError(null);
    if (!isOnline) {
      setDriveError('Sin conexión a internet. No es posible descargar el respaldo ahora.');
      return;
    }
    setDriveBusy('restore');
    try {
      const token = await ensureDriveToken();
      const existing = await findDriveBackupFile(token);
      if (!existing) {
        setDriveError(
          `No se encontró el archivo "${DRIVE_BACKUP_FILENAME}" en tu Google Drive.`
        );
        return;
      }
      const rawJson = await downloadBackupFromDrive(token, existing.id);
      const payload = parseAndValidateBackup(rawJson);
      setPendingImport({
        sourceLabel: `Google Drive (${DRIVE_BACKUP_FILENAME})`,
        payload,
      });
    } catch (err) {
      if (!getActiveDriveToken()) setDriveConnected(false);
      setDriveError(
        err instanceof Error ? err.message : 'No se pudo descargar el respaldo desde Drive.'
      );
    } finally {
      setDriveBusy(null);
    }
  };

  const pendingPhotosCount = pendingImport
    ? pendingImport.payload.jobs.reduce((acc, j) => acc + j.images.length, 0)
    : 0;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Respaldo y datos</h1>
        <p className="text-sm text-zinc-600 mt-0.5">
          Todos tus datos viven en tu dispositivo. Crea copias de seguridad locales o en Google Drive cuando quieras.
        </p>
      </div>

      {/* STORAGE OVERVIEW CARD */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-white shrink-0">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-950">Almacenamiento local</h2>
              <p className="text-xs text-zinc-500">Base de datos IndexedDB en este navegador</p>
            </div>
          </div>

          <span className="font-mono text-sm font-bold tabular-nums text-zinc-900">
            {loadingStats || !stats ? '...' : formatBytes(stats.estimatedBytes)}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Clientes', value: stats?.clientCount ?? 0 },
            { label: 'Trabajos', value: stats?.jobCount ?? 0 },
            { label: 'Fotos', value: stats?.photoCount ?? 0 },
            { label: 'Tintas', value: stats?.inkCount ?? 0 },
          ].map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl bg-zinc-50 border border-zinc-200/80 px-3.5 py-3"
            >
              <p className="text-xs font-medium text-zinc-500">{metric.label}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-zinc-950">
                {loadingStats ? '—' : metric.value}
              </p>
            </div>
          ))}
        </div>

        {stats?.quotaBytes && stats.quotaBytes > 0 && (
          <div className="pt-1 text-xs text-zinc-500 flex items-center justify-between gap-2 font-mono tabular-nums">
            <span>Espacio estimado de datos: {formatBytes(stats.estimatedBytes)}</span>
            <span>Cuota disponible: {formatBytes(stats.quotaBytes)}</span>
          </div>
        )}
      </section>

      {/* BLOCK 1: MANUAL LOCAL BACKUP */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">Copia de seguridad manual</h2>
          <p className="mt-1 text-sm text-zinc-600">
            Funciona siempre y sin configuración. Exporta un único archivo <span className="font-mono text-xs">.json</span> con clientes, trabajos, tintas y fotos comprimidas para guardarlo o pasarlo a otro móvil.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleImportFileSelected(e.target.files?.[0] ?? null)}
          className="hidden"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void handleExportJson()}
            disabled={exporting}
            className="min-h-[52px] rounded-xl bg-zinc-950 px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>Exportar copia de seguridad (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[52px] rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 active:scale-[0.99] transition flex items-center justify-center gap-2"
          >
            <Upload className="h-4 w-4" />
            <span>Importar copia de seguridad (.json)</span>
          </button>
        </div>
      </section>

      {/* BLOCK 2: OPTIONAL GOOGLE DRIVE SYNC */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Cloud className="h-5 w-5 text-blue-700 shrink-0" />
              <h2 className="text-lg font-bold text-zinc-950">
                Sincronización con Google Drive
              </h2>
            </div>
            <p className="mt-1 text-sm text-zinc-600">
              <span className="font-semibold text-zinc-800">Opcional.</span> Guarda y restaura el archivo{' '}
              <span className="font-mono text-xs text-zinc-800">{DRIVE_BACKUP_FILENAME}</span>{' '}
              directamente en tu propia cuenta de Google Drive.
            </p>
          </div>
          <span className="text-xs font-medium text-zinc-500 whitespace-nowrap">
            {driveConnected ? 'Sesión conectada' : 'Configuración opcional'}
          </span>
        </div>

        {/* Google Client ID Field */}
        <div className="space-y-2">
          <label htmlFor="google-client-id" className="block text-sm font-semibold text-zinc-800">
            Google Client ID (OAuth 2.0)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="google-client-id"
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="1234567890-xxxx.apps.googleusercontent.com"
              className="flex-1 min-h-[48px] rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-xs sm:text-sm text-zinc-950 placeholder:font-sans placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
            <button
              type="button"
              onClick={handleSaveClientId}
              className="min-h-[48px] rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-100 whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5"
            >
              {clientIdSaved ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span>Guardado</span>
                </>
              ) : (
                <span>Guardar ID</span>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Google Cloud Instructions */}
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowInstructions((v) => !v)}
            aria-expanded={showInstructions}
            className="w-full min-h-[46px] px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-zinc-800 flex items-center justify-between gap-2 hover:bg-zinc-100/80 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-zinc-500 shrink-0" />
              <span>¿Cómo obtener tu Google Client ID en Google Cloud?</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-zinc-500 transition-transform shrink-0 ${
                showInstructions ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showInstructions && (
            <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-zinc-700 space-y-2.5 border-t border-zinc-200">
              <ol className="list-decimal pl-5 space-y-1.5 leading-relaxed">
                <li>
                  Abre <strong className="font-semibold text-zinc-950">Google Cloud Console</strong> y crea o selecciona un proyecto.
                </li>
                <li>
                  Ve a <strong className="font-semibold text-zinc-950">APIs y servicios → Biblioteca</strong> y activa la <strong className="font-semibold text-zinc-950">Google Drive API</strong>.
                </li>
                <li>
                  En <strong className="font-semibold text-zinc-950">Pantalla de consentimiento de OAuth</strong>, configura tipo Externo y añade tu correo como usuario de prueba.
                </li>
                <li>
                  En <strong className="font-semibold text-zinc-950">Credenciales → Crear credenciales → ID de cliente de OAuth</strong>, elige <strong className="font-semibold text-zinc-950">Aplicación web</strong>.
                </li>
                <li>
                  En <strong className="font-semibold text-zinc-950">Orígenes de JavaScript autorizados</strong>, añade esta dirección exacta:
                </li>
              </ol>

              {currentOrigin && (
                <div className="flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-2">
                  <code className="flex-1 font-mono text-xs text-zinc-900 truncate">
                    {currentOrigin}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyOrigin()}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-200 shrink-0"
                  >
                    {copiedOrigin ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <p className="text-xs text-zinc-500">
                PrintLog solicita únicamente el permiso mínimo <code className="font-mono">drive.file</code> (solo accede al archivo de respaldo creado por esta app).
              </p>
            </div>
          )}
        </div>

        {/* Last Sync Info */}
        {lastSync && (
          <p className="text-xs text-zinc-600 font-mono tabular-nums">
            Última subida a Google Drive: <strong className="text-zinc-900">{formatDateTime(lastSync)}</strong>
          </p>
        )}

        {/* Drive Error Box */}
        {driveError && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm font-medium text-red-700"
          >
            {driveError}
          </div>
        )}

        {/* Google Drive Action Buttons */}
        <div className="space-y-2.5 pt-1">
          {!driveConnected ? (
            <button
              type="button"
              onClick={() => void handleConnectDrive()}
              disabled={driveBusy !== null || !isOnline}
              className="w-full min-h-[50px] rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 active:scale-[0.99] transition flex items-center justify-center gap-3 disabled:opacity-55"
            >
              {driveBusy === 'connect' ? (
                <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
              ) : (
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>
                {!isOnline ? 'Sin conexión a internet' : 'Conectar con Google'}
              </span>
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5">
              <span className="text-xs sm:text-sm font-semibold text-emerald-900">
                Conectado a Google Drive (listo para sincronizar)
              </span>
              <button
                type="button"
                onClick={handleDisconnectDrive}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-white border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Desconectar</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleUploadDriveClick()}
              disabled={driveBusy !== null || !isOnline || !clientId.trim()}
              className="min-h-[50px] rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {driveBusy === 'upload' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CloudUpload className="h-4 w-4" />
              )}
              <span>Subir respaldo a Google Drive</span>
            </button>

            <button
              type="button"
              onClick={() => void handleRestoreDriveClick()}
              disabled={driveBusy !== null || !isOnline || !clientId.trim()}
              className="min-h-[50px] rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {driveBusy === 'restore' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CloudDownload className="h-4 w-4" />
              )}
              <span>Restaurar desde Google Drive</span>
            </button>
          </div>
        </div>
      </section>

      {/* Confirm Overwrite Local DB on Import / Drive Restore */}
      <ConfirmDialog
        open={Boolean(pendingImport)}
        title="¿Restaurar copia de seguridad?"
        description={
          pendingImport
            ? `Origen: ${pendingImport.sourceLabel}\n\nEsta copia contiene ${pendingImport.payload.clients.length} clientes, ${pendingImport.payload.jobs.length} trabajos y ${pendingPhotosCount} fotos.\n\nAl confirmar, se reemplazarán todos los datos locales actuales en este dispositivo.`
            : ''
        }
        confirmLabel="Reemplazar y restaurar"
        danger
        busy={importing}
        onConfirm={() => void handleConfirmImport()}
        onCancel={() => setPendingImport(null)}
      />

      {/* Confirm Overwrite Existing File in Google Drive */}
      <ConfirmDialog
        open={Boolean(pendingDriveOverwrite)}
        title="¿Actualizar respaldo en Google Drive?"
        description={
          pendingDriveOverwrite
            ? `Ya existe el archivo "${pendingDriveOverwrite.name}" en tu Google Drive${
                pendingDriveOverwrite.modifiedTime
                  ? ` (modificado el ${formatDateTime(pendingDriveOverwrite.modifiedTime)})`
                  : ''
              }.\n\n¿Deseas sobrescribirlo con tus datos locales actuales?`
            : ''
        }
        confirmLabel="Sobrescribir respaldo"
        busy={driveBusy === 'upload'}
        onConfirm={() => void executeDriveUpload(pendingDriveOverwrite?.id)}
        onCancel={() => setPendingDriveOverwrite(null)}
      />
    </div>
  );
};
