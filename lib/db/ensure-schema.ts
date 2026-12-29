import { Pool } from "pg"
import { resolveConnectionConfig } from "./config"

// Idempotent migration statements mirroring lib/db/schema.ts. Older deployments
// (for example the production database created before reactions/downloads were
// added) can be missing tables or columns, which makes every gallery query fail
// with "column images.downloads does not exist". Running these at server start
// upgrades any connected Postgres without a separate migration step.
const STATEMENTS = [
  `create table if not exists "images" (
    "id" serial primary key,
    "drive_file_id" text not null,
    "name" text not null,
    "blob_url" text,
    "content_type" text,
    "views" integer not null default 0,
    "downloads" integer not null default 0,
    "created_at" timestamptz not null default now()
  )`,
  `alter table "images" add column if not exists "drive_file_id" text`,
  `alter table "images" add column if not exists "name" text`,
  `alter table "images" add column if not exists "blob_url" text`,
  `alter table "images" add column if not exists "content_type" text`,
  `alter table "images" add column if not exists "views" integer not null default 0`,
  `alter table "images" add column if not exists "downloads" integer not null default 0`,
  `alter table "images" add column if not exists "created_at" timestamptz not null default now()`,
  `create unique index if not exists "images_drive_file_id_key" on "images" ("drive_file_id")`,

  `create table if not exists "comments" (
    "id" serial primary key,
    "image_id" integer not null,
    "author" text,
    "body" text not null,
    "upvotes" integer not null default 0,
    "downvotes" integer not null default 0,
    "created_at" timestamptz not null default now()
  )`,
  `alter table "comments" add column if not exists "image_id" integer`,
  `alter table "comments" add column if not exists "author" text`,
  `alter table "comments" add column if not exists "body" text`,
  `alter table "comments" add column if not exists "upvotes" integer not null default 0`,
  `alter table "comments" add column if not exists "downvotes" integer not null default 0`,
  `alter table "comments" add column if not exists "created_at" timestamptz not null default now()`,

  `create table if not exists "image_reactions" (
    "id" serial primary key,
    "image_id" integer not null,
    "fingerprint" text not null,
    "direction" text not null,
    "created_at" timestamptz not null default now()
  )`,
  `alter table "image_reactions" add column if not exists "image_id" integer`,
  `alter table "image_reactions" add column if not exists "fingerprint" text`,
  `alter table "image_reactions" add column if not exists "direction" text`,
  `alter table "image_reactions" add column if not exists "created_at" timestamptz not null default now()`,

  `create table if not exists "sync_state" (
    "id" integer primary key default 1,
    "last_run_at" timestamptz,
    "running" boolean not null default false
  )`,
  `alter table "sync_state" add column if not exists "last_run_at" timestamptz`,
  `alter table "sync_state" add column if not exists "running" boolean not null default false`,
  `insert into "sync_state" ("id") values (1) on conflict ("id") do nothing`,
]

async function applySchema(): Promise<void> {
  const pool = new Pool({ ...resolveConnectionConfig(), max: 1, connectionTimeoutMillis: 10_000 })
  try {
    for (const statement of STATEMENTS) {
      try {
        await pool.query(statement)
      } catch (error) {
        console.error(
          "[db] schema statement failed:",
          statement.replace(/\s+/g, " ").slice(0, 90),
          error instanceof Error ? error.message : error,
        )
      }
    }
  } finally {
    await pool.end().catch(() => {})
  }
}

let schemaReady: Promise<void> | undefined

export function ensureSchema(): Promise<void> {
  schemaReady ??= applySchema().catch((error) => {
    schemaReady = undefined
    throw error
  })
  return schemaReady
}
