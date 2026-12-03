import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-700 active:scale-[0.98] transition whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>Instalar app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 transition whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4 text-orange-600" />
          <span>Instalar</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/60 p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-white p-6 shadow-xl pb-safe">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-zinc-950">Instalar PrintLog</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar instrucciones"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2.5 text-sm text-zinc-700 list-decimal pl-5">
                <li>
                  Pulsa el icono <strong className="inline-flex items-center gap-1 font-semibold text-zinc-950"><Share className="h-3.5 w-3.5" /> Compartir</strong> en la barra inferior de Safari.
                </li>
                <li>
                  Desplázate y elige <strong className="font-semibold text-zinc-950">Añadir a pantalla de inicio</strong>.
                </li>
                <li>
                  Pulsa <strong className="font-semibold text-zinc-950">Añadir</strong> para abrir PrintLog como app independiente.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[48px] rounded-xl bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
