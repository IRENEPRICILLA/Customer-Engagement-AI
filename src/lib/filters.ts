import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DateRange } from './types';

interface FiltersState {
  range: '7d' | '30d' | '90d';
  compare: boolean;
  setRange: (r: DateRange) => void;
  toggleCompare: () => void;
}

export const useFilters = create<FiltersState>()(
  persist(
    (set, get) => ({
      range: '30d',
      compare: true,
      setRange: (range) => set({ range }),
      toggleCompare: () => set({ compare: !get().compare }),
    }),
    { name: 'ui-filters' }
  )
);

export function rangeStart(range: DateRange): Date {
  const d = new Date();
  if (range === '7d') d.setDate(d.getDate() - 7);
  else if (range === '30d') d.setDate(d.getDate() - 30);
  else d.setDate(d.getDate() - 90);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function priorRange(range: DateRange): { start: Date; end: Date } {
  const now = new Date();
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const end = new Date(now);
  end.setDate(end.getDate() - days);
  const start = new Date(end);
  start.setDate(start.getDate() - days);
  return { start, end };
}
