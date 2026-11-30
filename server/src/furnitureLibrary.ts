import * as fs from 'fs';
import * as path from 'path';

/**
 * A furniture LIBRARY beside an external asset directory: pieces you could
 * add, kept apart from the ones the office loads. An asset directory may hold
 *
 *   <dir>/library/furniture/<FOLDER>/manifest.json + PNGs   (everything on offer)
 *   <dir>/assets/furniture/<FOLDER>/...                      (what the office loads)
 *
 * Layout > Import previews the library and copies the pieces a user picks into
 * assets/furniture/ (or removes them). Placed pieces of a removed one are
 * hidden, not deleted from the layout, and come back if it is imported again.
 */

export interface LibraryItem {
  /** The asset directory it belongs to (one of config.externalAssetDirectories). */
  dir: string;
  /** Its folder name under library/furniture/. */
  folder: string;
  id: string;
  name: string;
  category: string;
  /** The front view as a data: URL, for the preview. */
  preview: string;
  imported: boolean;
}

/** A folder name we will copy or delete: letters, digits, _ and - only. */
const SAFE_FOLDER = /^[A-Za-z0-9_-]{1,128}$/;
/** Previews bigger than this are left out (a library is meant to be small sprites). */
const MAX_PREVIEW_BYTES = 256 * 1024;

const libraryRoot = (dir: string): string => path.join(dir, 'library', 'furniture');
const activeRoot = (dir: string): string => path.join(dir, 'assets', 'furniture');

function readJson(file: string): Record<string, unknown> | null {
  try {
    const v = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The file of the view to preview: the asset's own, or a group's front member. */
function previewFile(manifest: Record<string, unknown>): string | null {
  if (typeof manifest.file === 'string') return manifest.file;
  const members = Array.isArray(manifest.members) ? manifest.members : [];
  const front =
    members.find((m) => (m as Record<string, unknown>)?.orientation === 'front') ?? members[0];
  const file = (front as Record<string, unknown> | undefined)?.file;
  return typeof file === 'string' ? file : null;
}

/** Every library piece across the given asset directories. */
export function listFurnitureLibrary(dirs: readonly string[]): LibraryItem[] {
  const items: LibraryItem[] = [];
  for (const dir of dirs) {
    let folders: string[];
    try {
      folders = fs.readdirSync(libraryRoot(dir)).filter((f) => SAFE_FOLDER.test(f));
    } catch {
      continue; // no library here
    }
    for (const folder of folders.sort()) {
      const base = path.join(libraryRoot(dir), folder);
      const manifest = readJson(path.join(base, 'manifest.json'));
      if (!manifest || typeof manifest.id !== 'string') continue;
      const file = previewFile(manifest);
      if (!file || path.basename(file) !== file) continue;
      let preview = '';
      try {
        const png = fs.readFileSync(path.join(base, file));
        if (png.length <= MAX_PREVIEW_BYTES)
          preview = `data:image/png;base64,${png.toString('base64')}`;
      } catch {
        continue;
      }
      items.push({
        dir,
        folder,
        id: manifest.id,
        name: typeof manifest.name === 'string' ? manifest.name : manifest.id,
        category: typeof manifest.category === 'string' ? manifest.category : 'misc',
        preview,
        imported: fs.existsSync(path.join(activeRoot(dir), folder)),
      });
    }
  }
  return items;
}

/**
 * Import a library piece into the office (copy it into assets/furniture/) or
 * remove it. Only for a configured asset directory and a folder its library
 * really has. Returns false when refused or nothing changed.
 */
export function setLibraryItemImported(
  dirs: readonly string[],
  dir: unknown,
  folder: unknown,
  imported: boolean,
): boolean {
  if (typeof dir !== 'string' || !dirs.includes(dir)) return false;
  if (typeof folder !== 'string' || !SAFE_FOLDER.test(folder)) return false;
  const source = path.join(libraryRoot(dir), folder);
  const target = path.join(activeRoot(dir), folder);
  if (!fs.existsSync(path.join(source, 'manifest.json'))) return false;
  try {
    if (imported) {
      if (fs.existsSync(target)) return false;
      fs.mkdirSync(activeRoot(dir), { recursive: true });
      fs.cpSync(source, target, { recursive: true });
    } else {
      if (!fs.existsSync(target)) return false;
      fs.rmSync(target, { recursive: true, force: true });
    }
    return true;
  } catch (err) {
    console.error('[Pixel Agents] Furniture library change failed:', err);
    return false;
  }
}
