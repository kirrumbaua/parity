interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface TtlCache {
  getOrFetch<T>(
    key: string,
    ttlMs: number,
    fetcher: () => Promise<T>
  ): Promise<T>;
  clear(): void;
}

export function createTtlCache(): TtlCache {
  const store = new Map<string, CacheEntry<unknown>>();
  const inflight = new Map<string, Promise<unknown>>();

  return {
    async getOrFetch<T>(
      key: string,
      ttlMs: number,
      fetcher: () => Promise<T>
    ): Promise<T> {
      const now = Date.now();
      const existing = store.get(key) as CacheEntry<T> | undefined;
      if (existing && existing.expiresAt > now) {
        return existing.value;
      }

      const pending = inflight.get(key) as Promise<T> | undefined;
      if (pending) {
        return pending;
      }

      const promise = (async () => {
        try {
          const fresh = await fetcher();
          store.set(key, {
            value: fresh,
            expiresAt: Date.now() + Math.max(0, ttlMs),
          });
          return fresh;
        } catch (err) {
          if (existing) {
            return existing.value;
          }
          throw err;
        } finally {
          inflight.delete(key);
        }
      })();

      inflight.set(key, promise);
      return promise;
    },
    clear() {
      store.clear();
      inflight.clear();
    },
  };
}

const globalForCache = globalThis as unknown as {
  __parityServerCache?: TtlCache;
};

export const serverCache: TtlCache =
  globalForCache.__parityServerCache ?? createTtlCache();

if (!globalForCache.__parityServerCache) {
  globalForCache.__parityServerCache = serverCache;
}
