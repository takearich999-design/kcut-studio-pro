import { TemplateId } from './templates';

export interface PageChannel {
  id: string;
  name: string;
  templateId: TemplateId;
  hashtags: string;
  createdAt: number;
}

export interface VaultModel {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  isVideo: boolean;
  createdAt: number;
}

const DB_NAME = 'kcut_studio_pro_vault';
const DB_VERSION = 1;
const STORE_CHANNELS = 'channels';
const STORE_MODELS = 'models';

export const DEFAULT_CHANNELS: PageChannel[] = [
  {
    id: 'ch_warehouse',
    name: 'ป้ายยาโกดังราคาส่ง',
    templateId: 'warehouse',
    hashtags: '#โกดังราคาส่ง #ป้ายยาของดี #ราคาส่ง #ShopeeVideo #TikTokShop',
    createdAt: 1,
  },
  {
    id: 'ch_fashion',
    name: 'แฟชั่น & บิกินี่',
    templateId: 'beach',
    hashtags: '#แฟชั่นซัมเมอร์ #บิกินี่ #รีวิวชุดสวย #ป้ายยาแฟชั่น #TikTokแฟชั่น',
    createdAt: 2,
  },
  {
    id: 'ch_home',
    name: 'รีวิวของใช้ในบ้าน',
    templateId: 'minimal',
    hashtags: '#ของใช้ในบ้าน #รีวิวของใช้ #ของดีบอกต่อ #บ้านมินิมอล',
    createdAt: 3,
  },
  {
    id: 'ch_pets',
    name: 'สัตว์เลี้ยงน่ารัก',
    templateId: 'cafe',
    hashtags: '#ทาสหมา #ทาสแมว #ของใช้สัตว์เลี้ยง #ขนมหมา #ป้ายยาสัตว์เลี้ยง',
    createdAt: 4,
  },
];

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CHANNELS)) {
        db.createObjectStore(STORE_CHANNELS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MODELS)) {
        db.createObjectStore(STORE_MODELS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getChannels(): Promise<PageChannel[]> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CHANNELS, 'readwrite');
      const store = tx.objectStore(STORE_CHANNELS);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as PageChannel[];
        if (items.length === 0) {
          DEFAULT_CHANNELS.forEach((ch) => store.put(ch));
          resolve([...DEFAULT_CHANNELS]);
        } else {
          resolve(items.sort((a, b) => a.createdAt - b.createdAt));
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [...DEFAULT_CHANNELS];
  }
}

export async function saveChannel(channel: PageChannel): Promise<void> {
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CHANNELS, 'readwrite');
    tx.objectStore(STORE_CHANNELS).put(channel);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getSavedModels(): Promise<VaultModel[]> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MODELS, 'readonly');
      const req = tx.objectStore(STORE_MODELS).getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as VaultModel[];
        resolve(items.sort((a, b) => b.createdAt - a.createdAt));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveModelToVault(model: VaultModel): Promise<void> {
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MODELS, 'readwrite');
    tx.objectStore(STORE_MODELS).put(model);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteModelFromVault(id: string): Promise<void> {
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MODELS, 'readwrite');
    tx.objectStore(STORE_MODELS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
