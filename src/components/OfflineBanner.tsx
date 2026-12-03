import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-amber-950 text-amber-100 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b border-amber-800"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" />
      <span>Sin conexión — Tus datos siguen guardándose en local.</span>
    </div>
  );
};
