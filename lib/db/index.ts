import { drizzle } from "drizzle-orm/node-postgres"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import { resolveConnectionConfig } from "./config"
import * as schema from "./schema"

type Database = NodePgDatabase<typeof schema>

function createDatabase(): Database {
  const pool = new Pool({ ...resolveConnectionConfig(), max: 5, idleTimeoutMillis: 10_000 })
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
