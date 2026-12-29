import { drizzle } from "drizzle-orm/node-postgres"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

type Database = NodePgDatabase<typeof schema>

function createDatabase(): Database {
  // The Supabase integration exposes Postgres as POSTGRES_URL (pooled, port 6543);
  // a manually configured DATABASE_URL still takes precedence when present.
  const rawConnectionString =
    process.env.DATABASE_URL ??
    process.env.POSTGRES_URL ??
    process.env.POSTGRES_PRISMA_URL ??
    process.env.POSTGRES_URL_NON_POOLING

  if (!rawConnectionString) {
    throw new Error("Postgres is not configured: set DATABASE_URL or connect Supabase (POSTGRES_URL).")
  }

  const connectionUrl = new URL(rawConnectionString)
  // Supabase's pooler presents a certificate from Supabase's own CA. pg v8.22 maps
  // sslmode=require to verify-full, which rejects that chain, while Supabase's
  // connection string intends libpq's "require" (encrypt, no CA check). Mirror
  // that for Supabase hosts; any other host keeps the string as configured.
  const isSupabaseHost = /(^|\.)(pooler\.supabase\.com|supabase\.co|supabase\.com)$/i.test(connectionUrl.hostname)

  let connectionString = rawConnectionString
  let ssl: { rejectUnauthorized: false } | undefined

  if (isSupabaseHost) {
    connectionUrl.searchParams.delete("sslmode")
    connectionUrl.searchParams.delete("uselibpqcompat")
    connectionString = connectionUrl.toString()
    ssl = { rejectUnauthorized: false }
  }

  const pool = new Pool({ connectionString, ssl, max: 5, idleTimeoutMillis: 10_000 })
  return drizzle(pool, { schema })
}

let instance: Database | undefined

// Built on first use so importing this module (e.g. during `next build`) does
// not require database credentials.
function getDatabase(): Database {
  instance ??= createDatabase()
  return instance
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const database = getDatabase()
    const value = Reflect.get(database, prop, database)
    return typeof value === "function" ? value.bind(database) : value
  },
})
