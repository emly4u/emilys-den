export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return

  try {
    const { ensureSchema } = await import("./lib/db/ensure-schema")
    await ensureSchema()
  } catch (error) {
    console.error("[db] schema check failed:", error instanceof Error ? error.message : error)
  }
}
