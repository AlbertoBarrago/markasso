/**
 * An in-memory stand-in for a SQLite-backed Durable Object's storage: the
 * asynchronous KV methods and the synchronous `kv` API share one Map, as
 * both share one table in the runtime, and `transactionSync` rolls every
 * change back when its callback throws. `failWrites` makes the next writes
 * throw, to test what a room does when its storage fails.
 */
export function memoryRoomStorage() {
  const values = new Map<string, unknown>();
  let failWrites = false;
  const write = (key: string, value: unknown): void => {
    if (failWrites) throw new Error('storage down');
    values.set(key, structuredClone(value));
  };
  const storage = {
    get: async <T>(key: string) => structuredClone(values.get(key)) as T,
    put: async (key: string | Record<string, unknown>, value?: unknown) => {
      if (typeof key === 'string') write(key, value);
      else for (const [k, v] of Object.entries(key)) write(k, v);
    },
    delete: async (keys: string | string[]) => {
      for (const key of Array.isArray(keys) ? keys : [keys]) values.delete(key);
      return true;
    },
    deleteAll: async () => {
      values.clear();
    },
    kv: {
      get: <T>(key: string) => structuredClone(values.get(key)) as T,
      put: (key: string, value: unknown) => write(key, value),
      delete: (key: string) => values.delete(key),
    },
    transactionSync: <T>(closure: () => T): T => {
      const before = new Map(values);
      try {
        return closure();
      } catch (error) {
        values.clear();
        for (const [key, value] of before) values.set(key, value);
        throw error;
      }
    },
  };
  return {
    storage,
    values,
    fail: (on: boolean) => {
      failWrites = on;
    },
  };
}

/**
 * A Durable Object state for a room named `name`, over `storage` (a fresh
 * one by default). `aborted` records the reasons `abort()` was called with:
 * the runtime would reset the object there.
 */
export function roomState(
  storage = memoryRoomStorage().storage,
  name = 'room-123',
) {
  const aborted: string[] = [];
  return {
    id: { name },
    storage,
    aborted,
    abort: (reason?: string) => {
      aborted.push(reason ?? '');
    },
  };
}
