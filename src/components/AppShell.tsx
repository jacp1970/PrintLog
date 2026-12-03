import React from 'react';
import { Briefcase, HardDrive, PlusCircle, Users } from 'lucide-react';
import type { TabId } from '../types';
import { OfflineBanner } from './OfflineBanner';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  isEditingJob?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'trabajos', label: 'Trabajos', icon: Briefcase },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'nuevo', label: 'Nuevo', icon: PlusCircle },
  { id: 'respaldo', label: 'Respaldo', icon: HardDrive },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  isEditingJob = false,
  children,
}) => {
  return (
    <div className="min-h-screen flex flex-col bg-zinc-100 text-zinc-950">
      <OfflineBanner />

      {/* Top Header: 3-zone contract on desktop, compact scrolling bar on mobile */}
      <header className="bg-zinc-950 text-white border-b border-zinc-800">
        <div className="mx-auto max-w-6xl flex items-center justify-between gap-8 px-4 sm:px-6 h-14 lg:h-16">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('trabajos')}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 rounded-lg"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-orange-600 text-white font-display font-bold text-sm">
              P
            </span>
            <span>PrintLog</span>
          </button>

          {/* Zone 2: Desktop 4 single-line nav links */}
          <nav
            aria-label="Navegación principal"
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-white border-orange-500 font-semibold'
                      : 'text-zinc-400 border-transparent hover:text-zinc-100'
                  }`}
                >
                  {item.id === 'nuevo' && isEditingJob ? 'Editando' : item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single contextual primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {activeTab !== 'nuevo' && (
              <button
                type="button"
                onClick={() => onSelectTab('nuevo')}
                className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Nuevo trabajo</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 pt-5 pb-24 lg:pb-12">
        {children}
      </main>

      {/* Fixed Bottom Android-style Navigation Bar (Mobile / Tablet) */}
      <nav
        aria-label="Navegación inferior"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-zinc-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-16 max-w-xl mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center min-h-[48px] transition-colors ${
                  active ? 'text-orange-600' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-10 bg-orange-600 rounded-b-full"
                  />
                )}
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="mt-1 text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
