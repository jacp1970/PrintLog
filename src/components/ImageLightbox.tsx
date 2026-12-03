import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { JobImage } from '../types';

interface ImageLightboxProps {
  images: JobImage[];
  initialIndex: number;
  jobTitle: string;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  images,
  initialIndex,
  jobTitle,
  onClose,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);

  const safeIndex = Math.min(Math.max(index, 0), Math.max(0, images.length - 1));
  const current = images[safeIndex];

  useEffect(() => {
    setZoomed(false);
  }, [safeIndex]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && images.length > 1) {
        setIndex((prev) => (prev + 1) % images.length);
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [images.length, onClose]);

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-zinc-950 text-white"
      role="dialog"
      aria-modal="true"
      aria-label={`Visor de imagen: ${jobTitle}`}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-zinc-800 bg-zinc-950/90">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">{jobTitle}</p>
          <p className="text-xs font-mono tabular-nums text-zinc-400">
            Foto {safeIndex + 1} de {images.length}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? 'Alejar imagen' : 'Ampliar imagen'}
            className="flex h-11 px-3.5 items-center justify-center gap-1.5 rounded-xl bg-zinc-800 text-xs font-semibold text-zinc-100 hover:bg-zinc-700 transition-colors whitespace-nowrap"
          >
            {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
            <span>{zoomed ? '1x' : '2x'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar visor"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-800 text-zinc-100 hover:bg-zinc-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main viewport */}
      <div className="relative flex-1 overflow-auto flex items-center justify-center p-3">
        <img
          src={current.dataUrl}
          alt={`${jobTitle} — foto ${safeIndex + 1}`}
          referrerPolicy="no-referrer"
          onClick={() => setZoomed((z) => !z)}
          className={`transition-transform duration-200 select-none ${
            zoomed
              ? 'max-w-none w-[180%] sm:w-[140%] cursor-zoom-out'
              : 'max-h-full max-w-full object-contain cursor-zoom-in'
          }`}
        />

        {images.length > 1 && !zoomed && (
          <>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + images.length) % images.length)}
              aria-label="Foto anterior"
              className="fixed left-3 top-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-900/85 border border-zinc-700 text-white hover:bg-zinc-800 transition-colors"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % images.length)}
              aria-label="Foto siguiente"
              className="fixed right-3 top-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-900/85 border border-zinc-700 text-white hover:bg-zinc-800 transition-colors"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {/* Bottom thumbnails strip if multiple */}
      {images.length > 1 && (
        <div className="flex items-center justify-center gap-2 px-4 py-3 border-t border-zinc-800 bg-zinc-950 overflow-x-auto pb-safe">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Ver foto ${i + 1}`}
              className={`h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                i === safeIndex
                  ? 'border-orange-500 opacity-100'
                  : 'border-transparent opacity-55 hover:opacity-90'
              }`}
            >
              <img
                src={img.dataUrl}
                alt={`Miniatura ${i + 1}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
