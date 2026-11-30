import { useEffect, useMemo, useState } from 'react';

import { Button } from '../../components/ui/Button.js';
import { useT } from '../../i18n.js';
import { transport } from '../../transport/index.js';
import { FURNITURE_CATEGORIES } from '../layout/furnitureCatalog.js';
import type { FurnitureLibraryItem } from './furnitureLibraryStore.js';
import { useFurnitureLibrary } from './furnitureLibraryStore.js';

/** Preview box size (CSS px); sprites are scaled by whole steps to fit. */
const TILE_PX = 44;
const PREVIEW_MAX_PX = 38;

const catKey = (id: string): string => `cat${id[0].toUpperCase()}${id.slice(1)}`;

/**
 * Layout > Import: every piece of the furniture library (an asset folder's
 * library/furniture/), previewed. A click adds it to the furniture tabs or
 * takes it out again; the server copies it and tells every office.
 */
export function ImportPanel() {
  const t = useT();
  const items = useFurnitureLibrary();
  const [category, setCategory] = useState<string>('all');

  useEffect(() => {
    transport.send({ type: 'requestFurnitureLibrary' });
  }, []);

  const categories = useMemo(() => {
    const present = new Set((items ?? []).map((i) => i.category));
    return FURNITURE_CATEGORIES.filter((c) => present.has(c.id));
  }, [items]);
  const shown = (items ?? []).filter((i) => category === 'all' || i.category === category);

  if (items === null) {
    return <div className="text-sm text-text-muted px-4">{t('importLoading')}</div>;
  }
  if (items.length === 0) {
    return <div className="text-sm text-text-muted px-4 max-w-[560px]">{t('importEmpty')}</div>;
  }
  const added = items.filter((i) => i.imported).length;

  return (
    <div className="flex flex-col gap-4 max-w-[min(680px,calc(100vw-40px))]">
      <div className="text-sm text-text-muted px-4">
        {t('importHint')} ({added} / {items.length})
      </div>
      <div className="flex gap-4 flex-wrap items-center">
        <Button
          variant={category === 'all' ? 'active' : 'ghost'}
          size="sm"
          onClick={() => setCategory('all')}
        >
          {t('importAll')}
        </Button>
        {categories.map((c) => (
          <Button
            key={c.id}
            variant={category === c.id ? 'active' : 'ghost'}
            size="sm"
            onClick={() => setCategory(c.id)}
          >
            {t(catKey(c.id))}
          </Button>
        ))}
      </div>
      <div
        className="flex flex-wrap gap-2 overflow-y-auto"
        style={{ maxHeight: TILE_PX * 4 + 8 }}
        data-testid="import-library"
      >
        {shown.map((item) => (
          <LibraryTile key={`${item.dir}/${item.folder}`} item={item} />
        ))}
      </div>
    </div>
  );
}

function LibraryTile({ item }: { item: FurnitureLibraryItem }) {
  const t = useT();
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const scale = size ? Math.max(1, Math.floor(PREVIEW_MAX_PX / Math.max(size.w, size.h))) : 1;
  return (
    <button
      title={`${item.name} — ${item.imported ? t('importRemove') : t('importAdd')}`}
      aria-pressed={item.imported}
      onClick={() =>
        transport.send({
          type: 'setLibraryImported',
          dir: item.dir,
          folder: item.folder,
          imported: !item.imported,
        })
      }
      className={`relative shrink-0 p-0 rounded-none cursor-pointer border-2 flex items-center justify-center bg-bg-dark ${
        item.imported ? 'border-accent' : 'border-transparent opacity-55 hover:opacity-100'
      }`}
      style={{ width: TILE_PX, height: TILE_PX }}
    >
      <img
        src={item.preview}
        alt={item.name}
        draggable={false}
        onLoad={(e) =>
          setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
        }
        style={{
          imageRendering: 'pixelated',
          width: size ? size.w * scale : undefined,
          height: size ? size.h * scale : undefined,
          maxWidth: PREVIEW_MAX_PX,
          maxHeight: PREVIEW_MAX_PX,
        }}
      />
      {item.imported && (
        <span className="absolute top-0 right-0 text-xs leading-none bg-accent text-text-on-accent px-1">
          ✓
        </span>
      )}
    </button>
  );
}
