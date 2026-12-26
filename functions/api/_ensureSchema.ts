import type { D1Database } from './_types.ts';

const ensuredByKey = new Map<string, WeakSet<D1Database>>();

/**
 * Ensures DDL statements run at most once per (key, D1Database instance) within a Worker isolate.
 * Uses WeakSet so test mocks and separate DB bindings stay isolated and GC-safe.
 * Marks the DB as ensured only after all statements succeed so transient errors can retry.
 */
export async function ensureSchemaOnce(
  db: D1Database,
  key: string,
  statements: readonly string[],
): Promise<void> {
  if (statements.length === 0) return;

  let seen = ensuredByKey.get(key);
  if (seen?.has(db)) return;

  if (statements.length > 1 && typeof db.batch === 'function') {
    await db.batch(statements.map((sql) => db.prepare(sql)));
  } else {
    for (const sql of statements) {
      await db.prepare(sql).run();
    }
  }

  if (!seen) {
    seen = new WeakSet<D1Database>();
    ensuredByKey.set(key, seen);
  }
  seen.add(db);
}
