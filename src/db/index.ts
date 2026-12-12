import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type ChiTimerDb = PostgresJsDatabase<typeof schema>;

declare global {
  var __chitimerPgClient: postgres.Sql | undefined;
  var __chitimerDb: ChiTimerDb | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * Returns a singleton Drizzle PostgreSQL client, or null when DATABASE_URL is not configured
 * (allowing ChiTimer to run 100% locally in Guest Mode with zero setup).
 */
export function getDb(): ChiTimerDb | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;

  if (!globalThis.__chitimerPgClient) {
    globalThis.__chitimerPgClient = postgres(url, {
      max: 10,
      prepare: false, // Required for Neon / Supabase transaction poolers (PgBouncer)
    });
  }

  if (!globalThis.__chitimerDb) {
    globalThis.__chitimerDb = drizzle(globalThis.__chitimerPgClient, {
      schema,
    });
  }

  return globalThis.__chitimerDb;
}
