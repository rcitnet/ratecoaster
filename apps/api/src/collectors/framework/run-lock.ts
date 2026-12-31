import { sql } from "drizzle-orm";
import postgres from "postgres";
import { getConnectionString, getDb } from "@ratecoaster/db";

// A session lock survives commits and is released by Postgres even if the
// worker is killed. Keep it off the shared pool so it can't leak to a caller.
const namespace = 82471634;
export async function acquireRunLock(name: string) {
  const connection = postgres(getConnectionString(), {
    max: 1, idle_timeout: 0, max_lifetime: null,
  });
  try {
    const [row] = await connection`
      select pg_try_advisory_lock(${namespace}::int, hashtext(${name})) as acquired
    `;
    if (row?.acquired) return () => connection.end();
    await connection.end();
    return null;
  } catch (error) {
    await connection.end();
    throw error;
  }
}

// Only reconcile workers that recorded ownership under this protocol. A
// genuinely slow worker still owns the lock and remains visible to monitoring.
export async function reconcileInterruptedRuns() {
  return getDb().execute(sql`
    with candidates as materialized (
      select id, collector from collector_runs
      where status = 'running' and notes->>'sessionLock' = 'true'
    )
    update collector_runs r
    set status = 'failed', finished_at = now(), error_count = error_count + 1,
        notes = r.notes || jsonb_build_object(
          'error', 'Worker disconnected before completing collection', 'reconciledAt', now()
        )
    from candidates c
    where r.id = c.id and r.status = 'running'
      and pg_try_advisory_xact_lock(${namespace}::int, hashtext(c.collector))
    returning r.collector
  `);
}
