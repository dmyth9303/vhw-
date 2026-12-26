/**
 * Local Instant Pixel Archive Vault (IndexedDB-backed)
 * Persists lossless RGB Pixel Archive Frames (2D Image / 3D Voxel / VideoPixel)
 * locally in the browser for sub-5ms instant re-mount across sessions.
 */

export interface SavedPixelVaultItem {
  id: string;
  name: string;
  carrier: 'image-2d' | 'voxel-3d' | 'videopixel';
  layout: 'linear' | 'hilbert' | 'ecc-parity';
  compressed: boolean;
  fileCount: number;
  originalBytes: number;
  storedBytes: number;
  width: number;
  height: number;
  frameCount: number;
  assetRoles: string[];
  savedAtIso: string;
  /** Raw VHW1/VHW2 RGB stream (or exact RGBA bytes for instant restore) */
  rgbaBytes: Uint8Array;
  thumbnailDataUrl?: string;
}

const DB_NAME = 'vhw_pixel_archive_vault_v1';
const STORE_NAME = 'archives';
const DB_VERSION = 1;

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in this environment'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open pixel vault DB'));
  });
}

export async function listSavedPixelArchives(): Promise<SavedPixelVaultItem[]> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as SavedPixelVaultItem[];
        items.sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function savePixelArchiveToVault(item: SavedPixelVaultItem): Promise<boolean> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(item);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}

export async function deletePixelArchiveFromVault(id: string): Promise<boolean> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}
