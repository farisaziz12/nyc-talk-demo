import { PersistedClient, Persister } from '@tanstack/query-persist-client-core';

/**
 * Custom persister that measures serialize/deserialize times
 */
export class MeasuredPersister implements Persister {
  private storage: Storage;
  private key: string;

  public lastSerializeMs: number = 0;
  public lastDeserializeMs: number = 0;

  constructor(storage: Storage, key: string) {
    this.storage = storage;
    this.key = key;
  }

  async persistClient(client: PersistedClient): Promise<void> {
    const start = performance.now();
    const serialized = JSON.stringify(client);
    const serializeTime = performance.now();
    this.lastSerializeMs = Math.round((serializeTime - start) * 100) / 100;

    this.storage.setItem(this.key, serialized);
    const end = performance.now();
    const writeTime = Math.round((end - serializeTime) * 100) / 100;

    // Store write time separately for display
    (this as any).lastWriteMs = writeTime;
  }

  async restoreClient(): Promise<PersistedClient | undefined> {
    const start = performance.now();
    const serialized = this.storage.getItem(this.key);
    const readTime = performance.now();
    const readMs = Math.round((readTime - start) * 100) / 100;

    if (!serialized) {
      return undefined;
    }

    const parseStart = performance.now();
    const client = JSON.parse(serialized) as PersistedClient;
    const end = performance.now();
    this.lastDeserializeMs = Math.round((end - parseStart) * 100) / 100;

    // Store read time separately for display
    (this as any).lastReadMs = readMs;

    return client;
  }

  async removeClient(): Promise<void> {
    this.storage.removeItem(this.key);
  }

  getLastWriteMs(): number {
    return (this as any).lastWriteMs || 0;
  }

  getLastReadMs(): number {
    return (this as any).lastReadMs || 0;
  }
}

/**
 * Create a measured persister for a specific scenario
 */
export function createMeasuredPersister(scenario: 'raw' | 'bff'): MeasuredPersister {
  if (typeof window === 'undefined') {
    // Server-side: return a no-op persister
    return {
      persistClient: async () => {},
      restoreClient: async () => undefined,
      removeClient: async () => {},
      lastSerializeMs: 0,
      lastDeserializeMs: 0,
      getLastWriteMs: () => 0,
      getLastReadMs: () => 0,
    } as any;
  }

  return new MeasuredPersister(localStorage, `tanstack-query-${scenario}`);
}
