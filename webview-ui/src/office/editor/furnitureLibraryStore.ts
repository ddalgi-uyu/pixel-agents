import { useSyncExternalStore } from 'react';

/** One piece of the furniture library (server furnitureLibrary message). */
export interface FurnitureLibraryItem {
  dir: string;
  folder: string;
  id: string;
  name: string;
  category: string;
  /** Front view as a data:image/png URL. */
  preview: string;
  imported: boolean;
}

/** The library as last sent by the server; null = not asked for yet. */
let items: FurnitureLibraryItem[] | null = null;
const listeners = new Set<() => void>();

export function setFurnitureLibrary(next: FurnitureLibraryItem[]): void {
  items = next;
  for (const l of listeners) l();
}

/** The furniture library (Layout > Import), re-rendering when it changes. */
export function useFurnitureLibrary(): FurnitureLibraryItem[] | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => items,
  );
}
