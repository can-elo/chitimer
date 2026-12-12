import Dexie, { type EntityTable } from "dexie";
import type { Session, Solve } from "@/domain/solves/types";

export interface StoredAsset {
  key: string;
  value: string;
  updatedAt: number;
}

export class ChiTimerDatabase extends Dexie {
  sessions!: EntityTable<Session, "id">;
  solves!: EntityTable<Solve, "id">;
  assets!: EntityTable<StoredAsset, "key">;

  constructor() {
    super("ChiTimerDB");
    this.version(1).stores({
      sessions: "id, eventId, order, createdAt",
      solves: "id, sessionId, eventId, createdAt, [sessionId+createdAt]",
    });
    this.version(2).stores({
      sessions: "id, eventId, order, createdAt",
      solves: "id, sessionId, eventId, createdAt, [sessionId+createdAt]",
      assets: "key",
    });
  }
}

let dbInstance: ChiTimerDatabase | null = null;

export function getChiTimerDb(): ChiTimerDatabase {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB is only available in the browser environment.");
  }
  if (!dbInstance) {
    dbInstance = new ChiTimerDatabase();
  }
  return dbInstance;
}

const WALLPAPER_ASSET_KEY = "custom-wallpaper";

export async function saveUploadedWallpaper(dataUrl: string): Promise<void> {
  const db = getChiTimerDb();
  await db.assets.put({
    key: WALLPAPER_ASSET_KEY,
    value: dataUrl,
    updatedAt: Date.now(),
  });
}

export async function loadUploadedWallpaper(): Promise<string | null> {
  const db = getChiTimerDb();
  const row = await db.assets.get(WALLPAPER_ASSET_KEY);
  return row?.value ?? null;
}

export async function clearUploadedWallpaper(): Promise<void> {
  const db = getChiTimerDb();
  await db.assets.delete(WALLPAPER_ASSET_KEY);
}
