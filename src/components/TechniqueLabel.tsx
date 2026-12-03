import React from 'react';
import type { Technique } from '../types';

interface TechniqueLabelProps {
  technique: Technique;
  size?: 'sm' | 'md';
}

export const TechniqueLabel: React.FC<TechniqueLabelProps> = ({ technique, size = 'sm' }) => {
  const isDTF = technique === 'DTF';
  const sizeClass =
    size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center font-semibold tracking-tight rounded-md whitespace-nowrap shrink-0 border ${sizeClass} ${
        isDTF
          ? 'bg-blue-50 text-blue-800 border-blue-200'
          : 'bg-orange-50 text-orange-800 border-orange-200'
      }`}
    >
      {technique}
    </span>
  );
};
